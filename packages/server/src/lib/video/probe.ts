import { spawn } from 'node:child_process'

type ProbeStream = {
  codec_type?: string
  width?: number
  height?: number
  codec_name?: string
  sample_rate?: string
  channels?: number
}

export type VideoProbe = {
  durationSeconds: number
  width: number
  height: number
  hasAudio: boolean
}

type ProbeJson = {
  format?: { duration?: string }
  streams?: ProbeStream[]
}

export function probeVideo(input: string): Promise<VideoProbe> {
  return new Promise((resolve, reject) => {
    const child = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration:stream=codec_type,width,height',
      '-of', 'json',
      input,
    ], { stdio: ['ignore', 'pipe', 'pipe'] })
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    let outputBytes = 0
    let errorBytes = 0
    child.stdout.on('data', (chunk: Buffer) => {
      outputBytes += chunk.length
      if (outputBytes > 64 * 1024) {
        child.kill('SIGKILL')
        reject(new Error('Video probe output exceeded limit'))
        return
      }
      stdout.push(chunk)
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (errorBytes < 16 * 1024) {
        stderr.push(chunk.subarray(0, 16 * 1024 - errorBytes))
        errorBytes += chunk.length
      }
    })
    const timeout = setTimeout(() => child.kill('SIGKILL'), 120_000)
    child.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.once('close', (code) => {
      clearTimeout(timeout)
      if (code !== 0) {
        reject(new Error(`Video probe failed: ${Buffer.concat(stderr).toString('utf8').slice(0, 500)}`))
        return
      }
      try {
        const result = JSON.parse(Buffer.concat(stdout).toString('utf8')) as ProbeJson
        const video = result.streams?.find((stream) => stream.codec_type === 'video')
        const durationSeconds = Number(result.format?.duration)
        if (!video || !Number.isFinite(durationSeconds) || durationSeconds <= 0
          || !Number.isFinite(video.width) || !Number.isFinite(video.height)) {
          throw new Error('Video metadata is incomplete')
        }
        resolve({
          durationSeconds,
          width: Number(video.width),
          height: Number(video.height),
          hasAudio: result.streams?.some((stream) => stream.codec_type === 'audio') ?? false,
        })
      } catch (error) {
        reject(error)
      }
    })
  })
}
