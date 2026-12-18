import { eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminSession } from '@markless/server/src/lib/admin/require-admin-session'
import { db } from '@markless/server/src/lib/db/client'
import { marketingMedia } from '@markless/server/src/lib/db/schema/marketing-media'
import { deleteFromR2 } from '@markless/server/src/lib/storage/r2-storage'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const body = await request.json().catch(() => null) as { name?: unknown } | null
  if (!body || typeof body.name !== 'string') {
    return NextResponse.json({ ok: false, error: 'invalid_name' }, { status: 400 })
  }
  const name = body.name.trim()
  if (name.length < 1 || name.length > 120) {
    return NextResponse.json({ ok: false, error: 'invalid_name' }, { status: 400 })
  }
  const [item] = await db.update(marketingMedia)
    .set({ name, updatedAt: new Date() })
    .where(eq(marketingMedia.id, id))
    .returning()
  if (!item) return NextResponse.json({ ok: false }, { status: 404 })
  return NextResponse.json({ ok: true, item }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!await requireAdminSession(request.headers)) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const [item] = await db.delete(marketingMedia).where(eq(marketingMedia.id, id)).returning()
  if (!item) return NextResponse.json({ ok: false }, { status: 404 })

  await Promise.all([item.videoKey, item.sourceVideoKey, item.posterKey].map(key => deleteFromR2(key).catch(error => {
    console.error('[Marketing media] Failed to delete R2 object', { key, error })
  })))
  return NextResponse.json({ ok: true })
}
