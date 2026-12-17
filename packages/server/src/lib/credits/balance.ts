import { eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { userCredits } from '@markless/server/src/lib/db/schema/credits'
import { users } from '@markless/server/src/lib/db/schema/users'
import { getCreditAccount, getCreditAccountBalance } from '@markless/server/src/lib/payments/creem/credits'
import { ensureCreemCustomer } from '@markless/server/src/lib/payments/creem/customer'
import { resolveCheckoutProvider } from '@markless/server/src/lib/payments/routing'

export async function getUserCreditBalance(userId: string) {
  const [account] = await db.select().from(userCredits).where(eq(userCredits.userId, userId)).limit(1)
  const [user] = await db.select({ creemCreditAccountId: users.creemCreditAccountId })
    .from(users).where(eq(users.id, userId))
  const activeProvider = resolveCheckoutProvider('one_time')
  const ledgerProvider = account?.paymentProvider ?? null

  if (ledgerProvider && ledgerProvider !== 'creem' && ledgerProvider !== 'waffo') {
    throw new Error('Unsupported credit ledger provider')
  }

  const usesCreemCredits = ledgerProvider === 'creem'
    || (!ledgerProvider && activeProvider === 'creem' && Boolean(user?.creemCreditAccountId))

  if (usesCreemCredits) {
    if (!user?.creemCreditAccountId) throw new Error('Creem credit account is not configured')
    let wallet = await getCreditAccount(user.creemCreditAccountId)
    if (wallet.name !== 'generation') {
      const migrated = await ensureCreemCustomer(userId)
      wallet = await getCreditAccount(migrated.creditAccountId)
    }
    const balance = await getCreditAccountBalance(wallet.id)
    if (wallet.name !== 'generation' || wallet.status !== 'active'
      || !Number.isSafeInteger(balance)) {
      throw new Error('Creem credit balance is unavailable')
    }
    return {
      provider: 'creem' as const,
      totalBalance: balance,
      subscriptionCredits: account?.subscriptionCredits ?? 0,
      purchasedCredits: account?.purchasedCredits ?? 0,
      bonusCredits: account?.bonusCredits ?? 0,
    }
  }

  return {
    provider: ledgerProvider ?? activeProvider,
    totalBalance: account?.totalBalance ?? 0,
    subscriptionCredits: account?.subscriptionCredits ?? 0,
    purchasedCredits: account?.purchasedCredits ?? 0,
    bonusCredits: account?.bonusCredits ?? 0,
  }
}
