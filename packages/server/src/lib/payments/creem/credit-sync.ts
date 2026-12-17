import { and, eq, lte, or, isNull } from "drizzle-orm"
import { db } from "@markless/server/src/lib/db/client"
import { creemCreditSyncJobs } from "@markless/server/src/lib/db/schema/creem-credit-sync"
import { users } from "@markless/server/src/lib/db/schema/users"
import { userCredits } from "@markless/server/src/lib/db/schema/credits"
import { ensureCreemCustomer } from "./customer"
import { creditAccount, debitAccount, getCreditAccountBalance, listCreditTransactions } from "./credits"

const MAX_ATTEMPTS = 12
const LEASE_MS = 2 * 60_000
const MAX_BACKOFF_MS = 6 * 60 * 60_000

function retryDelay(attempt: number) {
  return Math.min(2 ** Math.max(attempt - 1, 0) * 30_000, MAX_BACKOFF_MS)
}

async function findExistingTransaction(reference: string, idempotencyKey: string) {
  const result = await listCreditTransactions(reference)
  return result.items.find((transaction) => transaction.idempotencyKey === idempotencyKey) ?? null
}

async function applyCreemOperation(job: typeof creemCreditSyncJobs.$inferSelect) {
  const { creditAccountId } = await ensureCreemCustomer(job.userId)
  const reference = job.creditTransactionId
  const idempotencyKey = `local-credit:${job.creditTransactionId}`

  try {
    if (job.operation === "credit") {
      return await creditAccount(creditAccountId, {
        amount: String(job.amount), reference, idempotencyKey,
      })
    }
    return await debitAccount(creditAccountId, {
      amount: String(job.amount), reference, idempotencyKey,
    })
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("409")) throw error
    const existing = await findExistingTransaction(reference, idempotencyKey)
    if (!existing) throw error
    return existing
  }
}

export async function processCreemCreditSyncJobs(now = new Date(), limit = 25) {
  const claimed = await db.transaction(async (tx) => {
    const eligible = or(
      and(eq(creemCreditSyncJobs.status, "pending"), lte(creemCreditSyncJobs.nextAttemptAt, now)),
      and(eq(creemCreditSyncJobs.status, "processing"), lte(creemCreditSyncJobs.lockedUntil, now)),
      and(eq(creemCreditSyncJobs.status, "processing"), isNull(creemCreditSyncJobs.lockedUntil)),
    )
    const jobs = await tx.select().from(creemCreditSyncJobs)
      .where(eligible).orderBy(creemCreditSyncJobs.createdAt).limit(limit)
      .for("update", { skipLocked: true })

    for (const job of jobs) {
      await tx.update(creemCreditSyncJobs).set({
        status: "processing",
        attempts: job.attempts + 1,
        lockedUntil: new Date(now.getTime() + LEASE_MS),
        updatedAt: now,
      }).where(eq(creemCreditSyncJobs.id, job.id))
    }
    return jobs.map((job) => ({ ...job, attempts: job.attempts + 1 }))
  })

  let synced = 0
  let failed = 0
  for (const job of claimed) {
    try {
      const transaction = await applyCreemOperation(job)
      await db.update(creemCreditSyncJobs).set({
        status: "synced",
        creemTransactionId: transaction.id,
        lastError: null,
        lockedUntil: null,
        updatedAt: new Date(),
      }).where(eq(creemCreditSyncJobs.id, job.id))
      synced += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const terminal = job.attempts >= MAX_ATTEMPTS
      await db.update(creemCreditSyncJobs).set({
        status: terminal ? "failed" : "pending",
        nextAttemptAt: new Date(Date.now() + retryDelay(job.attempts)),
        lockedUntil: null,
        lastError: message.slice(0, 2000),
        updatedAt: new Date(),
      }).where(eq(creemCreditSyncJobs.id, job.id))
      console.error("[CreemCreditSync] Failed to synchronize credit transaction", {
        jobId: job.id,
        creditTransactionId: job.creditTransactionId,
        attempt: job.attempts,
        terminal,
        error: message,
      })
      failed += 1
    }
  }

  return { claimed: claimed.length, synced, failed }
}

export async function retryFailedCreemCreditSyncJobs(limit = 100) {
  const failedJobs = await db.select({ id: creemCreditSyncJobs.id })
    .from(creemCreditSyncJobs)
    .where(eq(creemCreditSyncJobs.status, "failed"))
    .orderBy(creemCreditSyncJobs.createdAt)
    .limit(limit)

  if (failedJobs.length === 0) return { requeued: 0, ...(await processCreemCreditSyncJobs()) }

  await db.update(creemCreditSyncJobs).set({
    status: "pending",
    attempts: 0,
    nextAttemptAt: new Date(),
    lastError: null,
    updatedAt: new Date(),
  }).where(or(...failedJobs.map((job) => eq(creemCreditSyncJobs.id, job.id))))

  return { requeued: failedJobs.length, ...(await processCreemCreditSyncJobs()) }
}

export async function reconcileCreemCreditBalances(limit = 200) {
  const accounts = await db.select({
    userId: userCredits.userId,
    localBalance: userCredits.totalBalance,
    creemCreditAccountId: users.creemCreditAccountId,
  }).from(userCredits)
    .innerJoin(users, eq(users.id, userCredits.userId))
    .where(eq(userCredits.paymentProvider, "creem"))
    .limit(limit)
  const unresolved = await db.select({ userId: creemCreditSyncJobs.userId })
    .from(creemCreditSyncJobs)
    .where(or(
      eq(creemCreditSyncJobs.status, "pending"),
      eq(creemCreditSyncJobs.status, "processing"),
      eq(creemCreditSyncJobs.status, "failed"),
    ))
  const usersWithUnresolvedSync = new Set(unresolved.map((job) => job.userId))
  let checked = 0
  let mismatched = 0
  let skipped = 0

  for (const account of accounts) {
    if (usersWithUnresolvedSync.has(account.userId) || !account.creemCreditAccountId) {
      skipped += 1
      continue
    }
    try {
      const walletBalance = await getCreditAccountBalance(account.creemCreditAccountId)
      checked += 1
      if (walletBalance !== account.localBalance) {
        mismatched += 1
        console.error("[CreemCreditSync] Wallet balance differs from the authoritative local ledger", {
          userId: account.userId,
          localBalance: account.localBalance,
          creemBalance: walletBalance,
        })
      }
    } catch (error) {
      skipped += 1
      console.error("[CreemCreditSync] Unable to reconcile Creem wallet balance", {
        userId: account.userId,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return { accounts: accounts.length, checked, mismatched, skipped }
}

export async function markCreemCreditSyncFromWebhook(
  transactionId: string,
  creemTransactionId: string,
  operation: "credit" | "debit",
) {
  const [job] = await db.select({ id: creemCreditSyncJobs.id })
    .from(creemCreditSyncJobs)
    .where(and(
      eq(creemCreditSyncJobs.creditTransactionId, transactionId),
      eq(creemCreditSyncJobs.operation, operation),
    )).limit(1)
  if (!job) return false

  await db.update(creemCreditSyncJobs).set({
    status: "synced",
    creemTransactionId,
    lastError: null,
    lockedUntil: null,
    updatedAt: new Date(),
  }).where(and(
    eq(creemCreditSyncJobs.creditTransactionId, transactionId),
    eq(creemCreditSyncJobs.operation, operation),
  ))
  return true
}
