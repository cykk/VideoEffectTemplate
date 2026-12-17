/**
 * AI 任务各阶段耗时日志。
 * 统一输出 `[AI timing]` 前缀的结构化日志，便于在生产日志里按 jobId 还原一次任务的完整时间线：
 * created → dispatched → prepare_started → prepare_submitted → webhook_received → output_persisted
 *   → assemble_started → assemble_finished（或 failed）
 * sinceCreatedMs 是距离任务创建的累计毫秒数，其余 *Ms 字段是该阶段自身耗时。
 */
export function logAiJobStage(
  stage: string,
  job: { id: string; featureKey?: string; createdAt: Date },
  extra: Record<string, unknown> = {},
) {
  console.info('[AI timing]', {
    jobId: job.id,
    featureKey: job.featureKey,
    stage,
    sinceCreatedMs: Date.now() - job.createdAt.getTime(),
    ...extra,
  })
}

/** 把 Replicate 回调里的时间戳整理成模型排队 / 运行耗时（缺字段时返回空对象）。 */
export function replicateTimings(prediction: {
  created_at?: string
  started_at?: string
  completed_at?: string
  metrics?: { predict_time?: number }
}) {
  const parse = (value?: string) => value ? Date.parse(value) : Number.NaN
  const created = parse(prediction.created_at)
  const started = parse(prediction.started_at)
  const completed = parse(prediction.completed_at)
  const result: Record<string, number> = {}
  if (Number.isFinite(created) && Number.isFinite(started)) result.modelQueueMs = started - created
  if (Number.isFinite(started) && Number.isFinite(completed)) result.modelRunMs = completed - started
  if (Number.isFinite(created) && Number.isFinite(completed)) result.modelTotalMs = completed - created
  if (typeof prediction.metrics?.predict_time === 'number') result.predictMs = Math.round(prediction.metrics.predict_time * 1000)
  return result
}
