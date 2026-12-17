import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { uploadToR2 } from '@markless/server/src/lib/storage/r2-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const videoTypes: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}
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
  const extension = (kind === 'video' ? videoTypes : imageTypes)[mimeType]
  const maxBytes = kind === 'video' ? 120 * 1024 * 1024 : 8 * 1024 * 1024
  if (!extension || file.size < 1 || file.size > maxBytes) {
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
