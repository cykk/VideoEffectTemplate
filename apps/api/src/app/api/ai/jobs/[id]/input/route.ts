import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { getAiJob } from '@markless/server/src/lib/ai/jobs'
import { reissueAiUploadToken } from '@markless/server/src/lib/ai/uploads'
import { issueVideoExtensionReuseToken } from '@markless/server/src/lib/ai/video-extension-uploads'
import { issueMusicVideoReuseToken } from '@markless/server/src/lib/ai/music-video-uploads'
import { getPresignedUrl, headR2Object } from '@markless/server/src/lib/storage/r2-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * 任务输入图：默认 302 到短时效地址（供缩略图使用）。
 * ?format=token：为同一张原图重新签发上传令牌（供「再次生成」复用，免重复上传）。
 * 临时区对象超过保留期会被清理，此时返回 404，前端按无图处理。
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const { id } = await context.params
  const job = await getAiJob(session.user.id, id)
  const input = job?.input as { imageKeys?: unknown; videoKey?: unknown; audioKey?: unknown } | undefined
  const imageKey = Array.isArray(input?.imageKeys) ? input.imageKeys[0] : null
  const videoKey = typeof input?.videoKey === 'string' ? input.videoKey : null
  const isOwnedExtensionVideo = videoKey !== null
    && /^private\/ai-video-extension-uploads\/[A-Za-z0-9_-]{21}\.(?:mp4|webm)$/.test(videoKey)
  const audioKey = typeof input?.audioKey === 'string' ? input.audioKey : null
  const isOwnedMusicAudio = audioKey !== null && /^private\/ai-audio-uploads\/[A-Za-z0-9_-]{21}$/.test(audioKey)
  const key = typeof imageKey === 'string' ? imageKey
    : isOwnedExtensionVideo ? videoKey
    : isOwnedMusicAudio ? audioKey : null
  const issued = reissueAiUploadToken(imageKey)
  if (!job || !key || (typeof imageKey === 'string' && !issued)) {
    return NextResponse.json({ ok: false }, { status: 404 })
  }

  let metadata
  try {
    metadata = await headR2Object(key)
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 })
  }
  if (isOwnedExtensionVideo && !metadata.contentType?.startsWith('video/')) {
    return NextResponse.json({ ok: false }, { status: 404 })
  }
  if (isOwnedMusicAudio && !metadata.contentType?.startsWith('audio/')) {
    return NextResponse.json({ ok: false }, { status: 404 })
  }

  if (request.nextUrl.searchParams.get('format') === 'token') {
    if (!issued) return NextResponse.json({ ok: false }, { status: 404 })
    return NextResponse.json({ ok: true, ...issued }, { headers: { 'Cache-Control': 'private, no-store' } })
  }
  if (request.nextUrl.searchParams.get('format') === 'video-token') {
    if (!isOwnedExtensionVideo) return NextResponse.json({ ok: false }, { status: 404 })
    const input = job.input as { variantSlug?: unknown } | null
    const modelSlug = request.nextUrl.searchParams.get('modelSlug') ?? input?.variantSlug
    const uploadToken = issueVideoExtensionReuseToken(key, modelSlug, metadata.contentType)
    if (!uploadToken) return NextResponse.json({ ok: false }, { status: 404 })
    return NextResponse.json({ ok: true, uploadToken, sourceBytes: metadata.contentLength }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }
  if (request.nextUrl.searchParams.get('format') === 'audio-token') {
    if (!isOwnedMusicAudio) return NextResponse.json({ ok: false }, { status: 404 })
    const uploadToken = issueMusicVideoReuseToken(key)
    if (!uploadToken) return NextResponse.json({ ok: false }, { status: 404 })
    return NextResponse.json({ ok: true, uploadToken }, { headers: { 'Cache-Control': 'private, no-store' } })
  }
  if (request.nextUrl.searchParams.get('format') === 'json') {
    return NextResponse.json({ ok: true, url: await getPresignedUrl(key, 300), contentType: metadata.contentType ?? null }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }
  return NextResponse.redirect(await getPresignedUrl(key, 300), {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
