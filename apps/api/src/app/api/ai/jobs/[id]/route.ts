import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { getAiJob, toPublicAiJob } from '@markless/server/src/lib/ai/jobs'
import { deleteAiJobFromCreations } from '@markless/server/src/lib/ai/creations'

export const runtime = 'nodejs'

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const job = await getAiJob(session.user.id, id)
  return job ? NextResponse.json({ ok: true, job: toPublicAiJob(job) }) : NextResponse.json({ ok: false }, { status: 404 })
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  try {
    const deleted = await deleteAiJobFromCreations(session.user.id, id)
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false }, { status: 404 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'app.ai.creations.error.deleteFailed'
    if (message === 'app.ai.creations.error.cancelPending') {
      return NextResponse.json({ ok: false, error: message }, { status: 409 })
    }
    console.error('[AI creations] Could not delete task', { jobId: id, userId: session.user.id, error })
    return NextResponse.json({ ok: false, error: 'app.ai.creations.error.deleteFailed' }, { status: 500 })
  }
}
