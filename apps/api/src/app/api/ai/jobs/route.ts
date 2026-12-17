import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { getAiJobByRequestKey, getAiJobs, getAiJobsPage, submitAiJob, toPublicAiJob } from '@markless/server/src/lib/ai/jobs'
import { listAiFeatures } from '@markless/server/src/lib/ai/features'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const limitParam = request.nextUrl.searchParams.get('limit')
  const cursorParam = request.nextUrl.searchParams.get('cursor')
  const mediaTypeParam = request.nextUrl.searchParams.get('mediaType')
  const favoriteParam = request.nextUrl.searchParams.get('favorite')
  if (mediaTypeParam !== null && !['all', 'videos', 'images'].includes(mediaTypeParam)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (favoriteParam !== null && !['true', 'false'].includes(favoriteParam)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (limitParam !== null || cursorParam !== null || mediaTypeParam !== null || favoriteParam !== null) {
    const requestedLimit = Number(limitParam ?? 24)
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }
    let cursor: { createdAt: Date; id: string } | undefined
    if (cursorParam) {
      try {
        const decoded = JSON.parse(Buffer.from(cursorParam, 'base64url').toString('utf8')) as { createdAt?: unknown; id?: unknown }
        const createdAt = typeof decoded.createdAt === 'string' ? new Date(decoded.createdAt) : null
        if (!createdAt || !Number.isFinite(createdAt.getTime()) || typeof decoded.id !== 'string' || !decoded.id) {
          return NextResponse.json({ ok: false }, { status: 400 })
        }
        cursor = { createdAt, id: decoded.id }
      } catch {
        return NextResponse.json({ ok: false }, { status: 400 })
      }
    }
    const page = await getAiJobsPage(session.user.id, requestedLimit, cursor, {
      mediaType: (mediaTypeParam ?? 'all') as 'all' | 'videos' | 'images',
      favoriteOnly: favoriteParam === 'true',
    })
    const hasMore = page.length > requestedLimit
    const jobs = hasMore ? page.slice(0, requestedLimit) : page
    const lastJob = jobs.at(-1)
    const nextCursor = hasMore && lastJob
      ? Buffer.from(JSON.stringify({ createdAt: lastJob.createdAt.toISOString(), id: lastJob.id })).toString('base64url')
      : null
    return NextResponse.json({ ok: true, jobs: jobs.map(toPublicAiJob), nextCursor })
  }
  return NextResponse.json({ ok: true, jobs: (await getAiJobs(session.user.id)).map(toPublicAiJob), features: listAiFeatures() })
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const body = await request.json().catch(() => null) as
    {
      requestKey?: unknown
      featureKey?: unknown
      prompt?: unknown
      images?: unknown
      audio?: unknown
      video?: unknown
      variantSlug?: unknown
      options?: unknown
    } | null
  if (!body || typeof body.requestKey !== 'string' || typeof body.featureKey !== 'string'
    || (body.prompt !== undefined && typeof body.prompt !== 'string')
    || (body.images !== undefined && !Array.isArray(body.images))
    || (body.audio !== undefined && typeof body.audio !== 'string')
    || (body.video !== undefined && typeof body.video !== 'string')
    || (body.variantSlug !== undefined && typeof body.variantSlug !== 'string')
    || (body.options !== undefined && (typeof body.options !== 'object' || body.options === null || Array.isArray(body.options)))
    || (body.prompt === undefined && body.images === undefined && body.audio === undefined && body.video === undefined))
    return NextResponse.json({ ok: false, error: 'app.ai.jobs.error.invalid' }, { status: 400 })
  try {
    const job = await submitAiJob(session.user.id, body.requestKey, body.featureKey,
      {
        prompt: body.prompt as string | undefined,
        images: body.images,
        audio: body.audio,
        video: body.video,
        variantSlug: body.variantSlug as string | undefined,
        options: body.options as Record<string, string | number | boolean> | undefined,
      })
    return NextResponse.json({ ok: true, job: toPublicAiJob(job) })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const known = [
      'app.ai.jobs.error.unavailable', 'app.ai.jobs.error.invalid', 'app.ai.jobs.error.credits', 'app.ai.jobs.error.pending',
      'app.ai.jobs.error.moderation_denied', 'app.ai.jobs.error.moderation_flagged', 'app.ai.jobs.error.creem_debit_failed',
      'app.ai.jobs.error.moderationDenied', 'app.ai.jobs.error.moderationReview', 'app.ai.jobs.error.moderationUnavailable',
      'app.ai.jobs.error.too_many_active',
    ]
    if (message === 'app.ai.jobs.error.pending') {
      const job = await getAiJobByRequestKey(session.user.id, body.requestKey)
      if (job) return NextResponse.json({ ok: true, job: toPublicAiJob(job) }, { status: 202 })
    }
    if (!known.includes(message)) {
      // 未识别的异常不能再伪装成“处理中”：先记录，再看任务是否已经创建
      console.error('[AI jobs] Unexpected submission error', {
        userId: session.user.id, featureKey: body.featureKey, requestKey: body.requestKey,
        error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
      })
      const job = await getAiJobByRequestKey(session.user.id, body.requestKey).catch(() => null)
      if (job) return NextResponse.json({ ok: true, job: toPublicAiJob(job) }, { status: 202 })
      return NextResponse.json({ ok: false, error: 'app.ai.jobs.error.unexpected' }, { status: 500 })
    }
    const status = message === known[2] ? 402
      : message === 'app.ai.jobs.error.too_many_active' ? 429
      : message === 'app.ai.jobs.error.moderation_denied' ? 451
      : message === 'app.ai.jobs.error.moderationDenied' ? 451
      : message === 'app.ai.jobs.error.moderation_flagged' ? 503
      : message === 'app.ai.jobs.error.moderationReview' || message === 'app.ai.jobs.error.moderationUnavailable' ? 503
      : message === 'app.ai.jobs.error.creem_debit_failed' ? 502
      : message === known[1] ? 400
      : message === known[0] ? 503
      : 202
    return NextResponse.json({ ok: false, error: known.includes(message) ? message : 'app.ai.jobs.error.pending' },
      { status })
  }
}
