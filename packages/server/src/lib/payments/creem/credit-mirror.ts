import { and, eq, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { CreditService } from '@markless/server/src/lib/credits/service'
import { db } from '@markless/server/src/lib/db/client'
import { creditTransactions, userCredits } from '@markless/server/src/lib/db/schema/credits'
import { orders } from '@markless/server/src/lib/db/schema/orders'
import { users } from '@markless/server/src/lib/db/schema/users'
import { userSubscriptions } from '@markless/server/src/lib/db/schema/subscriptions'
import { creditAccount, getCreditAccount, getCreditAccountBalance, listCreditTransactions } from './credits'
import { ensureCreemCustomer } from './customer'

type CreemCreditEvent = {
  id: string
  accountId: string
  customerId?: string
  amount: number
  reference?: string
  occurredAt?: Date
}

type CreditBuckets = { subscription: number; bonus: number; purchased: number }
type GrantClassification = {
  source?: 'one_time' | 'subscription' | 'bonus'
  type?: 'subscription_grant' | 'subscription_upgrade' | 'purchase' | 'bonus' | 'adjustment'
  description?: string
  metadata?: Record<string, unknown>
}

function normalizeBuckets(buckets: CreditBuckets, balance: number): CreditBuckets {
  const result = { ...buckets }
  const currentTotal = result.subscription + result.bonus + result.purchased
  if (currentTotal < balance) {
    result.purchased += balance - currentTotal
    return result
  }
  let excess = currentTotal - balance
  const purchased = Math.min(result.purchased, excess)
  result.purchased -= purchased
  excess -= purchased
  const bonus = Math.min(result.bonus, excess)
  result.bonus -= bonus
  excess -= bonus
  result.subscription = Math.max(0, result.subscription - excess)
  return result
}

async function findUserId(accountId: string, customerId?: string) {
  const [accountOwner] = await db.select({ id: users.id }).from(users)
    .where(eq(users.creemCreditAccountId, accountId)).limit(1)
  if (accountOwner) return accountOwner.id
  if (!customerId) return null
  const [customerOwner] = await db.select({ id: users.id }).from(users)
    .where(eq(users.creemCustomerId, customerId)).limit(1)
  return customerOwner?.id ?? null
}

async function readCurrentWalletBalance(accountId: string) {
  const wallet = await getCreditAccount(accountId)
  const balance = await getCreditAccountBalance(accountId)
  if (wallet.name !== 'generation' || wallet.status !== 'active'
    || !Number.isSafeInteger(balance)) {
    throw new Error('Creem generation wallet is unavailable')
  }
  return balance
}

async function resolveGrantSource(reference?: string): Promise<'one_time' | 'subscription'> {
  if (!reference) return 'one_time'
  const [order] = await db.select({ productType: orders.productType }).from(orders)
    .where(eq(orders.id, reference)).limit(1)
  if (order?.productType === 'subscription') return 'subscription'
  const [subscription] = await db.select({ id: userSubscriptions.id }).from(userSubscriptions)
    .where(and(eq(userSubscriptions.providerSubscriptionId, reference), eq(userSubscriptions.provider, 'creem'))).limit(1)
  return subscription ? 'subscription' : 'one_time'
}

export async function mirrorCreemCreditGrant(event: CreemCreditEvent, classification: GrantClassification = {}) {
  const userId = await findUserId(event.accountId, event.customerId)
  if (!userId) throw new Error(`No user is mapped to Creem credit account ${event.accountId}`)
  const source = classification.source ?? await resolveGrantSource(event.reference)
  await CreditService.grantCredits({
    userId,
    amount: event.amount,
    source,
    type: classification.type ?? (source === 'subscription' ? 'subscription_grant' : source === 'bonus' ? 'bonus' : 'purchase'),
    description: classification.description ?? (source === 'subscription' ? 'Creem subscription credits granted' : 'Creem credits granted'),
    metadata: {
      provider: 'creem',
      creemTransactionId: event.id,
      creemAccountId: event.accountId,
      reference: event.reference ?? null,
      ...(classification.metadata ?? {}),
    },
    idempotencyKey: `creem:${event.id}`,
  })
  await syncCreemCreditBalance(userId, event.accountId)
}

export async function grantCreemCredits(input: {
  userId: string
  amount: number
  reference: string
  idempotencyKey: string
  source: 'one_time' | 'subscription' | 'bonus'
  type: 'subscription_grant' | 'subscription_upgrade' | 'purchase' | 'bonus' | 'adjustment'
  description: string
  metadata?: Record<string, unknown>
}) {
  const { creditAccountId } = await ensureCreemCustomer(input.userId)
  let transaction: { id: string }
  try {
    transaction = await creditAccount(creditAccountId, {
      amount: String(input.amount),
      reference: input.reference,
      idempotencyKey: `grant:${input.idempotencyKey}`,
    })
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('409')) throw error
    const existing = await listCreditTransactions(input.reference)
    const matching = existing.items.find(item => item.idempotencyKey === `grant:${input.idempotencyKey}`)
    if (!matching) throw error
    transaction = matching
  }
  await mirrorCreemCreditGrant({
    id: transaction.id,
    accountId: creditAccountId,
    amount: input.amount,
    reference: input.reference,
  }, {
    source: input.source,
    type: input.type,
    description: input.description,
    metadata: input.metadata,
  })
  return transaction
}

export async function mirrorCreemCreditConsumption(event: CreemCreditEvent) {
  const userId = await findUserId(event.accountId, event.customerId)
  if (!userId) throw new Error(`No user is mapped to Creem credit account ${event.accountId}`)
  const idempotencyKey = `creem:${event.id}`
  const balance = await readCurrentWalletBalance(event.accountId)

  await CreditService.getOrCreateUserCredits(userId)
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for('update')
    if (!account) throw new Error('Credit account not found')
    const [existing] = await tx.select({ id: creditTransactions.id }).from(creditTransactions)
      .where(eq(creditTransactions.idempotencyKey, idempotencyKey)).limit(1)
    if (existing) {
      const normalized = normalizeBuckets({
        subscription: account.subscriptionCredits,
        bonus: account.bonusCredits,
        purchased: account.purchasedCredits,
      }, balance)
      await tx.update(userCredits).set({
        subscriptionCredits: normalized.subscription,
        bonusCredits: normalized.bonus,
        purchasedCredits: normalized.purchased,
        paymentProvider: 'creem',
        totalBalance: balance,
        updatedAt: new Date(),
      })
        .where(eq(userCredits.userId, userId))
      return
    }

    let remaining = event.amount
    const buckets = normalizeBuckets({
      subscription: account.subscriptionCredits,
      bonus: account.bonusCredits,
      purchased: account.purchasedCredits,
    }, account.totalBalance)
    const subscription = Math.min(buckets.subscription, remaining)
    buckets.subscription -= subscription
    remaining -= subscription
    const bonus = Math.min(buckets.bonus, remaining)
    buckets.bonus -= bonus
    remaining -= bonus
    const purchased = Math.min(buckets.purchased, remaining)
    buckets.purchased -= purchased
    remaining -= purchased
    if (remaining > 0) buckets.purchased = 0
    const normalized = normalizeBuckets(buckets, balance)

    await tx.insert(creditTransactions).values({
      id: nanoid(),
      userId,
      type: 'usage',
      amount: -event.amount,
      balanceAfter: balance,
      source: 'usage',
      description: 'Creem credits consumed',
      idempotencyKey,
      metadata: {
        provider: 'creem',
        creemTransactionId: event.id,
        creemAccountId: event.accountId,
        reference: event.reference ?? null,
        breakdown: { subscription, bonus, purchased: purchased + remaining },
      },
      createdAt: event.occurredAt ?? new Date(),
    })
    await tx.update(userCredits).set({
      subscriptionCredits: normalized.subscription,
      bonusCredits: normalized.bonus,
      purchasedCredits: normalized.purchased,
      paymentProvider: 'creem',
      totalBalance: balance,
      totalSpent: account.totalSpent + event.amount,
      updatedAt: new Date(),
    }).where(eq(userCredits.userId, userId))
  })
}

export async function syncCreemCreditBalance(userId: string, accountId: string) {
  const balance = await readCurrentWalletBalance(accountId)
  await CreditService.getOrCreateUserCredits(userId)
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for('update')
    if (!account) throw new Error('Credit account not found')
    const normalized = normalizeBuckets({
      subscription: account.subscriptionCredits,
      bonus: account.bonusCredits,
      purchased: account.purchasedCredits,
    }, balance)
    await tx.update(userCredits).set({
      subscriptionCredits: normalized.subscription,
      bonusCredits: normalized.bonus,
      purchasedCredits: normalized.purchased,
      paymentProvider: 'creem',
      totalBalance: balance,
      updatedAt: new Date(),
    })
      .where(eq(userCredits.userId, userId))
  })
}
