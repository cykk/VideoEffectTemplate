import { and, eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { aiJobs } from '@markless/server/src/lib/db/schema/ai-jobs'
import { buildWebhookUrl } from '@markless/shared/src/lib/config/urls'
import { requestReplicatePrediction } from '@markless/server/src/lib/replicate/request'
import { logReplicateSubmissionFailure, summarizeReplicateError } from '@markless/server/src/lib/replicate/errors'
import { deleteFromR2, getPresignedUrl, headR2Object } from '@markless/server/src/lib/storage/r2-storage'
import { getAiFeature, resolveAiFeatureRun } from './features'
import { buildModelInput, aiWebhookToken, releaseAiJob } from './jobs'
import { VIDEO_EXTENSION_FEATURE_KEY } from './video-extension'
import { logAiJobStage } from './job-timing'
import { publishAiJobUpdate } from './events'
import { probeVideo } from '@markless/server/src/lib/video/probe'
import { assembleVideoExtension } from '@markless/server/src/lib/video/assemble-extension'
import type { VideoProbe } from '@markless/server/src/lib/video/probe'

type Prediction = { id?: string; status: string }

export async function prepareAndSubmitVideoExtension(jobId: string) {
  const [job] = await db.select().from(aiJobs).where(eq(aiJobs.id, jobId))
  if (!job || job.featureKey !== VIDEO_EXTENSION_FEATURE_KEY) return job ?? null
  if (job.status !== 'validating') {
    // 重试时任务已被前一次尝试推进或结算；记录下来，避免 Trigger 面板里的 Success 掩盖真实状态
    console.warn('[Video extension] Preparation skipped, job is not validating', {
      jobId, status: job.status, hasPrediction: !!job.predictionId, errorCode: job.errorCode,
    })
    return job
  }

  const prepareStartedAt = Date.now()
  // 此刻距任务创建的时间 = Trigger 排队 / 冷启动延迟
  logAiJobStage('prepare_started', job)

  const input = job.input as {
    videoKey?: unknown
    variantSlug?: unknown
    options?: Record<string, string | number | boolean>
    sourceMetadata?: VideoProbe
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
  let metadata: VideoProbe
  try {
    uploadMetadata = await headR2Object(input.videoKey)
    if (uploadMetadata.contentLength > run.extension.sourceMaxBytes) {
      await releaseAiJob(jobId, 'source_video_too_large')
      return null
    }
    sourceUrl = await getPresignedUrl(input.videoKey, 6 * 3600)
    metadata = input.sourceMetadata ?? await probeVideo(sourceUrl)
  } catch (error) {
    console.error('[Video extension] Source video validation failed', { jobId, error })
    await releaseAiJob(jobId, 'source_video_invalid')
    return null
  }
  if (metadata.durationSeconds < run.extension.sourceMinDurationSeconds) {
    await releaseAiJob(jobId, 'source_video_too_short')
    return null
  }
  if (metadata.durationSeconds > run.extension.sourceMaxDurationSeconds) {
    await releaseAiJob(jobId, 'source_video_too_long')
    return null
  }
  if ((run.extension.sourceVideoCodecs?.length
      && !run.extension.sourceVideoCodecs.includes(metadata.videoCodec))
    || (run.extension.sourceContentTypes?.includes('video/mp4')
      && (uploadMetadata.contentType !== 'video/mp4' || !metadata.containerFormat.split(',').includes('mp4')))) {
    await releaseAiJob(jobId, 'source_video_unsupported_encoding')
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
  await publishAiJobUpdate(submittingJob)

  const sourceValidatedMs = Date.now() - prepareStartedAt
  try {
    const replicateStartedAt = Date.now()
    const prediction = await requestReplicatePrediction<Prediction>({
      version: run.version,
      input: modelInput,
      webhook,
      webhook_events_filter: ['completed'],
    })
    if (!prediction.id) throw new Error('Missing prediction ID')
    logAiJobStage('prepare_submitted', job, {
      prepareMs: Date.now() - prepareStartedAt,
      sourceValidatedMs,
      replicateRequestMs: Date.now() - replicateStartedAt,
    })
    const [updated] = await db.update(aiJobs).set({
      predictionId: prediction.id,
      status: ['succeeded', 'failed', 'canceled'].includes(prediction.status) ? 'processing_output' : prediction.status,
      updatedAt: new Date(),
    }).where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'submitting'))).returning()
    if (updated) await publishAiJobUpdate(updated)
    return updated ?? null
  } catch (error) {
    const failure = summarizeReplicateError(error)
    logReplicateSubmissionFailure({
      jobId, featureKey: job.featureKey, variantSlug: input.variantSlug, version: run.version.slice(0, 8), phase: 'extension-submit',
    }, failure)
    if (failure.definitive) {
      await releaseAiJob(jobId, failure.code, undefined, failure.errorDetail)
      return null
    }
    if (!job.predictionId) {
      const [unknownJob] = await db.update(aiJobs).set({ status: 'unknown', errorCode: failure.code, errorDetail: failure.errorDetail,
        updatedAt: new Date() }).where(and(eq(aiJobs.id, jobId), eq(aiJobs.status, 'submitting'))).returning()
      if (unknownJob) await publishAiJobUpdate(unknownJob)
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

  const assembleStartedAt = Date.now()
  logAiJobStage('assemble_started', job)
  const sourceUrl = await getPresignedUrl(input.videoKey, 6 * 3600)
  const generatedUrl = await getPresignedUrl(output.key, 6 * 3600)
  const finalKey = `private/ai/${job.userId}/${job.id}/extended.mp4`
  const { timings, ...assembled } = await assembleVideoExtension({
    sourceUrl,
    generatedUrl,
    sourceMetadata: input.sourceMetadata,
    outputMode: run.extension.outputMode,
    requireSourcePlusExtensionDuration: run.billingDuration === 'output_video',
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
  if (updated) {
    await publishAiJobUpdate(updated)
    logAiJobStage('assemble_finished', job, { assembleMs: Date.now() - assembleStartedAt, ...timings })
  } else {
    await deleteFromR2(finalKey).catch((error) => {
      console.error('[Video extension] Could not clean discarded assembly output', { jobId, error })
    })
  }
  return updated ?? null
}

function dimensionsFor(sourceWidth: number, sourceHeight: number, resolution: string, aspectRatio: string) {
  if (resolution === 'source') return { width: sourceWidth, height: sourceHeight }
  const longEdge = resolution === '4k' ? 2160 : Number.parseInt(resolution, 10)
  if (!Number.isFinite(longEdge) || longEdge < 360 || longEdge > 2160) throw new Error('Unsupported extension resolution')
  const ratio = aspectRatio === 'adaptive'
    ? sourceWidth / sourceHeight
    : Number(aspectRatio.split(':')[0]) / Number(aspectRatio.split(':')[1])
  if (!Number.isFinite(ratio) || ratio <= 0) throw new Error('Unsupported extension aspect ratio')
  if (ratio >= 1) return { width: longEdge, height: Math.max(2, Math.round(longEdge / ratio / 2) * 2) }
  return { width: Math.max(2, Math.round(longEdge * ratio / 2) * 2), height: longEdge }
}
