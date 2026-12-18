import { eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { db } from '@markless/server/src/lib/db/client'
import { showcaseVideos } from '@markless/server/src/lib/db/schema/showcase-videos'
import { SHOWCASE_PAGE_KEYS, SHOWCASE_PANEL, type ShowcasePageKey } from '@markless/server/src/lib/db/schema/showcase-videos'
import { deleteFromR2, getPresignedDownloadUrl } from '@markless/server/src/lib/storage/r2-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, context: RouteContext) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const [item] = await db.select({ sourceVideoKey: showcaseVideos.sourceVideoKey })
    .from(showcaseVideos).where(eq(showcaseVideos.id, id)).limit(1)
  if (!item?.sourceVideoKey) return NextResponse.json({ ok: false }, { status: 404 })
  const extension = item.sourceVideoKey.split('.').at(-1) || 'mp4'
  const url = await getPresignedDownloadUrl(item.sourceVideoKey, {
    filename: `showcase-source-${id}.${extension}`,
    expiresIn: 900,
  })
  return NextResponse.redirect(url)
}

export async function PUT(request: NextRequest, context: RouteContext) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body.videoUrl !== 'string' || typeof body.videoKey !== 'string'
    || (!body.videoKey.startsWith('public/showcase-videos/') && !body.videoKey.startsWith('public/marketing-media/'))
    || body.placement !== 'workspace'
    || typeof body.pageKey !== 'string' || !SHOWCASE_PAGE_KEYS.includes(body.pageKey as ShowcasePageKey)
    || body.panelKey !== SHOWCASE_PANEL
    || (body.status !== 'draft' && body.status !== 'active' && body.status !== 'hidden')
    || !Number.isInteger(body.sortOrder)
    || (body.title !== undefined && body.title !== null && (typeof body.title !== 'string' || body.title.length > 120))
    || (body.posterUrl !== undefined && body.posterUrl !== null && typeof body.posterUrl !== 'string')
    || (body.posterKey !== undefined && body.posterKey !== null
      && (typeof body.posterKey !== 'string'
        || (!body.posterKey.startsWith('public/showcase-videos/')
          && !body.posterKey.startsWith('public/marketing-media/'))))
    || (body.sourceVideoKey !== undefined && body.sourceVideoKey !== null
      && (typeof body.sourceVideoKey !== 'string'
        || (!body.sourceVideoKey.startsWith('private/showcase-video-sources/')
          && !body.sourceVideoKey.startsWith('private/marketing-media/'))))
    || (body.durationSeconds !== undefined && body.durationSeconds !== null
      && (typeof body.durationSeconds !== 'number' || !Number.isFinite(body.durationSeconds) || body.durationSeconds <= 0))
    || (body.width !== undefined && body.width !== null && (!Number.isInteger(body.width) || Number(body.width) < 1))
    || (body.height !== undefined && body.height !== null && (!Number.isInteger(body.height) || Number(body.height) < 1))
    || (body.fileSizeBytes !== undefined && body.fileSizeBytes !== null
      && (!Number.isInteger(body.fileSizeBytes) || Number(body.fileSizeBytes) < 1))) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const [existing] = await db.select().from(showcaseVideos).where(eq(showcaseVideos.id, id)).limit(1)
  if (!existing) return NextResponse.json({ ok: false }, { status: 404 })
  const [item] = await db.update(showcaseVideos).set({
    title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null,
    placement: body.placement,
    pageKey: body.pageKey as ShowcasePageKey,
    panelKey: SHOWCASE_PANEL,
    status: body.status,
    sortOrder: body.sortOrder as number,
    videoUrl: body.videoUrl,
    videoKey: body.videoKey,
    sourceVideoKey: typeof body.sourceVideoKey === 'string' ? body.sourceVideoKey : null,
    posterUrl: typeof body.posterUrl === 'string' && body.posterUrl ? body.posterUrl : null,
    posterKey: typeof body.posterKey === 'string' && body.posterKey ? body.posterKey : null,
    durationSeconds: typeof body.durationSeconds === 'number' ? body.durationSeconds : null,
    width: typeof body.width === 'number' ? body.width : null,
    height: typeof body.height === 'number' ? body.height : null,
    fileSizeBytes: typeof body.fileSizeBytes === 'number' ? body.fileSizeBytes : null,
    updatedAt: new Date(),
  }).where(eq(showcaseVideos.id, id)).returning()

  const obsoleteKeys = [
    existing.videoKey !== item.videoKey ? existing.videoKey : null,
    existing.sourceVideoKey && existing.sourceVideoKey !== item.sourceVideoKey ? existing.sourceVideoKey : null,
    existing.posterKey && existing.posterKey !== item.posterKey ? existing.posterKey : null,
  ].filter((key): key is string => Boolean(key))
  await Promise.all(obsoleteKeys.map(key => deleteFromR2(key).catch(error => {
    console.error('[Showcase videos] Failed to remove replaced R2 object', { key, error })
  })))
  return NextResponse.json({ ok: true, item })
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const [item] = await db.delete(showcaseVideos).where(eq(showcaseVideos.id, id)).returning()
  if (!item) return NextResponse.json({ ok: false }, { status: 404 })
  await Promise.all([item.videoKey, item.sourceVideoKey, item.posterKey].filter((key): key is string => Boolean(key))
    .map(key => deleteFromR2(key).catch(error => {
      console.error('[Showcase videos] Failed to delete R2 object', { key, error })
    })))
  return NextResponse.json({ ok: true })
}
