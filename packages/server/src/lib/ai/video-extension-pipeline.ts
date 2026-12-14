import { and, eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { aiJobs } from '@markless/server/src/lib/db/schema/ai-jobs'
import { buildWebhookUrl } from '@markless/shared/src/lib/config/urls'
import { requestReplicatePrediction, type ReplicateRequestError } from '@markless/server/src/lib/replicate/request'
import { getPresignedUrl, headR2Object } from '@markless/server/src/lib/storage/r2-storage'
import { getAiFeature, resolveAiFeatureRun } from './features'
import { buildModelInput, aiWebhookToken, releaseAiJob } from './jobs'
import { VIDEO_EXTENSION_FEATURE_KEY } from './video-extension'
import { probeVideo } from '@markless/server/src/lib/video/probe'
import { assembleVideoExtension } from '@markless/server/src/lib/video/assemble-extension'
import type { VideoProbe } from '@markless/server/src/lib/video/probe'

type Prediction = { id?: string; status: string }

export async function prepareAndSubmitVideoExtension(jobId: string) {
  const [job] = await db.select().from(aiJobs).where(eq(aiJobs.id, jobId))
  if (!job || job.featureKey !== VIDEO_EXTENSION_FEATURE_KEY || job.status !== 'validating') return job ?? null

  const input = job.input as {
    videoKey?: unknown
    variantSlug?: unknown
    options?: Record<string, string | number | boolean>
  }
  if (typeof input.videoKey !== 'string' || typeof input.variantSlug !== 'string') {
    await releaseAiJob(jobId, 'invalid_extension_input')
    return null
  }

  const feature = getAiFeature(VIDEO_EXTENSION_FEATURE_KEY)
  const run = feature ? resolveAiFeatureRun(feature, input.variantSlug) : null
  if (!feature || feature.kind !== 'video_single' || !run?.extension) {
    await releaseAiJob(jobId, 'extension_model_unavailable')
    return null
  }

  let sourceUrl: string
  let uploadMetadata
  let metadata
  try {
    uploadMetadata = await headR2Object(input.videoKey)
    if (uploadMetadata.contentLength > run.extension.sourceMaxBytes) {
      await releaseAiJob(jobId, 'source_video_too_large')
      return null
    }
    sourceUrl = await getPresignedUrl(input.videoKey, 6 * 3600)
    metadata = await probeVideo(sourceUrl)
  } catch (error) {
    console.error('[Video extension] Source video validation failed', { jobId, error })
    await releaseAiJob(jobId, 'source_video_invalid')
    return null
  }
  if (metadata.durationSeconds > run.extension.sourceMaxDurationSeconds) {
    await releaseAiJob(jobId, 'source_video_too_long')
    return null
  }
  const storedInput = { ...input, sourceMetadata: metadata }
  let webhook: string
  let modelInput: Record<string, unknown>
  try {
    webhook = buildWebhookUrl(`/api/webhooks/replicate/jobs/${jobId}?token=${aiWebhookToken(jobId)}`)
    modelInput = await buildModelInput({ ...job, input: storedInput } as typeof job)
  } catch (error) {
    await releaseAiJob(jobId, 'extension_input_unavailable')
    throw error
  }
  const [submittingJob] = await db.update(aiJobs).set({ input: storedInput, status: 'submitting', updatedAt: new Date() })
    .where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'validating'))).returning()
  if (!submittingJob) return null

  try {
    const prediction = await requestReplicatePrediction<Prediction>({
      version: run.version,
      input: modelInput,
      webhook,
      webhook_events_filter: ['completed'],
    })
    if (!prediction.id) throw new Error('Missing prediction ID')
    const [updated] = await db.update(aiJobs).set({
      predictionId: prediction.id,
      status: ['succeeded', 'failed', 'canceled'].includes(prediction.status) ? 'processing_output' : prediction.status,
      updatedAt: new Date(),
    }).where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'submitting'))).returning()
    return updated ?? null
  } catch (error) {
    const status = (error as ReplicateRequestError)?.status
    if (typeof status === 'number' && status >= 400 && status < 500) {
      await releaseAiJob(jobId, 'replicate_rejected')
      return null
    }
    if (!job.predictionId) {
      await db.update(aiJobs).set({ status: 'unknown', errorCode: 'extension_submission_unknown', updatedAt: new Date() })
        .where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'submitting')))
    }
    throw error
  }
}

export async function assembleVideoExtensionJob(jobId: string) {
  const [job] = await db.select().from(aiJobs).where(eq(aiJobs.id, jobId))
  if (!job || job.featureKey !== VIDEO_EXTENSION_FEATURE_KEY || job.status !== 'assembling') return job ?? null
  const input = job.input as {
    videoKey?: unknown
    variantSlug?: unknown
    options?: Record<string, string | number | boolean>
    sourceMetadata?: VideoProbe
  }
  const output = job.output as { kind?: string; key?: string; contentType?: string } | null
  const feature = getAiFeature(VIDEO_EXTENSION_FEATURE_KEY)
  const run = feature && typeof input.variantSlug === 'string'
    ? resolveAiFeatureRun(feature, input.variantSlug)
    : null
  if (typeof input.videoKey !== 'string' || output?.kind !== 'asset' || !output.key || !run?.extension
    || !input.sourceMetadata?.durationSeconds || !input.sourceMetadata.width || !input.sourceMetadata.height) {
    await releaseAiJob(jobId, 'extension_assembly_input_missing')
    return null
  }

  const sourceUrl = await getPresignedUrl(input.videoKey, 6 * 3600)
  const generatedUrl = await getPresignedUrl(output.key, 6 * 3600)
  const finalKey = `private/ai/${job.userId}/${job.id}/extended.mp4`
  const assembled = await assembleVideoExtension({
    sourceUrl,
    generatedUrl,
    sourceMetadata: input.sourceMetadata,
    outputMode: run.extension.outputMode,
    requestedExtensionSeconds: Number(input.options?.extensionSeconds),
    targetWidth: dimensionsFor(input.sourceMetadata.width, input.sourceMetadata.height,
      String(input.options?.resolution), String(input.options?.aspectRatio)).width,
    targetHeight: dimensionsFor(input.sourceMetadata.width, input.sourceMetadata.height,
      String(input.options?.resolution), String(input.options?.aspectRatio)).height,
    outputKey: finalKey,
    maxOutputBytes: run.extension.maxOutputBytes,
  })

  const [updated] = await db.update(aiJobs).set({
    status: 'succeeded',
    output: { kind: 'asset', key: finalKey, contentType: 'video/mp4', ...assembled },
    completedAt: new Date(),
    updatedAt: new Date(),
  }).where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'assembling'))).returning()
  return updated ?? null
}

function dimensionsFor(sourceWidth: number, sourceHeight: number, resolution: string, aspectRatio: string) {
  const longEdge = resolution === '4k' ? 2160 : Number.parseInt(resolution, 10)
  if (!Number.isFinite(longEdge) || longEdge < 360 || longEdge > 2160) throw new Error('Unsupported extension resolution')
  const ratio = aspectRatio === 'adaptive'
    ? sourceWidth / sourceHeight
    : Number(aspectRatio.split(':')[0]) / Number(aspectRatio.split(':')[1])
  if (!Number.isFinite(ratio) || ratio <= 0) throw new Error('Unsupported extension aspect ratio')
  if (ratio >= 1) return { width: longEdge, height: Math.max(2, Math.round(longEdge / ratio / 2) * 2) }
  return { width: Math.max(2, Math.round(longEdge * ratio / 2) * 2), height: longEdge }
}
