import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { deleteFromR2, uploadToR2 } from '@markless/server/src/lib/storage/r2-storage'
import {
  processMarketingVideoAsset,
  MARKETING_VIDEO_MAX_BYTES,
} from '@markless/server/src/lib/marketing/process-marketing-video-asset'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const imageTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export async function POST(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  const kind = form?.get('kind')
  if (!(file instanceof File) || (kind !== 'video' && kind !== 'poster')) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const mimeType = file.type.toLowerCase()
  if (kind === 'video') {
    if (file.size < 1 || file.size > MARKETING_VIDEO_MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'invalid_video' }, { status: 400 })
    }
    if (!getEnv('R2_PUBLIC_DOMAIN')) {
      return NextResponse.json({ ok: false, error: 'public_storage_unavailable' }, { status: 503 })
    }
    try {
      const processed = await processMarketingVideoAsset(file)
      return NextResponse.json({ ok: true, ...processed }, { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
      const code = error instanceof Error ? error.message : 'processing_failed'
      if (code !== 'invalid_video' && code !== 'video_out_of_range') {
        console.error('[Marketing media] Showcase video processing failed', error)
      }
      return NextResponse.json({
        ok: false,
        error: code === 'invalid_video' || code === 'video_out_of_range' ? code : 'processing_failed',
      }, { status: code === 'invalid_video' ? 400 : code === 'video_out_of_range' ? 422 : 503 })
    }
  }

  const extension = imageTypes[mimeType]
  if (!extension || file.size < 1 || file.size > 8 * 1024 * 1024) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (!getEnv('R2_PUBLIC_DOMAIN')) {
    return NextResponse.json({ ok: false, error: 'Public R2 domain is not configured' }, { status: 503 })
  }

  const id = randomUUID()
  const key = `public/showcase-videos/${id}/${kind}.${extension}`
  try {
    const url = await uploadToR2(Buffer.from(await file.arrayBuffer()), key, mimeType)
    return NextResponse.json({ ok: true, key, url }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[Showcase videos] Upload failed', error)
    return NextResponse.json({ ok: false }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as { keys?: unknown } | null
  if (!Array.isArray(body?.keys) || body.keys.length > 10
    || !body.keys.every((key) => typeof key === 'string' && (
      /^public\/showcase-videos\/[A-Za-z0-9-]+\/(?:video\.mp4|poster\.(?:jpg|png|webp|avif))$/.test(key)
      || /^private\/showcase-video-sources\/[A-Za-z0-9-]+\/source\.(?:mp4|webm|mov)$/.test(key)
      || /^public\/marketing-media\/[A-Za-z0-9-]+\/(?:video\.mp4|poster\.webp)$/.test(key)
      || /^private\/marketing-media\/[A-Za-z0-9-]+\/source\.(?:mp4|webm|mov)$/.test(key)
    ))) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  await Promise.all(body.keys.map((key) => deleteFromR2(key as string)))
  return NextResponse.json({ ok: true })
}
