import { eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { userCredits } from '@markless/server/src/lib/db/schema/credits'
import { resolveCheckoutProvider } from '@markless/server/src/lib/payments/routing'

export async function getUserCreditBalance(userId: string) {
  const [account] = await db.select().from(userCredits).where(eq(userCredits.userId, userId)).limit(1)
  const activeProvider = resolveCheckoutProvider('one_time')
  const ledgerProvider = account?.paymentProvider ?? null

  if (ledgerProvider && ledgerProvider !== 'creem' && ledgerProvider !== 'waffo') {
    throw new Error('Unsupported credit ledger provider')
  }

  return {
    provider: ledgerProvider ?? activeProvider,
    totalBalance: account?.totalBalance ?? 0,
    subscriptionCredits: account?.subscriptionCredits ?? 0,
    purchasedCredits: account?.purchasedCredits ?? 0,
    bonusCredits: account?.bonusCredits ?? 0,
  }
}
