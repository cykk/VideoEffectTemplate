import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@markless/server/src/lib/auth/server'
import { checkAiUploadRateLimit } from '@markless/server/src/lib/ai/upload-rate-limit'
import { storeVideoExtensionUpload } from '@markless/server/src/lib/ai/video-extension-uploads'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, error: 'app.videoExtend.upload.authRequired' }, { status: 401 })
  }

  const modelSlug = request.headers.get('x-video-model')
  const size = Number(request.headers.get('x-upload-size'))
  const contentType = request.headers.get('content-type')?.split(';')[0]?.toLowerCase() ?? ''
  if (!request.body || !modelSlug || !Number.isSafeInteger(size) || size < 1 || !contentType) {
    return NextResponse.json({ ok: false, error: 'app.videoExtend.upload.invalid' }, { status: 400 })
  }
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > 0 && contentLength !== size) {
    return NextResponse.json({ ok: false, error: 'app.videoExtend.upload.invalid' }, { status: 400 })
  }
  const rateLimit = await checkAiUploadRateLimit(clientIp(request))
  if (!rateLimit.success) {
    return NextResponse.json({ ok: false, error: 'app.videoExtend.upload.rateLimited' }, {
      status: 429,
      headers: { 'Retry-After': String(rateLimit.retryAfter) },
    })
  }

  try {
    const upload = await storeVideoExtensionUpload({
      modelSlug,
      size,
      contentType,
      body: request.body,
    })
    return NextResponse.json({ ok: true, ...upload }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const code = error instanceof Error ? error.message : ''
    const knownErrors = [
      'app.videoExtend.upload.modelUnavailable',
      'app.videoExtend.upload.invalid',
      'app.videoExtend.upload.tooLarge',
      'app.videoExtend.upload.invalid',
    ]
    const status = code === knownErrors[0] ? 503 : knownErrors.includes(code) ? 400 : 503
    return NextResponse.json({ ok: false, error: knownErrors.includes(code) ? code : 'app.videoExtend.upload.unavailable' }, { status })
  }
}
