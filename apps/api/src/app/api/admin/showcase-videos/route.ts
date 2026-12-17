import { asc } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { db } from '@markless/server/src/lib/db/client'
import { showcaseVideos } from '@markless/server/src/lib/db/schema/showcase-videos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const items = await db.select().from(showcaseVideos)
    .orderBy(asc(showcaseVideos.sortOrder), asc(showcaseVideos.createdAt))
  return NextResponse.json({ ok: true, items })
}

export async function POST(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body.videoUrl !== 'string' || typeof body.videoKey !== 'string'
    || !body.videoKey.startsWith('public/showcase-videos/')
    || (body.placement !== 'home' && body.placement !== 'workspace')
    || (body.status !== 'draft' && body.status !== 'active' && body.status !== 'hidden')
    || !Number.isInteger(body.sortOrder)
    || (body.title !== undefined && body.title !== null && (typeof body.title !== 'string' || body.title.length > 120))
    || (body.posterUrl !== undefined && body.posterUrl !== null && typeof body.posterUrl !== 'string')
    || (body.posterKey !== undefined && body.posterKey !== null
      && (typeof body.posterKey !== 'string' || !body.posterKey.startsWith('public/showcase-videos/')))) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const [item] = await db.insert(showcaseVideos).values({
    id: randomUUID(),
    title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null,
    placement: body.placement,
    status: body.status,
    sortOrder: body.sortOrder as number,
    videoUrl: body.videoUrl,
    videoKey: body.videoKey,
    posterUrl: typeof body.posterUrl === 'string' && body.posterUrl ? body.posterUrl : null,
    posterKey: typeof body.posterKey === 'string' && body.posterKey ? body.posterKey : null,
  }).returning()
  return NextResponse.json({ ok: true, item })
}
