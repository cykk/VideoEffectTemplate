import { apiFetch, buildClientApiUrl } from '@markless/shared/src/lib/http/client'
import { notifyStudioJobCreated } from '@/components/workspace/studio/studio-events'

export const MUSIC_VIDEO_FEATURE_KEY = 'music-video'
export const MUSIC_VIDEO_MAX_BYTES = 20 * 1024 * 1024

export type MusicVideoJob = {
  id: string
  status: string
  credits: number
  input?: { prompt?: string } | null
  output?: { kind?: string; contentType?: string } | null
}

export async function uploadMusicAudio(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file, file.name)
  const response = await apiFetch('/api/ai/music-video/uploads', { method: 'POST', body: form })
  const payload = await response.json().catch(() => null)
  if (response.ok && typeof payload?.token === 'string') return payload.token
  if (response.status === 413) throw new Error('tooLarge')
  if (payload?.error === 'app.musicVideo.upload.tooLong') throw new Error('tooLong')
  if (response.status === 429) throw new Error('rateLimited')
  if (response.status === 503) throw new Error('unavailable')
  throw new Error('invalid')
}

export async function submitMusicVideo(token: string, prompt: string, aspectRatio: string): Promise<MusicVideoJob> {
  const response = await apiFetch('/api/ai/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestKey: crypto.randomUUID().replaceAll('-', ''),
      featureKey: MUSIC_VIDEO_FEATURE_KEY,
      audio: token,
      prompt,
      options: { aspectRatio },
    }),
  })
  const payload = await response.json().catch(() => null)
  if (payload?.job) {
    const job = payload.job as MusicVideoJob
    notifyStudioJobCreated(job.id)
    return job
  }
  if (response.status === 401) throw new Error('auth')
  if (response.status === 402) throw new Error('credits')
  if (response.status === 400) throw new Error('invalid')
  throw new Error('unavailable')
}

export async function fetchMusicVideoJob(id: string): Promise<MusicVideoJob | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}`, { cache: 'no-store' })
    if (!response.ok) return null
    const payload = await response.json()
    return (payload?.job as MusicVideoJob) ?? null
  } catch {
    return null
  }
}

export async function fetchMusicVideoPlaybackUrl(id: string): Promise<string | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}/asset?format=json`, { cache: 'no-store' })
    if (!response.ok) return null
    const payload = await response.json()
    return typeof payload?.url === 'string' ? payload.url : null
  } catch {
    return null
  }
}

export function musicVideoDownloadUrl(id: string): string {
  return buildClientApiUrl(`/api/ai/jobs/${encodeURIComponent(id)}/asset?download=1`)
}

