import { queue, schedules } from "@trigger.dev/sdk/v3"
import { processCreemCreditSyncJobs } from "@markless/server/src/lib/payments/creem/credit-sync"

export const processCreemCreditSyncTask = schedules.task({
  id: "billing-process-creem-credit-sync",
  queue: queue({ name: "billing-creem-credit-sync", concurrencyLimit: 1 }),
  maxDuration: 300,
  retry: { maxAttempts: 3 },
  cron: { pattern: "*/2 * * * *", timezone: "UTC", environments: ["PRODUCTION"] },
  run: async () => processCreemCreditSyncJobs(),
})
