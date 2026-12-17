import { createHmac, timingSafeEqual } from 'node:crypto'
import { nanoid } from 'nanoid'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { getAiFeature, listVideoExtensionModels } from './features'
import { VIDEO_EXTENSION_FEATURE_KEY } from './video-extension'
import { getPresignedUrl, headR2Object, uploadStreamToR2 } from '@markless/server/src/lib/storage/r2-storage'
import { probeVideo, type VideoProbe } from '@markless/server/src/lib/video/probe'

export const VIDEO_EXTENSION_UPLOAD_PREFIX = 'private/ai-video-extension-uploads/'
export const VIDEO_EXTENSION_UPLOAD_RETENTION_MS = 24 * 60 * 60 * 1000
const UPLOAD_TTL_MS = 2 * 60 * 60 * 1000
const allowedContentTypes = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
const TOKEN_PATTERN = /^([A-Za-z0-9_-]{21})\.([0-9a-z]{6,12})\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{22})$/

export type VideoExtensionUpload = {
  key: string
  modelSlug: string
  contentType: string
}

function signingSecret(): string {
  const secret = getEnv('BETTER_AUTH_SECRET')
  if (!secret) throw new Error('Upload signing secret is not configured')
  return secret
}

function sign(id: string, expiresAt: string, modelSlug: string, contentType: string): string {
  return createHmac('sha256', signingSecret())
    .update(`video-extension-upload:${id}.${expiresAt}.${modelSlug}.${contentType}`)
    .digest().subarray(0, 16).toString('base64url')
}

function getConfiguredModel(modelSlug: string) {
  return listVideoExtensionModels().find((model) => model.slug === modelSlug) ?? null
}

export async function storeVideoExtensionUpload(input: {
  modelSlug: string
  size: number
  contentType: string
  body: ReadableStream<Uint8Array>
}) {
  const model = getConfiguredModel(input.modelSlug)
  if (!model) throw new Error('app.videoExtend.upload.modelUnavailable')
  if (!allowedContentTypes.has(input.contentType)) throw new Error('app.videoExtend.upload.invalid')
  if (model.sourceContentTypes?.length && !model.sourceContentTypes.includes(input.contentType)) {
    throw new Error('app.videoExtend.upload.invalid')
  }
  if (!Number.isSafeInteger(input.size) || input.size < 1 || input.size > model.sourceMaxBytes) {
    throw new Error('app.videoExtend.upload.tooLarge')
  }

  const id = nanoid(21)
  const expiresAt = Date.now() + UPLOAD_TTL_MS
  const expiresAtText = expiresAt.toString(36)
  const key = `${VIDEO_EXTENSION_UPLOAD_PREFIX}${id}.${input.contentType === 'video/webm' ? 'webm' : 'mp4'}`
  let actualSize = 0
  let sizeExceeded = false
  const boundedBody = input.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      actualSize += chunk.byteLength
      if (actualSize > input.size || actualSize > model.sourceMaxBytes) {
        sizeExceeded = true
        throw new Error('Video upload exceeds declared size')
      }
      controller.enqueue(chunk)
    },
  }))
  try {
    await uploadStreamToR2(boundedBody, key, input.contentType, { partSize: 8 * 1024 * 1024, queueSize: 2 })
  } catch (error) {
    if (sizeExceeded) throw new Error('app.videoExtend.upload.tooLarge')
    throw error
  }
  if (actualSize !== input.size) throw new Error('app.videoExtend.upload.invalid')
  const token = [
    id,
    expiresAtText,
    Buffer.from(input.modelSlug).toString('base64url'),
    Buffer.from(input.contentType).toString('base64url'),
    sign(id, expiresAtText, input.modelSlug, input.contentType),
  ].join('.')
  return { token, contentType: input.contentType, expiresAt }
}

export function resolveVideoExtensionUpload(token: unknown): VideoExtensionUpload | null {
  if (typeof token !== 'string') return null
  const match = TOKEN_PATTERN.exec(token)
  if (!match) return null
  const [, id, expiresAtText, modelText, contentTypeText, signature] = match
  const expiresAt = Number.parseInt(expiresAtText, 36)
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null
  let modelSlug: string
  let contentType: string
  try {
    modelSlug = Buffer.from(modelText, 'base64url').toString('utf8')
    contentType = Buffer.from(contentTypeText, 'base64url').toString('utf8')
    const expected = Buffer.from(sign(id, expiresAtText, modelSlug, contentType), 'base64url')
    const actual = Buffer.from(signature, 'base64url')
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  } catch {
    return null
  }
  if (!allowedContentTypes.has(contentType) || !getConfiguredModel(modelSlug)) return null
  const extension = contentType === 'video/webm' ? 'webm' : 'mp4'
  return { key: `${VIDEO_EXTENSION_UPLOAD_PREFIX}${id}.${extension}`, modelSlug, contentType }
}

export function issueVideoExtensionReuseToken(key: unknown, modelSlug: unknown, contentType: unknown) {
  if (typeof key !== 'string' || typeof modelSlug !== 'string' || typeof contentType !== 'string'
    || !key.startsWith(VIDEO_EXTENSION_UPLOAD_PREFIX) || !allowedContentTypes.has(contentType)
    || !getConfiguredModel(modelSlug)) return null
  const match = /^private\/ai-video-extension-uploads\/([A-Za-z0-9_-]{21})\.(mp4|webm)$/.exec(key)
  if (!match || (match[2] === 'webm') !== (contentType === 'video/webm')) return null
  const expiresAtText = (Date.now() + UPLOAD_TTL_MS).toString(36)
  return [match[1], expiresAtText, Buffer.from(modelSlug).toString('base64url'),
    Buffer.from(contentType).toString('base64url'), sign(match[1], expiresAtText, modelSlug, contentType)].join('.')
}

export async function validateVideoExtensionUpload(token: unknown, variantSlug: string) {
  const upload = resolveVideoExtensionUpload(token)
  if (!upload || upload.modelSlug !== variantSlug) throw new Error('app.ai.jobs.error.invalid')
  const [head, feature] = await Promise.all([
    headR2Object(upload.key),
    Promise.resolve(getAiFeature(VIDEO_EXTENSION_FEATURE_KEY)),
  ])
  const variant = feature?.variants?.[variantSlug]
  const extension = variant?.extension
  if (!variant || !extension || head.contentLength < 1 || head.contentLength > extension.sourceMaxBytes
    || head.contentType !== upload.contentType) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  let sourceMetadata: VideoProbe
  try {
    sourceMetadata = await probeVideo(await getPresignedUrl(upload.key, 6 * 3600))
  } catch {
    throw new Error('app.ai.jobs.error.invalid')
  }
  if (sourceMetadata.durationSeconds < extension.sourceMinDurationSeconds
    || sourceMetadata.durationSeconds > extension.sourceMaxDurationSeconds
    || (extension.sourceContentTypes?.length && !extension.sourceContentTypes.includes(upload.contentType))
    || (extension.sourceVideoCodecs?.length && !extension.sourceVideoCodecs.includes(sourceMetadata.videoCodec))) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  if (extension.sourceContentTypes?.includes('video/mp4')
    && !sourceMetadata.containerFormat.split(',').includes('mp4')) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  return { upload, extension, sourceMetadata }
}
