import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '@markless/server/src/lib/db/client'
import { aiJobs } from '@markless/server/src/lib/db/schema/ai-jobs'
import { aiJobFavorites } from '@markless/server/src/lib/db/schema/ai-job-favorites'
import { deleteFromR2, getPresignedDownloadUrl, listR2Objects } from '@markless/server/src/lib/storage/r2-storage'
import { cancelReplicatePrediction, getReplicatePrediction } from '@markless/server/src/lib/replicate/request'
import { completeAiJob, getAiJob, releaseAiJob } from './jobs'
import { publishAiJobDeleted } from './events'

const terminalStatuses = new Set(['succeeded', 'failed', 'canceled'])

type PredictionStatus = { id: string; status: string }

export async function setAiJobFavorite(userId: string, jobId: string, favorite: boolean) {
  return db.transaction(async (tx) => {
    const [job] = await tx.select({ id: aiJobs.id }).from(aiJobs).where(and(
      eq(aiJobs.id, jobId), eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt),
    )).for('update').limit(1)
    if (!job) return false
    if (favorite) {
      await tx.insert(aiJobFavorites).values({ id: nanoid(), userId, jobId })
        .onConflictDoNothing({ target: [aiJobFavorites.userId, aiJobFavorites.jobId] })
    } else {
      await tx.delete(aiJobFavorites).where(and(eq(aiJobFavorites.userId, userId), eq(aiJobFavorites.jobId, jobId)))
    }
    return true
  })
}

export async function setAiJobsFavorite(userId: string, jobIds: string[], favorite: boolean) {
  return db.transaction(async (tx) => {
    const jobs = await tx.select({ id: aiJobs.id }).from(aiJobs).where(and(
      eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt), inArray(aiJobs.id, jobIds),
    )).orderBy(aiJobs.id).for('update')
    const ownedIds = jobs.map((job) => job.id)
    if (!ownedIds.length) return 0
    if (favorite) {
      await tx.insert(aiJobFavorites).values(ownedIds.map((jobId) => ({ id: nanoid(), userId, jobId })))
        .onConflictDoNothing({ target: [aiJobFavorites.userId, aiJobFavorites.jobId] })
    } else {
      await tx.delete(aiJobFavorites).where(and(
        eq(aiJobFavorites.userId, userId), inArray(aiJobFavorites.jobId, ownedIds),
      ))
    }
    return ownedIds.length
  })
}

export async function prepareAiJobsDownload(userId: string, jobIds: string[]) {
  const jobs = await db.select().from(aiJobs).where(and(
    eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt), inArray(aiJobs.id, jobIds),
    eq(aiJobs.status, 'succeeded'),
  ))
  const items = await Promise.all(jobs.flatMap((job) => {
    const output = job.output as { kind?: string; key?: string; contentType?: string } | null
    if (output?.kind !== 'asset' || !output.key
      || !output.key.startsWith(`private/ai/${userId}/${job.id}/`)) return []
    const extension = output.key.split('.').at(-1) || (output.contentType?.startsWith('image/') ? 'png' : 'mp4')
    const filename = `${job.featureKey}-${job.id}.${extension}`
    return [getPresignedDownloadUrl(output.key, { filename, contentType: output.contentType, expiresIn: 300 })
      .then((url) => ({ id: job.id, url, filename, mediaType: output.contentType?.startsWith('image/') ? 'image' : 'video' }))]
  }))
  return items
}

async function cancelActiveAiJob(jobId: string) {
  const job = await db.select().from(aiJobs).where(eq(aiJobs.id, jobId)).then((rows) => rows[0] ?? null)
  if (!job || terminalStatuses.has(job.status)) return job

  if (job.status === 'validating' || job.status === 'assembling') {
    return releaseAiJob(job.id, 'user_canceled')
  }
  if (!job.predictionId) {
    throw new Error('app.ai.creations.error.cancelPending')
  }

  try {
    await cancelReplicatePrediction(job.predictionId)
    return releaseAiJob(job.id, 'user_canceled')
  } catch (cancelError) {
    let prediction: PredictionStatus
    try {
      prediction = await getReplicatePrediction<PredictionStatus>(job.predictionId)
    } catch {
      throw cancelError
    }

    if (prediction.id !== job.predictionId) throw new Error('app.ai.creations.error.cancelPending')
    if (prediction.status === 'succeeded') {
      await completeAiJob(job.id, prediction)
      const updated = await getAiJob(job.userId, job.id)
      if (updated && !terminalStatuses.has(updated.status)) return releaseAiJob(job.id, 'user_canceled')
      return updated
    }
    if (prediction.status === 'failed' || prediction.status === 'canceled') {
      return releaseAiJob(job.id, prediction.status)
    }
    throw new Error('app.ai.creations.error.cancelPending')
  }
}

export async function deleteAiJobFromCreations(userId: string, jobId: string) {
  let job = await getAiJob(userId, jobId)
  if (!job) return false

  if (!terminalStatuses.has(job.status)) {
    job = await cancelActiveAiJob(jobId)
    if (!job || !terminalStatuses.has(job.status)) {
      throw new Error('app.ai.creations.error.cancelPending')
    }
  }

  const [deleted] = await db.update(aiJobs).set({ deletedAt: sql`coalesce(${aiJobs.deletedAt}, now())`, updatedAt: new Date() })
    .where(and(eq(aiJobs.id, jobId), eq(aiJobs.userId, userId))).returning({ id: aiJobs.id, userId: aiJobs.userId })
  await db.delete(aiJobFavorites).where(and(eq(aiJobFavorites.userId, userId), eq(aiJobFavorites.jobId, jobId)))
  if (deleted) await publishAiJobDeleted(deleted)

  const outputPrefix = `private/ai/${userId}/${jobId}/`
  try {
    const objects = await listR2Objects(outputPrefix, 20)
    const keys = new Set(objects.filter((object) => object.key.startsWith(outputPrefix)).map((object) => object.key))
    const output = job.output as { key?: string } | null
    if (output?.key?.startsWith(outputPrefix)) keys.add(output.key)
    await Promise.all([...keys].map((key) => deleteFromR2(key)))
  } catch (error) {
    const output = job.output as { key?: string } | null
    if (output?.key?.startsWith(outputPrefix)) {
      await deleteFromR2(output.key).catch((deleteError) => {
        console.error('[AI creations] Could not delete output object', { jobId, error: deleteError })
      })
    }
    console.error('[AI creations] Could not list all output objects', { jobId, error })
  }
  return true
}

export async function deleteAiJobsFromCreations(userId: string, jobIds: string[]) {
  const results: Array<{ id: string; deleted: boolean; error?: string }> = []
  for (const id of jobIds) {
    try {
      results.push({ id, deleted: await deleteAiJobFromCreations(userId, id) })
    } catch (error) {
      results.push({ id, deleted: false,
        error: error instanceof Error ? error.message : 'app.ai.creations.error.deleteFailed' })
    }
  }
  return results
}
