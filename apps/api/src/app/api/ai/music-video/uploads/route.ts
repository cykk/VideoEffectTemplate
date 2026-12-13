import { NextRequest, NextResponse } from 'next/server'
import { MUSIC_VIDEO_UPLOAD_MAX_BYTES, storeMusicVideoAudio } from '@markless/server/src/lib/ai/music-video-uploads'
import { checkAiUploadRateLimit } from '@markless/server/src/lib/ai/upload-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export async function POST(request: NextRequest) {
  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > MUSIC_VIDEO_UPLOAD_MAX_BYTES + 64 * 1024)
    return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.tooLarge' }, { status: 413 })

  const limit = await checkAiUploadRateLimit(clientIp(request))
  if (!limit.success) {
    return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.rateLimited' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } })
  }

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.invalid' }, { status: 400 })
  if (file.size > MUSIC_VIDEO_UPLOAD_MAX_BYTES)
    return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.tooLarge' }, { status: 413 })

  try {
    const stored = await storeMusicVideoAudio(Buffer.from(await file.arrayBuffer()))
    if (!stored) return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.invalid' }, { status: 400 })
    if ('error' in stored) return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.tooLong' }, { status: 400 })
    return NextResponse.json({ ok: true, token: stored.token, expiresAt: stored.expiresAt })
  } catch (error) {
    console.error('[Music video uploads] Failed to store audio', error)
    return NextResponse.json({ ok: false, error: 'app.musicVideo.upload.unavailable' }, { status: 503 })
  }
}
