import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { setAiJobFavorite } from '@markless/server/src/lib/ai/creations'

export const runtime = 'nodejs'

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as { favorite?: unknown } | null
  if (!body || typeof body.favorite !== 'boolean') return NextResponse.json({ ok: false }, { status: 400 })
  const { id } = await context.params
  const updated = await setAiJobFavorite(session.user.id, id, body.favorite)
  return updated ? NextResponse.json({ ok: true, favorite: body.favorite })
    : NextResponse.json({ ok: false }, { status: 404 })
}
