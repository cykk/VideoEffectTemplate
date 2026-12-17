import { schedules } from '@trigger.dev/sdk/v3'
import { reconcileAiJobs } from '@markless/server/src/lib/ai/jobs'

export const reconcileAiJobsTask = schedules.task({
  id: 'reconcile-ai-jobs',
  maxDuration: 300,
  cron: { pattern: '*/5 * * * *', timezone: 'UTC', environments: ['PRODUCTION'] },
  run: async () => {
    const result = await reconcileAiJobs()
    // 退款重试耗尽意味着用户积分被扣但未退回，必须让任务失败以触发告警
    if (result.refunds.exhausted > 0) throw new Error('AI job refunds require manual action')
    if (result.creemDebits.failed > 0) throw new Error('Creem AI debit recovery requires manual action')
    if (!('disabled' in result) && (result.failed > 0 || result.unresolved > 0))
      throw new Error('AI job reconciliation requires attention')
    return result
  },
})
