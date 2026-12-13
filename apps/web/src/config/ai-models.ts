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

export function getActiveImageToVideoModels(models: ModelFamily[]): ModelFamily[] {
  return models.filter((model) => model.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((model) => ({
      ...model,
      versions: model.versions.filter((version) => version.isActive),
    }))
    .filter((model) => model.versions.length > 0)
}

export function findModelVersion(slug: string, models: ModelFamily[]): { family: ModelFamily; version: ModelVersion } | null {
  for (const family of models) {
    const version = family.versions.find((item) => item.slug === slug)
    if (version) return { family, version }
  }
  return null
}
