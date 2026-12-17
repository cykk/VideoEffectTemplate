import { eq } from "drizzle-orm"
import { db } from "@markless/server/src/lib/db/client"
import { creditTransactions } from "@markless/server/src/lib/db/schema/credits"
import { markCreemCreditSyncFromWebhook } from "./credit-sync"

export type CreemCreditEvent = {
  id: string
  accountId: string
  customerId?: string
  amount: number
  reference?: string
  occurredAt?: Date
}

export async function mirrorCreemCreditGrant(event: CreemCreditEvent) {
  if (event.reference && await markCreemCreditSyncFromWebhook(event.reference, event.id, "credit")) {
    return { matched: true }
  }

  console.error("[Creem credits] Received an unrecognized wallet grant. The local credit ledger remains authoritative.", {
    creemTransactionId: event.id,
    accountId: event.accountId,
    reference: event.reference ?? null,
    amount: event.amount,
  })
  return { matched: false }
}

export async function mirrorCreemCreditConsumption(event: CreemCreditEvent) {
  if (event.reference && await markCreemCreditSyncFromWebhook(event.reference, event.id, "debit")) {
    return { matched: true }
  }

  const [transaction] = await db.select({ id: creditTransactions.id })
    .from(creditTransactions)
    .where(eq(creditTransactions.idempotencyKey, `creem:${event.id}`))
    .limit(1)

  if (!transaction) {
    console.error("[Creem credits] Received an unrecognized wallet debit. The local credit ledger remains authoritative.", {
      creemTransactionId: event.id,
      accountId: event.accountId,
      reference: event.reference ?? null,
      amount: event.amount,
    })
  }

  return { matched: Boolean(transaction) }
}
