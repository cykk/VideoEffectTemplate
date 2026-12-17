import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { setAiJobsFavorite } from '@markless/server/src/lib/ai/creations'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as { ids?: unknown; action?: unknown } | null
  if (!body || !Array.isArray(body.ids) || body.ids.length === 0 || body.ids.length > 50
    || !body.ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 100)
    || (body.action !== 'add' && body.action !== 'remove')) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const count = await setAiJobsFavorite(session.user.id, [...new Set(body.ids as string[])], body.action === 'add')
  return NextResponse.json({ ok: true, count })
}
