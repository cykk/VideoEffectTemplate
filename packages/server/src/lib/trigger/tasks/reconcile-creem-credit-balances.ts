import { queue, schedules } from "@trigger.dev/sdk/v3"
import { reconcileCreemCreditBalances } from "@markless/server/src/lib/payments/creem/credit-sync"

export const reconcileCreemCreditBalancesTask = schedules.task({
  id: "billing-reconcile-creem-credit-balances",
  queue: queue({ name: "billing-creem-credit-reconciliation", concurrencyLimit: 1 }),
  maxDuration: 600,
  retry: { maxAttempts: 1 },
  cron: { pattern: "17 * * * *", timezone: "UTC", environments: ["PRODUCTION"] },
  run: async () => {
    const result = await reconcileCreemCreditBalances()
    if (result.mismatched > 0) {
      throw new Error(`Creem wallet reconciliation found ${result.mismatched} balance mismatches`)
    }
    return result
  },
})
