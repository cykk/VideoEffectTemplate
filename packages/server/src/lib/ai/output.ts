import { uploadStreamToR2 } from '@markless/server/src/lib/storage/r2-storage'

const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_VIDEO_BYTES = 1024 * 1024 * 1024
const extensions: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'video/webm': 'webm',
}

export async function persistAiOutput(userId: string, jobId: string, output: unknown, expectedType?: 'video') {
  const first = Array.isArray(output) ? output[0] : output
  if (typeof first !== 'string') return expectedType ? { kind: 'invalid' } : { kind: 'json', value: output }
  let url: URL
  try { url = new URL(first) }
  catch { return expectedType ? { kind: 'invalid' } : { kind: 'text', value: first } }
  if (url.protocol !== 'https:' || !/(^|\.)replicate\.delivery$/.test(url.hostname))
    throw new Error('Untrusted Replicate output URL')
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120000) })
  const contentType = response.headers.get('content-type')?.split(';')[0]?.toLowerCase() || ''
  const maxBytes = contentType.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
  const unsupportedType = !extensions[contentType]
    || (expectedType === 'video' && !contentType.startsWith('video/'))
  const oversized = Number(response.headers.get('content-length') || 0) > maxBytes
  if (!response.ok || unsupportedType || oversized) {
    if (response.ok && expectedType === 'video' && !contentType.startsWith('video/')) return { kind: 'invalid' }
    throw new Error('Unsupported Replicate output')
  }
  if (!response.body) throw new Error('Missing Replicate output')
  let size = 0
  const limitedStream = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength
      if (size > maxBytes) throw new Error('Replicate output exceeds size limit')
      controller.enqueue(chunk)
    },
  }))
  const key = `private/ai/${userId}/${jobId}/result.${extensions[contentType]}`
  await uploadStreamToR2(limitedStream, key, contentType)
  return { kind: 'asset', key, contentType }
}
