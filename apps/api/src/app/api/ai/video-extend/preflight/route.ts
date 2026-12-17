import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { preflightVideoExtensionCredits } from '@markless/server/src/lib/ai/jobs'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as {
    modelSlug?: unknown
    options?: unknown
  } | null
  if (!body || typeof body.modelSlug !== 'string' || !body.modelSlug
    || typeof body.options !== 'object' || body.options === null || Array.isArray(body.options)
    || !Object.values(body.options).every(value => ['string', 'number', 'boolean'].includes(typeof value))) {
    return NextResponse.json({ ok: false, error: 'app.ai.jobs.error.invalid' }, { status: 400 })
  }

  try {
    const result = await preflightVideoExtensionCredits(
      session.user.id,
      body.modelSlug,
      body.options as Record<string, string | number | boolean>,
    )
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const invalid = message === 'app.ai.jobs.error.invalid'
    return NextResponse.json({
      ok: false,
      error: invalid ? message : 'app.ai.jobs.error.unavailable',
    }, { status: invalid ? 400 : 503 })
  }
}
