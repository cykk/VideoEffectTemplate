/**
 * 工作台 Image to Video 模型目录（UI 与 zeovid ai-models 结构对齐；Replicate version 由服务端 AI_FEATURES variants 校验）。
 */

export type ModelPricing = {
  durationSeconds: number
  durationLabel: string
  resolution?: string
  baseCost: number
}

export type ModelVersion = {
  name: string
  slug: string
  isActive: boolean
  durations: string[]
  aspectRatios: string[]
  resolutions?: string[]
  pricing: ModelPricing[]
}

export type ModelFamily = {
  name: string
  slug: string
  sortOrder: number
  isActive: boolean
  defaultVersionSlug: string
  logo: {
    image?: string
    initial?: string
    gradient: string
    useBrandBg?: boolean | 'dark'
  }
  previewVideo?: { src: string; poster?: string }
  versions: ModelVersion[]
}

export const IMAGE_TO_VIDEO_MODELS: ModelFamily[] = [
  {
    name: 'Wan 2.5',
    slug: 'wan-2.5-i2v',
    sortOrder: 1,
    isActive: true,
    defaultVersionSlug: 'wan-video/wan-2.5-i2v',
    logo: { initial: 'W', gradient: 'from-green-500 to-teal-500', useBrandBg: 'dark' },
    versions: [
      {
        name: 'Wan 2.5',
        slug: 'wan-video/wan-2.5-i2v',
        isActive: true,
        durations: ['5s'],
        aspectRatios: ['16:9', '9:16', '1:1'],
        pricing: [{ durationSeconds: 5, durationLabel: '5s', baseCost: 50 }],
      },
    ],
  },
  {
    name: 'Kling 2.5 Turbo',
    slug: 'kling-v2.5-turbo-pro',
    sortOrder: 2,
    isActive: true,
    defaultVersionSlug: 'kwaivgi/kling-v2.5-turbo-pro',
    logo: { initial: 'K', gradient: 'from-blue-500 to-cyan-500', useBrandBg: 'dark' },
    versions: [
      {
        name: 'Kling 2.5 Turbo',
        slug: 'kwaivgi/kling-v2.5-turbo-pro',
        isActive: true,
        durations: ['5s', '10s'],
        aspectRatios: ['16:9', '9:16', '1:1'],
        pricing: [
          { durationSeconds: 5, durationLabel: '5s', baseCost: 67 },
          { durationSeconds: 10, durationLabel: '10s', baseCost: 134 },
        ],
      },
    ],
  },
]

export function getActiveImageToVideoModels(): ModelFamily[] {
  return IMAGE_TO_VIDEO_MODELS.filter((model) => model.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((model) => ({
      ...model,
      versions: model.versions.filter((version) => version.isActive),
    }))
    .filter((model) => model.versions.length > 0)
}

export function findModelVersion(slug: string): { family: ModelFamily; version: ModelVersion } | null {
  for (const family of IMAGE_TO_VIDEO_MODELS) {
    const version = family.versions.find((item) => item.slug === slug)
    if (version) return { family, version }
  }
  return null
}
