import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { getAiJob } from '@markless/server/src/lib/ai/jobs'
import { reissueAiUploadToken } from '@markless/server/src/lib/ai/uploads'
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
  const keys = (job?.input as { imageKeys?: unknown } | undefined)?.imageKeys
  const key = Array.isArray(keys) ? keys[0] : null
  const issued = reissueAiUploadToken(key)
  if (!job || !issued || typeof key !== 'string') return NextResponse.json({ ok: false }, { status: 404 })

  try {
    await headR2Object(key)
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 })
  }

  if (request.nextUrl.searchParams.get('format') === 'token') {
    return NextResponse.json({ ok: true, ...issued }, { headers: { 'Cache-Control': 'private, no-store' } })
  }
  return NextResponse.redirect(await getPresignedUrl(key, 300), {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
