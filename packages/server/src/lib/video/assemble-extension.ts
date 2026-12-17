import { spawn } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { uploadStreamToR2 } from '@markless/server/src/lib/storage/r2-storage'
import { probeVideo, type VideoProbe } from './probe'
import type { VideoExtensionOutputMode } from '@markless/server/src/lib/ai/features'

type AssembleVideoExtensionInput = {
  sourceUrl: string
  generatedUrl: string
  sourceMetadata: VideoProbe
  outputMode: VideoExtensionOutputMode
  requireSourcePlusExtensionDuration?: boolean
  requestedExtensionSeconds: number
  targetWidth: number
  targetHeight: number
  outputKey: string
  maxOutputBytes: number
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
      else reject(new Error(`Video extension render failed: ${stderr.slice(-2000)}`))
    })
  })
}

function normalizedVideoFilter(width: number, height: number): string {
  const safeWidth = Math.max(2, Math.floor(width / 2) * 2)
  const safeHeight = Math.max(2, Math.floor(height / 2) * 2)
  return `fps=30,scale=${safeWidth}:${safeHeight}:force_original_aspect_ratio=decrease,pad=${safeWidth}:${safeHeight}:(ow-iw)/2:(oh-ih)/2,setsar=1,setpts=PTS-STARTPTS`
}

function audioSegment(index: number, hasAudio: boolean, duration: number, label: string): string {
  if (hasAudio) return `[${index}:a:0]aresample=48000,atrim=duration=${duration},asetpts=PTS-STARTPTS[${label}]`
  return `anullsrc=r=48000:cl=stereo,atrim=duration=${duration},asetpts=PTS-STARTPTS[${label}]`
}

async function checkRemoteVideo(url: string, maxDurationSeconds: number): Promise<VideoProbe> {
  const metadata = await probeVideo(url)
  if (metadata.durationSeconds > maxDurationSeconds + 1) throw new Error('Generated extension exceeds the requested duration')
  if (metadata.durationSeconds < 0.5) throw new Error('Generated extension is too short')
  return metadata
}

export async function assembleVideoExtension(input: AssembleVideoExtensionInput) {
  const source = input.sourceMetadata
  const probeStartedAt = Date.now()
  const generated = await checkRemoteVideo(input.generatedUrl,
    input.outputMode === 'continuation'
      ? input.requestedExtensionSeconds + 1
      : source.durationSeconds + input.requestedExtensionSeconds + 1)
  if (input.outputMode === 'full_video' && input.requireSourcePlusExtensionDuration
    && generated.durationSeconds + 1 < source.durationSeconds + input.requestedExtensionSeconds) {
    throw new Error('Generated video does not contain the source video and requested continuation')
  }
  const probeMs = Date.now() - probeStartedAt
  const directory = await mkdtemp(join(tmpdir(), 'video-extension-'))
  const outputPath = join(directory, 'extended.mp4')

  try {
    const width = Math.max(2, Math.floor(input.targetWidth / 2) * 2)
    const height = Math.max(2, Math.floor(input.targetHeight / 2) * 2)
    const encodeStartedAt = Date.now()
    if (input.outputMode === 'full_video') {
      await runProcess('ffmpeg', [
        '-nostdin', '-y', '-i', input.generatedUrl,
        '-vf', normalizedVideoFilter(width, height),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outputPath,
      ], 15 * 60_000)
    } else {
      const totalDuration = source.durationSeconds + generated.durationSeconds
      const filter = [
        `[0:v:0]${normalizedVideoFilter(width, height)}[v0]`,
        `[1:v:0]${normalizedVideoFilter(width, height)}[v1]`,
        `[v0][v1]concat=n=2:v=1:a=0[vout]`,
        audioSegment(0, source.hasAudio, source.durationSeconds, 'a0'),
        audioSegment(1, generated.hasAudio, generated.durationSeconds, 'a1'),
        `[a0][a1]concat=n=2:v=0:a=1[aout]`,
      ].join(';')
      await runProcess('ffmpeg', [
        '-nostdin', '-y', '-i', input.sourceUrl, '-i', input.generatedUrl,
        '-filter_complex', filter,
        '-map', '[vout]', '-map', '[aout]', '-t', totalDuration.toFixed(3),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outputPath,
      ], 20 * 60_000)
    }

    const outputStat = await stat(outputPath)
    if (outputStat.size <= 0 || outputStat.size > input.maxOutputBytes) {
      throw new Error('Final video exceeds the configured output size limit')
    }
    const encodeMs = Date.now() - encodeStartedAt
    const uploadStartedAt = Date.now()
    await uploadStreamToR2(createReadStream(outputPath), input.outputKey, 'video/mp4')
    return {
      // 仅用于耗时日志，调用方必须在写入数据库前把它拆出去
      timings: { probeMs, encodeMs, uploadMs: Date.now() - uploadStartedAt, outputBytes: outputStat.size },
      durationSeconds: input.outputMode === 'full_video' ? generated.durationSeconds : source.durationSeconds + generated.durationSeconds,
      width,
      height,
      sizeBytes: outputStat.size,
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
