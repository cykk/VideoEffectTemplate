import { and, count, desc, ilike, type SQL } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { successResponse, unauthorizedResponse } from '@markless/shared/src/lib/api/response'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { db } from '@markless/server/src/lib/db/client'
import { marketingMedia } from '@markless/server/src/lib/db/schema/marketing-media'
import { processMarketingVideoAsset } from '@markless/server/src/lib/marketing/process-marketing-video-asset'
import { deleteFromR2 } from '@markless/server/src/lib/storage/r2-storage'

const ALLOWED_PAGE_SIZES = [10, 20, 30, 50] as const

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function defaultAssetName(filename: string) {
  const name = filename.replace(/\.[^.]+$/, '').replace(/[\s_-]+/g, ' ').trim()
  return (name || 'Marketing video').slice(0, 120)
}

export async function GET(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return unauthorizedResponse('Admin access required')

  const searchParams = request.nextUrl.searchParams
  const requestedPage = Number.parseInt(searchParams.get('page') ?? '1', 10)
  const requestedPageSize = Number.parseInt(searchParams.get('pageSize') ?? '20', 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const pageSize = ALLOWED_PAGE_SIZES.includes(requestedPageSize as (typeof ALLOWED_PAGE_SIZES)[number])
    ? requestedPageSize
    : 20
  const rawName = searchParams.get('name')?.trim() ?? ''
  const name = rawName.length > 120 ? rawName.slice(0, 120) : rawName

  const conditions: SQL[] = []
  if (name) {
    conditions.push(ilike(marketingMedia.name, `%${name}%`))
  }
  const where = conditions.length ? and(...conditions) : undefined

  const [{ total }] = await db.select({ total: count() }).from(marketingMedia).where(where)
  const totalCount = Number(total)
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const safePage = Math.min(page, totalPages)

  const items = await db.select()
    .from(marketingMedia)
    .where(where)
    .orderBy(desc(marketingMedia.createdAt))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize)

  return successResponse({
    items,
    pagination: {
      page: safePage,
      pageSize,
      total: totalCount,
      totalPages,
    },
  })
}

export async function POST(request: NextRequest) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  if (!getEnv('R2_PUBLIC_DOMAIN')) {
    return NextResponse.json({ ok: false, error: 'public_storage_unavailable' }, { status: 503 })
  }

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  const requestedName = form?.get('name')
  if (!(file instanceof File)
    || (requestedName !== null && requestedName !== undefined
      && (typeof requestedName !== 'string' || requestedName.trim().length > 120))) {
    return NextResponse.json({ ok: false, error: 'invalid_video' }, { status: 400 })
  }

  let processed: Awaited<ReturnType<typeof processMarketingVideoAsset>>
  try {
    processed = await processMarketingVideoAsset(file)
  } catch (error) {
    const code = error instanceof Error ? error.message : 'processing_failed'
    if (code !== 'invalid_video' && code !== 'video_out_of_range') {
      console.error('[Marketing media] Video processing failed', error)
    }
    return NextResponse.json({
      ok: false,
      error: code === 'invalid_video' || code === 'video_out_of_range' ? code : 'processing_failed',
    }, { status: code === 'invalid_video' ? 400 : code === 'video_out_of_range' ? 422 : 503 })
  }

  let asset: typeof marketingMedia.$inferSelect
  try {
    [asset] = await db.insert(marketingMedia).values({
      id: randomUUID(),
      name: typeof requestedName === 'string' && requestedName.trim()
        ? requestedName.trim()
        : defaultAssetName(file.name),
      videoUrl: processed.videoUrl,
      videoKey: processed.videoKey,
      sourceVideoKey: processed.sourceVideoKey,
      posterUrl: processed.posterUrl,
      posterKey: processed.posterKey,
      durationSeconds: processed.durationSeconds,
      width: processed.width,
      height: processed.height,
      fileSizeBytes: processed.fileSizeBytes,
    }).returning()
  } catch (error) {
    await Promise.all([processed.videoKey, processed.sourceVideoKey, processed.posterKey]
      .map(key => deleteFromR2(key).catch(cleanupError => {
        console.error('[Marketing media] Failed to clean upload after database error', { key, cleanupError })
      })))
    console.error('[Marketing media] Could not save processed asset', error)
    return NextResponse.json({ ok: false, error: 'processing_failed' }, { status: 503 })
  }

  return NextResponse.json({ ok: true, item: asset, sizeWarning: processed.sizeWarning }, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
