import { pushUserEvent } from '@markless/server/src/lib/redis/client-v2'

type AiJobEventSource = {
  id: string
  userId: string
  featureKey: string
  status: string
  updatedAt?: Date | null
}

export async function publishAiJobUpdate(job: AiJobEventSource) {
  try {
    await pushUserEvent(job.id, job.userId, {
      type: 'ai-job.updated',
      status: job.status,
      payload: {
        jobId: job.id,
        featureKey: job.featureKey,
        updatedAt: job.updatedAt?.toISOString() ?? new Date().toISOString(),
      },
    })
  } catch (error) {
    // SSE is a notification optimization. Persisted job state remains authoritative.
    console.error('[AI jobs] Failed to publish status update', { jobId: job.id, error })
  }
}

export async function publishAiJobDeleted(job: Pick<AiJobEventSource, 'id' | 'userId'>) {
  try {
    await pushUserEvent(job.id, job.userId, {
      type: 'ai-job.deleted',
      status: 'deleted',
      payload: { jobId: job.id },
    })
  } catch (error) {
    console.error('[AI jobs] Failed to publish deletion event', { jobId: job.id, error })
  }
}
