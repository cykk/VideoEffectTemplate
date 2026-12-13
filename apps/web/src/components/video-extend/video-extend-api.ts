import { apiFetch, buildClientApiUrl } from '@markless/shared/src/lib/http/client'
import { notifyStudioJobCreated } from '@/components/workspace/studio/studio-events'
import type { AiPricingRule, AiPricingValue } from '@/lib/ai-pricing'

export const VIDEO_EXTENSION_FEATURE_KEY = 'video-extend'

export type VideoExtensionOption = {
  seconds: number
  credits: number
  resolutions: string[]
  aspectRatios: string[]
}

export type VideoExtensionModel = {
  slug: string
  name: string
  version: string
  sourceMaxDurationSeconds: number
  sourceMaxBytes: number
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

export async function uploadVideoForExtension(file: File, model: VideoExtensionModel): Promise<string> {
  const response = await apiFetch('/api/ai/video-extend/uploads', {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
      'X-Video-Model': model.slug,
      'X-Upload-Size': String(file.size),
    },
    body: file,
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok || typeof payload?.token !== 'string') {
    if (payload?.error === 'app.videoExtend.upload.tooLarge') throw new Error('tooLarge')
    if (payload?.error === 'app.videoExtend.upload.modelUnavailable') throw new Error('unavailable')
    throw new Error('invalid')
  }

  return payload.token
}

export async function submitVideoExtension(input: {
  uploadToken: string
  modelSlug: string
  extensionSeconds: number
  resolution: string
  aspectRatio: string
  prompt: string
  generateAudio?: boolean
  watermark?: boolean
}): Promise<VideoExtensionJob> {
  const response = await apiFetch('/api/ai/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestKey: crypto.randomUUID().replaceAll('-', ''),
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
