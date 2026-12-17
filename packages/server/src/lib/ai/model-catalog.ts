import type { AiFeature, AiFeatureVariant, AiPricingRule, VideoExtensionOption } from './features'

/**
 * Model capabilities, Replicate input mappings, pinned versions and credit rules
 * live here. Keep provider credentials and deployment switches in environment
 * configuration.
 */
// Catalog input type. The parser fills in omitted values: feature `version` and
// `credits` come from the default variant, and a variant's `credits` falls back
// to its first extension option. Prices are defined by `pricingRules`.
type ConfiguredAiFeatureVariant = Omit<AiFeatureVariant, 'credits'> & { credits?: number }
type ConfiguredAiFeature = Omit<AiFeature, 'version' | 'credits' | 'variants'> & {
  version?: string
  credits?: number
  variants?: Record<string, ConfiguredAiFeatureVariant>
  enabled?: boolean
}

export type ImageToVideoModelVersion = {
  name: string
  slug: string
  isActive: boolean
  durations: string[]
  aspectRatios: string[]
  resolutions?: string[]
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
    }],
  },
]

/** Gemini Omni 1.2 Flash：延长 3–15s（每秒一档）；积分 = 分辨率单价 × 秒数。 */
const GEMINI_OMNI_FLASH_RESOLUTIONS = ['360p', '720p', '1080p', '4k'] as const
const GEMINI_OMNI_FLASH_CREDITS_PER_SECOND: Record<(typeof GEMINI_OMNI_FLASH_RESOLUTIONS)[number], number> = {
  '360p': 30,
  '720p': 50,
  '1080p': 70,
  '4k': 100,
}

function buildGeminiOmniFlashExtensionCatalog(): {
  pricingRules: AiPricingRule[]
  options: VideoExtensionOption[]
} {
  const options: VideoExtensionOption[] = []
  const pricingRules: AiPricingRule[] = []
  const resolutions = [...GEMINI_OMNI_FLASH_RESOLUTIONS]
  const aspectRatios = ['adaptive']
  for (let seconds = 3; seconds <= 15; seconds += 1) {
    options.push({
      seconds,
      credits: GEMINI_OMNI_FLASH_CREDITS_PER_SECOND['360p'] * seconds,
      resolutions,
      aspectRatios,
    })
    for (const resolution of GEMINI_OMNI_FLASH_RESOLUTIONS) {
      pricingRules.push({
        when: { extensionSeconds: seconds, resolution },
        credits: GEMINI_OMNI_FLASH_CREDITS_PER_SECOND[resolution] * seconds,
      })
    }
  }
  return { pricingRules, options }
}

const geminiOmniFlashExtensionCatalog = buildGeminiOmniFlashExtensionCatalog()

export const AI_MODEL_CATALOG: Record<string, ConfiguredAiFeature> = {
  'video-extend': {
    kind: 'video_single',
    promptField: 'prompt',
    imageFields: ['image'],
    videoField: 'video',
    optionFields: {
      extensionSeconds: 'duration',
      resolution: 'resolution',
      aspectRatio: 'aspect_ratio',
      generateAudio: 'generate_audio',
      watermark: 'watermark',
    },
    params: {},
    defaultVariant: 'bytedance/seedance-2.5',
    variants: {
      'bytedance/seedance-2.5': {
        name: 'Seedance 2.5',
        version: 'ec4038031bd995587e826dc4774b9853fac3f6b513a31e06bbc0aabb8a1d47da',
        videoField: 'reference_videos',
        videoInputFormat: 'url_array',
        params: {
          generate_audio: true,
          output_format: 'mp4',
        },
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
      'google/gemini-omni-1.2-flash': {
        name: 'Gemini Omni 1.2 Flash',
        version: 'af22a30c8609ad0448283a7d7187f0fda071c7f95d7d7fde270dba61a4ed0de8',
        // Replicate 的 aspect_ratio 仅接受 16:9 / 9:16，且编辑视频时会被忽略；站内的 adaptive 不能转发
        ignoredOptions: ['aspectRatio'],
        pricingRules: geminiOmniFlashExtensionCatalog.pricingRules,
        optionValues: {
          resolution: ['360p', '720p', '1080p', '4k'],
          aspectRatio: ['adaptive'],
        },
        extension: {
          sourceMaxDurationSeconds: 15,
          sourceMaxBytes: 104857600,
          maxOutputBytes: 536870912,
          inputMode: 'source_video',
          outputMode: 'full_video',
          options: geminiOmniFlashExtensionCatalog.options,
        },
      },
    },
  },
}
