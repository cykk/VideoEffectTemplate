import { apiFetch, buildClientApiUrl } from '@markless/shared/src/lib/http/client'
import { notifyStudioJobCreated } from '@/components/workspace/studio/studio-events'
import type { AiPricingRule, AiPricingValue } from '@/lib/ai-pricing'

export const VIDEO_EXTENSION_FEATURE_KEY = 'video-extend'
/** 已在首页时，由 My Creations 面板通知工作台载入某个历史任务（detail 为 jobId） */
export const VIDEO_EXTEND_REPROMPT_EVENT = 'video-extend:reprompt'

export type VideoExtensionOption = {
  seconds: number
  credits: number
  resolutions: string[]
  aspectRatios: string[]
}

export type VideoExtensionModel = {
  slug: string
  name: string
  logo?: string | null
  version: string
  billingDuration?: 'extension' | 'output_video' | 'extension_plus_source'
  providerCostPerSecondUsd?: number
  providerCostPerSecondUsdByResolution?: Record<string, number>
  sourceVideoCostMultiplier?: number
  sourceMinDurationSeconds: number
  sourceMaxDurationSeconds: number
  sourceMaxBytes: number
  sourceContentTypes?: string[]
  outputMode: 'continuation' | 'full_video'
  inputMode: 'source_video' | 'tail_clip' | 'last_frame'
  options: VideoExtensionOption[]
  pricingRules?: AiPricingRule[] | null
  optionValues?: Record<string, AiPricingValue[]>
}

export type VideoExtensionJob = {
  id: string
  status: string
  credits: number
  errorCode?: string | null
  output?: { kind?: string; contentType?: string } | null
}

export async function fetchVideoExtensionModels(): Promise<VideoExtensionModel[]> {
  const response = await apiFetch('/api/ai/video-extend/config', { cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok || !Array.isArray(payload?.models)) return []
  return payload.models as VideoExtensionModel[]
}

export async function preflightVideoExtension(input: {
  modelSlug: string
  extensionSeconds: number
  sourceDurationSeconds?: number
  resolution: string
  aspectRatio: string
  generateAudio?: boolean
  watermark?: boolean
  publicVisibility?: boolean
}): Promise<{ sufficient: boolean; activeLimitReached: boolean }> {
  const response = await apiFetch('/api/ai/video-extend/preflight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      modelSlug: input.modelSlug,
      options: {
        extensionSeconds: input.extensionSeconds,
        ...(typeof input.sourceDurationSeconds === 'number'
          ? { sourceDurationSeconds: input.sourceDurationSeconds }
          : {}),
        resolution: input.resolution,
        aspectRatio: input.aspectRatio,
        ...(typeof input.generateAudio === 'boolean' ? { generateAudio: input.generateAudio } : {}),
        ...(typeof input.watermark === 'boolean' ? { watermark: input.watermark } : {}),
        ...(typeof input.publicVisibility === 'boolean' ? { publicVisibility: input.publicVisibility } : {}),
      },
    }),
  })
  const payload = await response.json().catch(() => null)
  if (response.status === 401) throw new Error('auth')
  if (!response.ok || typeof payload?.sufficient !== 'boolean') {
    throw new Error(response.status === 400 ? 'invalid' : 'unavailable')
  }
  return { sufficient: payload.sufficient, activeLimitReached: payload.activeLimitReached === true }
}

export function uploadVideoForExtension(
  file: File,
  model: VideoExtensionModel,
  options: { signal?: AbortSignal; onProgress?: (percent: number) => void } = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const abortRequest = () => request.abort()
    request.open('POST', buildClientApiUrl('/api/ai/video-extend/uploads'))
    request.withCredentials = true
    request.setRequestHeader('Content-Type', file.type)
    request.setRequestHeader('X-Video-Model', model.slug)
    request.setRequestHeader('X-Upload-Size', String(file.size))
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        options.onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)))
      }
    }
    request.onload = () => {
      let payload: { token?: unknown; error?: string } | null = null
      try {
        payload = JSON.parse(request.responseText || 'null') as { token?: unknown; error?: string } | null
      } catch {
        reject(new Error('invalid'))
        return
      }
      if (request.status >= 200 && request.status < 300 && typeof payload?.token === 'string') {
        options.onProgress?.(100)
        resolve(payload.token)
      } else if (payload?.error === 'app.videoExtend.upload.tooLarge') {
        reject(new Error('tooLarge'))
      } else if (payload?.error === 'app.videoExtend.upload.modelUnavailable') {
        reject(new Error('unavailable'))
      } else if (request.status === 429) {
        reject(new Error('rateLimited'))
      } else if (request.status === 401) {
        reject(new Error('auth'))
      } else {
        reject(new Error('invalid'))
      }
    }
    request.onerror = () => reject(new Error('network'))
    request.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'))
    options.signal?.addEventListener('abort', abortRequest, { once: true })
    request.onloadend = () => options.signal?.removeEventListener('abort', abortRequest)
    if (options.signal?.aborted) {
      request.abort()
      return
    }
    request.send(file)
  })
}

export async function submitVideoExtension(input: {
  uploadToken: string
  requestKey?: string
  modelSlug: string
  extensionSeconds: number
  resolution: string
  aspectRatio: string
  prompt: string
  generateAudio?: boolean
  watermark?: boolean
  publicVisibility?: boolean
}): Promise<VideoExtensionJob> {
  const response = await apiFetch('/api/ai/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestKey: input.requestKey ?? crypto.randomUUID().replaceAll('-', ''),
      featureKey: VIDEO_EXTENSION_FEATURE_KEY,
      video: input.uploadToken,
      variantSlug: input.modelSlug,
      prompt: input.prompt,
      options: {
        extensionSeconds: input.extensionSeconds,
        resolution: input.resolution,
        aspectRatio: input.aspectRatio,
        ...(typeof input.generateAudio === 'boolean' ? { generateAudio: input.generateAudio } : {}),
        ...(typeof input.watermark === 'boolean' ? { watermark: input.watermark } : {}),
        ...(typeof input.publicVisibility === 'boolean' ? { publicVisibility: input.publicVisibility } : {}),
      },
    }),
  })
  const payload = await response.json().catch(() => null)
  if (payload?.job) {
    const job = payload.job as VideoExtensionJob
    notifyStudioJobCreated(job.id)
    return job
  }
  if (response.status === 401) throw new Error('auth')
  if (response.status === 402) throw new Error('credits')
  if (response.status === 400) throw new Error('invalid')
  if (response.status === 451) throw new Error('moderation_denied')
  if (response.status === 429) throw new Error('tooManyActive')
  if (response.status === 500) throw new Error('generic')
  throw new Error('unavailable')
}

export async function fetchVideoExtensionJob(id: string): Promise<VideoExtensionJob | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}`, { cache: 'no-store' })
    if (!response.ok) return null
    const payload = await response.json()
    return (payload?.job as VideoExtensionJob) ?? null
  } catch {
    return null
  }
}

export async function fetchVideoExtensionPlaybackUrl(id: string): Promise<string | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}/asset?format=json`, { cache: 'no-store' })
    if (!response.ok) return null
    const payload = await response.json()
    return typeof payload?.url === 'string' ? payload.url : null
  } catch {
    return null
  }
}

export function videoExtensionDownloadUrl(id: string): string {
  return buildClientApiUrl(`/api/ai/jobs/${encodeURIComponent(id)}/asset?download=1`)
}
