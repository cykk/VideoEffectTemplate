import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { getAiJobsPage, toPublicAiJob } from '@markless/server/src/lib/ai/jobs'
import { reissueAiUploadToken } from '@markless/server/src/lib/ai/uploads'
import { headR2Object, getPresignedUrl } from '@markless/server/src/lib/storage/r2-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function decodeCursor(value: string | null) {
  if (!value) return undefined
  try {
    const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as { createdAt?: unknown; id?: unknown }
    const createdAt = typeof decoded.createdAt === 'string' ? new Date(decoded.createdAt) : null
    if (!createdAt || !Number.isFinite(createdAt.getTime()) || typeof decoded.id !== 'string' || !decoded.id) return null
    return { createdAt, id: decoded.id }
  } catch {
    return null
  }
}

async function presignSource(key: unknown, mediaType: 'image' | 'video') {
  if (typeof key !== 'string') return null
  if (mediaType === 'image') {
    if (!reissueAiUploadToken(key)) return null
  } else if (!/^private\/ai-video-extension-uploads\/[A-Za-z0-9_-]{21}\.(?:mp4|webm)$/.test(key)) {
    return null
  }
  try {
    const metadata = await headR2Object(key)
    if (mediaType === 'image' && !metadata.contentType?.startsWith('image/')) return null
    if (mediaType === 'video' && !metadata.contentType?.startsWith('video/')) return null
    return await getPresignedUrl(key, 3600)
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const params = request.nextUrl.searchParams
  const limit = Number(params.get('limit') ?? 24)
  const mediaType = params.get('mediaType') ?? 'all'
  const favorite = params.get('favorite') ?? 'false'
  const cursorValue = params.get('cursor')
  const cursor = decodeCursor(cursorValue)
  if (!Number.isInteger(limit) || limit < 1 || limit > 50
    || !['all', 'videos', 'images'].includes(mediaType)
    || !['true', 'false'].includes(favorite)
    || (cursorValue !== null && !cursor)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const page = await getAiJobsPage(session.user.id, limit, cursor, {
    mediaType: mediaType as 'all' | 'videos' | 'images',
    favoriteOnly: favorite === 'true',
  })
  const hasMore = page.length > limit
  const jobs = hasMore ? page.slice(0, limit) : page
  const creations = await Promise.all(jobs.map(async (job) => {
    const publicJob = toPublicAiJob(job)
    const output = job.output as { kind?: string; key?: string } | null
    const previewUrl = job.status === 'succeeded' && output?.kind === 'asset'
      && output.key?.startsWith(`private/ai/${session.user.id}/${job.id}/`)
      ? await getPresignedUrl(output.key, 3600).catch(() => null)
      : null
    const input = job.input as { imageKeys?: unknown; videoKey?: unknown } | null
    const sourceImageUrl = Array.isArray(input?.imageKeys) && input.imageKeys.length
      ? await presignSource(input.imageKeys[0], 'image')
      : null
    const sourceVideoUrl = typeof input?.videoKey === 'string'
      ? await presignSource(input.videoKey, 'video')
      : null
    return { ...publicJob, previewUrl, sourceImageUrl, sourceVideoUrl }
  }))
  const lastJob = jobs.at(-1)
  const nextCursor = hasMore && lastJob
    ? Buffer.from(JSON.stringify({ createdAt: lastJob.createdAt.toISOString(), id: lastJob.id })).toString('base64url')
    : null
  return NextResponse.json({ ok: true, jobs: creations, nextCursor }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
