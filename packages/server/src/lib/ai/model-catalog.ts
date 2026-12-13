import type { AiFeature } from './features'

/**
 * Model capabilities, Replicate input mappings, pinned versions and credit rules
 * live here. Keep provider credentials and deployment switches in environment
 * configuration.
 */
type ConfiguredAiFeature = AiFeature & { enabled?: boolean }

export type ImageToVideoModelPricing = {
  durationSeconds: number
  durationLabel: string
  resolution?: string
  baseCost: number
}

export type ImageToVideoModelVersion = {
  name: string
  slug: string
  isActive: boolean
  durations: string[]
  aspectRatios: string[]
  resolutions?: string[]
  pricing: ImageToVideoModelPricing[]
}

export type ImageToVideoModelFamily = {
  name: string
  slug: string
  sortOrder: number
  isActive: boolean
  defaultVersionSlug: string
  logo: { image?: string; initial?: string; gradient: string; useBrandBg?: boolean | 'dark' }
  previewVideo?: { src: string; poster?: string }
  versions: ImageToVideoModelVersion[]
}

export const IMAGE_TO_VIDEO_MODELS: ImageToVideoModelFamily[] = [
  {
    name: 'Wan 2.5',
    slug: 'wan-2.5-i2v',
    sortOrder: 1,
    isActive: true,
    defaultVersionSlug: 'wan-video/wan-2.5-i2v',
    logo: { initial: 'W', gradient: 'from-green-500 to-teal-500', useBrandBg: 'dark' },
    versions: [{
      name: 'Wan 2.5',
      slug: 'wan-video/wan-2.5-i2v',
      isActive: true,
      durations: ['5s'],
      aspectRatios: ['16:9', '9:16', '1:1'],
      pricing: [{ durationSeconds: 5, durationLabel: '5s', baseCost: 50 }],
    }],
  },
  {
    name: 'Kling 2.5 Turbo',
    slug: 'kling-v2.5-turbo-pro',
    sortOrder: 2,
    isActive: true,
    defaultVersionSlug: 'kwaivgi/kling-v2.5-turbo-pro',
    logo: { initial: 'K', gradient: 'from-blue-500 to-cyan-500', useBrandBg: 'dark' },
    versions: [{
      name: 'Kling 2.5 Turbo',
      slug: 'kwaivgi/kling-v2.5-turbo-pro',
      isActive: true,
      durations: ['5s', '10s'],
      aspectRatios: ['16:9', '9:16', '1:1'],
      pricing: [
        { durationSeconds: 5, durationLabel: '5s', baseCost: 67 },
        { durationSeconds: 10, durationLabel: '10s', baseCost: 134 },
      ],
    }],
  },
]

export const AI_MODEL_CATALOG: Record<string, ConfiguredAiFeature> = {
  'video-extend': {
    // The sample credit amounts below have not been approved for production.
    // Keep this model unavailable until the prices are reviewed.
    enabled: false,
    kind: 'video_single',
    version: 'ec4038031bd995587e826dc4774b9853fac3f6b513a31e06bbc0aabb8a1d47da',
    credits: 100,
    promptField: 'prompt',
    imageFields: ['image'],
    videoField: 'reference_videos',
    videoInputFormat: 'url_array',
    optionFields: {
      extensionSeconds: 'duration',
      resolution: 'resolution',
      aspectRatio: 'aspect_ratio',
      generateAudio: 'generate_audio',
      watermark: 'watermark',
    },
    params: {
      generate_audio: true,
      output_format: 'mp4',
    },
    optionValues: {
      resolution: ['480p', '720p'],
      aspectRatio: ['adaptive'],
      generateAudio: [true, false],
      watermark: [false, true],
    },
    defaultVariant: 'bytedance/seedance-2.5',
    variants: {
      'bytedance/seedance-2.5': {
        name: 'Seedance 2.5',
        version: 'ec4038031bd995587e826dc4774b9853fac3f6b513a31e06bbc0aabb8a1d47da',
        credits: 100,
        pricingRules: [
          { when: { extensionSeconds: 5, resolution: '480p', aspectRatio: 'adaptive' }, credits: 250 },
          { when: { extensionSeconds: 5, resolution: '720p', aspectRatio: 'adaptive' }, credits: 500 },
          { when: { extensionSeconds: 10, resolution: '480p', aspectRatio: 'adaptive' }, credits: 500 },
          { when: { extensionSeconds: 10, resolution: '720p', aspectRatio: 'adaptive' }, credits: 1000 },
          { when: { extensionSeconds: 15, resolution: '480p', aspectRatio: 'adaptive' }, credits: 750 },
          { when: { extensionSeconds: 15, resolution: '720p', aspectRatio: 'adaptive' }, credits: 1500 },
          { when: { extensionSeconds: 20, resolution: '480p', aspectRatio: 'adaptive' }, credits: 1000 },
          { when: { extensionSeconds: 20, resolution: '720p', aspectRatio: 'adaptive' }, credits: 2000 },
          { when: { extensionSeconds: 30, resolution: '480p', aspectRatio: 'adaptive' }, credits: 1500 },
          { when: { extensionSeconds: 30, resolution: '720p', aspectRatio: 'adaptive' }, credits: 3000 },
        ],
        optionValues: {
          resolution: ['480p', '720p'],
          aspectRatio: ['adaptive'],
          generateAudio: [true, false],
          watermark: [false, true],
        },
        extension: {
          sourceMaxDurationSeconds: 30,
          sourceMaxBytes: 104857600,
          maxOutputBytes: 536870912,
          inputMode: 'source_video',
          outputMode: 'continuation',
          options: [
            { seconds: 5, credits: 250, resolutions: ['480p', '720p'], aspectRatios: ['adaptive'] },
            { seconds: 10, credits: 500, resolutions: ['480p', '720p'], aspectRatios: ['adaptive'] },
            { seconds: 15, credits: 750, resolutions: ['480p', '720p'], aspectRatios: ['adaptive'] },
            { seconds: 20, credits: 1000, resolutions: ['480p', '720p'], aspectRatios: ['adaptive'] },
            { seconds: 30, credits: 1500, resolutions: ['480p', '720p'], aspectRatios: ['adaptive'] },
          ],
        },
      },
    },
  },
}
