import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { deleteFromR2, uploadStreamToR2 } from '@markless/server/src/lib/storage/r2-storage'
import { probeVideo } from '@markless/server/src/lib/video/probe'

export const MARKETING_VIDEO_MAX_BYTES = 120 * 1024 * 1024
export const MARKETING_VIDEO_MAX_DURATION_SECONDS = 60
export const MARKETING_VIDEO_SOFT_SIZE_LIMIT_BYTES = 15 * 1024 * 1024

const acceptedVideoTypes: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}

export type ProcessedMarketingVideoAsset = {
  videoUrl: string
  videoKey: string
  sourceVideoKey: string
  posterUrl: string
  posterKey: string
  durationSeconds: number
  width: number
  height: number
  fileSizeBytes: number
  sizeWarning: boolean
}

function runProcess(command: string, args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 12_000) stderr += chunk.toString('utf8').slice(0, 12_000 - stderr.length)
    })
    const timeout = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.once('close', (code) => {
      clearTimeout(timeout)
      if (code === 0) resolve()
      else reject(new Error(`Marketing video processing failed: ${stderr.slice(-2000)}`))
    })
  })
}

export async function processMarketingVideoAsset(file: File): Promise<ProcessedMarketingVideoAsset> {
  const extension = acceptedVideoTypes[file.type.toLowerCase()]
  if (!extension || file.size < 1 || file.size > MARKETING_VIDEO_MAX_BYTES) {
    throw new Error('invalid_video')
  }

  const directory = await mkdtemp(join(tmpdir(), 'marketing-video-'))
  const sourcePath = join(directory, `source.${extension}`)
  const outputPath = join(directory, 'playback.mp4')
  const posterPath = join(directory, 'poster.webp')
  const assetId = randomUUID()
  const sourceVideoKey = `private/marketing-media/${assetId}/source.${extension}`
  const videoKey = `public/marketing-media/${assetId}/video.mp4`
  const posterKey = `public/marketing-media/${assetId}/poster.webp`
  const uploadedKeys: string[] = []

  try {
    await pipeline(Readable.fromWeb(file.stream() as import('node:stream/web').ReadableStream), createWriteStream(sourcePath))
    const sourceMetadata = await probeVideo(sourcePath)
    if (sourceMetadata.durationSeconds > MARKETING_VIDEO_MAX_DURATION_SECONDS
      || sourceMetadata.width > 4096 || sourceMetadata.height > 4096) {
      throw new Error('video_out_of_range')
    }

    await runProcess('ffmpeg', [
      '-nostdin', '-y', '-i', sourcePath,
      '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', 'scale=w=min(1280\\,iw):h=min(1280\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,setsar=1',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-map_metadata', '-1',
      outputPath,
    ], 5 * 60_000)

    const playbackMetadata = await probeVideo(outputPath)
    const posterTime = Math.min(1.5, playbackMetadata.durationSeconds / 2)
    await runProcess('ffmpeg', [
      '-nostdin', '-y', '-ss', posterTime.toFixed(3), '-i', outputPath,
      '-frames:v', '1', '-vf', 'scale=w=min(1200\\,iw):h=min(1200\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2',
      '-c:v', 'libwebp', '-quality', '84', posterPath,
    ], 60_000)

    const [playbackStat] = await Promise.all([stat(outputPath), stat(posterPath)])
    const uploadAsset = async (path: string, key: string, contentType: string) => {
      const url = await uploadStreamToR2(createReadStream(path), key, contentType)
      uploadedKeys.push(key)
      return url
    }
    const uploads = await Promise.allSettled([
      uploadAsset(sourcePath, sourceVideoKey, file.type.toLowerCase()),
      uploadAsset(outputPath, videoKey, 'video/mp4'),
      uploadAsset(posterPath, posterKey, 'image/webp'),
    ])
    const failedUpload = uploads.find((result) => result.status === 'rejected')
    if (failedUpload?.status === 'rejected') throw failedUpload.reason
    const videoUrl = uploads[1].status === 'fulfilled' ? uploads[1].value : ''
    const posterUrl = uploads[2].status === 'fulfilled' ? uploads[2].value : ''

    return {
      videoUrl,
      videoKey,
      sourceVideoKey,
      posterUrl,
      posterKey,
      durationSeconds: Number(playbackMetadata.durationSeconds.toFixed(2)),
      width: playbackMetadata.width,
      height: playbackMetadata.height,
      fileSizeBytes: playbackStat.size,
      sizeWarning: playbackStat.size > MARKETING_VIDEO_SOFT_SIZE_LIMIT_BYTES,
    }
  } catch (error) {
    await Promise.all(uploadedKeys.map(key => deleteFromR2(key).catch(cleanupError => {
      console.error('[Marketing media] Failed to clean partial upload', { key, error: cleanupError })
    })))
    throw error
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
