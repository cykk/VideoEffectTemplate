import { createHmac, timingSafeEqual } from 'node:crypto'
import { nanoid } from 'nanoid'
import { parseBuffer } from 'music-metadata'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { uploadToR2 } from '@markless/server/src/lib/storage/r2-storage'

export const MUSIC_VIDEO_UPLOAD_PREFIX = 'private/ai-audio-uploads/'
export const MUSIC_VIDEO_UPLOAD_MAX_BYTES = 20 * 1024 * 1024
export const MUSIC_VIDEO_MAX_DURATION_SECONDS = 60
export const MUSIC_VIDEO_UPLOAD_RETENTION_MS = 24 * 60 * 60 * 1000
const TOKEN_PATTERN = /^([A-Za-z0-9_-]{21})\.([0-9a-z]{6,12})\.([A-Za-z0-9_-]{22})$/

const audioTypes = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
} as const

type AudioExtension = keyof typeof audioTypes

function detectAudioExtension(buffer: Buffer): AudioExtension | null {
  if (buffer.length < 12) return null
  if (buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0) return 'aac'
  if (buffer.subarray(0, 3).toString('ascii') === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'mp3'
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WAVE') return 'wav'
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') return 'm4a'
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') return 'ogg'
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm'
  return null
}

function signingSecret(): string {
  const secret = getEnv('BETTER_AUTH_SECRET')
  if (!secret) throw new Error('Upload signing secret is not configured')
  return secret
}

function sign(id: string, expiresAt: string): string {
  return createHmac('sha256', signingSecret()).update(`music-video-upload:${id}.${expiresAt}`)
    .digest().subarray(0, 16).toString('base64url')
}

export async function storeMusicVideoAudio(buffer: Buffer) {
  const extension = detectAudioExtension(buffer)
  if (!extension || buffer.length > MUSIC_VIDEO_UPLOAD_MAX_BYTES) return null
  let duration: number | undefined
  try {
    const metadata = await parseBuffer(buffer, { mimeType: audioTypes[extension], size: buffer.length }, { duration: true })
    duration = metadata.format.duration
  } catch {
    return null
  }
  if (!Number.isFinite(duration) || !duration || duration <= 0) return null
  if (duration > MUSIC_VIDEO_MAX_DURATION_SECONDS) return { error: 'too_long' as const }
  const id = nanoid(21)
  const expiresAt = Date.now() + 2 * 60 * 60 * 1000
  const expiresAtText = expiresAt.toString(36)
  await uploadToR2(buffer, `${MUSIC_VIDEO_UPLOAD_PREFIX}${id}`, audioTypes[extension])
  return { token: `${id}.${expiresAtText}.${sign(id, expiresAtText)}`, expiresAt }
}

export function resolveMusicVideoAudioKey(token: unknown): string | null {
  if (typeof token !== 'string') return null
  const match = TOKEN_PATTERN.exec(token)
  if (!match) return null
  const [, id, expiresAtText, signature] = match
  const expiresAt = Number.parseInt(expiresAtText, 36)
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null
  try {
    const expected = Buffer.from(sign(id, expiresAtText), 'base64url')
    const actual = Buffer.from(signature, 'base64url')
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  } catch { return null }
  return `${MUSIC_VIDEO_UPLOAD_PREFIX}${id}`
}

export function issueMusicVideoReuseToken(key: unknown) {
  if (typeof key !== 'string' || !key.startsWith(MUSIC_VIDEO_UPLOAD_PREFIX)) return null
  const match = /^private\/ai-audio-uploads\/([A-Za-z0-9_-]{21})$/.exec(key)
  if (!match) return null
  const expiresAtText = (Date.now() + 2 * 60 * 60 * 1000).toString(36)
  return `${match[1]}.${expiresAtText}.${sign(match[1], expiresAtText)}`
}

