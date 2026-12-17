import { getEnv } from '@markless/shared/src/lib/config/env'
import { creditsForProviderCost } from '@markless/shared/src/lib/credits/margin-pricing'
import { AI_MODEL_CATALOG } from './model-catalog'

export type AiFeatureKind = 'text' | 'image_pair' | 'image_single' | 'audio_single' | 'video_single'
export type AiVideoInputFormat = 'url' | 'url_array'
export type VideoExtensionOutputMode = 'continuation' | 'full_video'
export type VideoExtensionInputMode = 'source_video' | 'tail_clip' | 'last_frame'
export type AiPricingValue = string | number | boolean
export type AiPricingRule = { when: Record<string, AiPricingValue>; credits: number }
export type AiOptionValues = Record<string, AiPricingValue[]>
export type AiBillingDuration = 'extension' | 'output_video' | 'extension_plus_source'

export type VideoExtensionOption = {
  seconds: number
  credits: number
  resolutions: string[]
  aspectRatios: string[]
}

export type VideoExtensionModelConfig = {
  sourceMinDurationSeconds: number
  sourceMaxDurationSeconds: number
  sourceMaxBytes: number
  sourceContentTypes?: string[]
  sourceVideoCodecs?: string[]
  maxOutputBytes: number
  outputMode: VideoExtensionOutputMode
  inputMode: VideoExtensionInputMode
  options: VideoExtensionOption[]
}

export type AiFeatureVariant = {
  name: string
  version: string
  promptFallback?: string
  billingDuration?: AiBillingDuration
  providerCostPerSecondUsd?: number
  providerCostPerSecondUsdByResolution?: Record<string, number>
  sourceVideoCostMultiplier?: number
  credits: number
  params?: Record<string, string | number | boolean>
  pricingRules?: AiPricingRule[]
  optionValues?: AiOptionValues
  extension?: VideoExtensionModelConfig
  videoField?: string
  videoInputFormat?: AiVideoInputFormat
  /** 站内选项（如 aspectRatio）不转发给模型：模型 schema 不支持或会忽略该字段时使用 */
  ignoredOptions?: string[]
  showInExtension?: boolean
}

export type AiFeature = {
  version: string
  credits: number
  kind: AiFeatureKind
  prompt?: string
  promptField: string
  imageFields: [string] | [string, string]
  audioField?: string
  videoField?: string
  videoInputFormat?: AiVideoInputFormat
  optionFields?: Record<string, string>
  params: Record<string, string | number | boolean>
  pricingRules?: AiPricingRule[]
  optionValues?: AiOptionValues
  variants?: Record<string, AiFeatureVariant>
  defaultVariant?: string
}

export type ResolvedAiFeatureRun = {
  version: string
  credits: number
  params: Record<string, string | number | boolean>
  extension?: VideoExtensionModelConfig
  modelName?: string
  promptFallback?: string
  billingDuration?: AiBillingDuration
  providerCostPerSecondUsd?: number
  providerCostPerSecondUsdByResolution?: Record<string, number>
  sourceVideoCostMultiplier?: number
  showInExtension?: boolean
  videoField?: string
  videoInputFormat?: AiVideoInputFormat
  ignoredOptions?: string[]
}

const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/
const VERSION_RE = /^[a-f0-9]{64}$/
const MODEL_SLUG = /^[a-z0-9._-]+\/[a-z0-9._-]+$/i

function readFeatures(): Record<string, unknown> | null {
  // Tests may provide isolated feature fixtures without changing the runtime catalog.
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    try {
      const fixture = JSON.parse(getEnv('AI_FEATURES', '{}') || '{}') as unknown
      if (fixture && typeof fixture === 'object' && !Array.isArray(fixture)) return fixture as Record<string, unknown>
    } catch {
      return null
    }
  }
  return AI_MODEL_CATALOG
}

function parseParams(source: unknown, promptField: string, reservedFields: string[]): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}
  if (!source || typeof source !== 'object' || Array.isArray(source)) return params
  for (const [name, value] of Object.entries(source as Record<string, unknown>)) {
    if (!FIELD_NAME.test(name) || name === promptField || reservedFields.includes(name)) continue
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') params[name] = value
  }
  return params
}

function parseOptionFields(source: unknown, reservedFields: string[]): Record<string, string> | undefined {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined
  const fields: Record<string, string> = {}
  for (const [option, field] of Object.entries(source as Record<string, unknown>)) {
    if (!FIELD_NAME.test(option) || typeof field !== 'string' || !FIELD_NAME.test(field) || reservedFields.includes(field)) continue
    fields[option] = field
  }
  return Object.keys(fields).length ? fields : undefined
}

function isPricingValue(value: unknown): value is AiPricingValue {
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean'
}

function parseOptionValues(source: unknown): AiOptionValues | undefined {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined
  const values: AiOptionValues = {}
  for (const [name, rawValues] of Object.entries(source as Record<string, unknown>)) {
    if (!FIELD_NAME.test(name) || !Array.isArray(rawValues) || rawValues.length === 0
      || !rawValues.every(isPricingValue)) return undefined
    values[name] = [...new Set(rawValues)]
  }
  return Object.keys(values).length ? values : undefined
}

function parsePricingRules(source: unknown): AiPricingRule[] | undefined {
  if (!Array.isArray(source) || source.length === 0) return undefined
  const rules: AiPricingRule[] = []
  const selectors = new Set<string>()
  for (const rawRule of source) {
    if (!rawRule || typeof rawRule !== 'object' || Array.isArray(rawRule)) return undefined
    const value = rawRule as Record<string, unknown>
    if (!Number.isSafeInteger(value.credits) || Number(value.credits) < 1
      || !value.when || typeof value.when !== 'object' || Array.isArray(value.when)) return undefined
    const when = value.when as Record<string, unknown>
    if (!Object.keys(when).every((key) => FIELD_NAME.test(key) && isPricingValue(when[key]))) return undefined
    const selector = JSON.stringify(Object.entries(when).sort(([left], [right]) => left.localeCompare(right)))
    if (selectors.has(selector)) return undefined
    selectors.add(selector)
    rules.push({ when: when as Record<string, AiPricingValue>, credits: Number(value.credits) })
  }
  return rules
}

function parseVideoExtensionConfig(raw: unknown): VideoExtensionModelConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const value = raw as Record<string, unknown>
  const outputMode = value.outputMode
  const inputMode = value.inputMode
  if (outputMode !== 'continuation' && outputMode !== 'full_video') return undefined
  if (inputMode !== 'source_video') return undefined
  if (!Number.isSafeInteger(value.sourceMaxDurationSeconds) || Number(value.sourceMaxDurationSeconds) < 1) return undefined
  const sourceMinDurationSeconds = value.sourceMinDurationSeconds === undefined ? 1 : Number(value.sourceMinDurationSeconds)
  if (!Number.isSafeInteger(sourceMinDurationSeconds) || sourceMinDurationSeconds < 1
    || sourceMinDurationSeconds > Number(value.sourceMaxDurationSeconds)) return undefined
  if (!Number.isSafeInteger(value.sourceMaxBytes) || Number(value.sourceMaxBytes) < 1) return undefined
  if (!Number.isSafeInteger(value.maxOutputBytes) || Number(value.maxOutputBytes) < 1) return undefined
  if (!Array.isArray(value.options) || value.options.length === 0) return undefined

  const options: VideoExtensionOption[] = []
  for (const rawOption of value.options) {
    if (!rawOption || typeof rawOption !== 'object' || Array.isArray(rawOption)) return undefined
    const option = rawOption as Record<string, unknown>
    if (!Number.isSafeInteger(option.seconds) || Number(option.seconds) < 1) return undefined
    if (!Number.isSafeInteger(option.credits) || Number(option.credits) < 1) return undefined
    if (!Array.isArray(option.resolutions) || !option.resolutions.every((item) => typeof item === 'string' && /^([0-9]{3,4}p|4k|source)$/.test(item))) return undefined
    if (!Array.isArray(option.aspectRatios) || !option.aspectRatios.every((item) => typeof item === 'string' && /^(\d{1,2}:\d{1,2}|adaptive)$/.test(item))) return undefined
    options.push({
      seconds: Number(option.seconds),
      credits: Number(option.credits),
      resolutions: option.resolutions as string[],
      aspectRatios: option.aspectRatios as string[],
    })
  }

  if (new Set(options.map((option) => option.seconds)).size !== options.length) return undefined
  return {
    sourceMinDurationSeconds,
    sourceMaxDurationSeconds: Number(value.sourceMaxDurationSeconds),
    sourceMaxBytes: Number(value.sourceMaxBytes),
    sourceContentTypes: Array.isArray(value.sourceContentTypes)
      ? value.sourceContentTypes.filter((item): item is string => typeof item === 'string' && /^video\/[a-z0-9.+-]+$/.test(item))
      : undefined,
    sourceVideoCodecs: Array.isArray(value.sourceVideoCodecs)
      ? value.sourceVideoCodecs.filter((item): item is string => typeof item === 'string' && /^[a-z0-9_-]{1,20}$/i.test(item))
      : undefined,
    maxOutputBytes: Number(value.maxOutputBytes),
    outputMode,
    inputMode,
    options,
  }
}

function parseVariants(
  raw: unknown,
  promptField: string,
  reservedFields: string[],
  kind: AiFeatureKind,
): Record<string, AiFeatureVariant> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const variants: Record<string, AiFeatureVariant> = {}
  for (const [slug, rawVariant] of Object.entries(raw as Record<string, unknown>)) {
    if (!MODEL_SLUG.test(slug) || !rawVariant || typeof rawVariant !== 'object' || Array.isArray(rawVariant)) continue
    const variant = rawVariant as Record<string, unknown>
    if (typeof variant.version !== 'string' || !VERSION_RE.test(variant.version)) continue
    const extension = parseVideoExtensionConfig(variant.extension)
    const pricingRules = variant.pricingRules === undefined ? undefined : parsePricingRules(variant.pricingRules)
    const optionValues = variant.optionValues === undefined ? undefined : parseOptionValues(variant.optionValues)
    if ((variant.pricingRules !== undefined && !pricingRules) || (variant.optionValues !== undefined && !optionValues)) continue
    const fallbackCredits = Number.isSafeInteger(variant.credits) && Number(variant.credits) > 0
      ? Number(variant.credits)
      : extension?.options[0]?.credits
    if (!fallbackCredits || (kind === 'video_single' && !extension)) continue
    variants[slug] = {
      name: typeof variant.name === 'string' && variant.name.trim() ? variant.name.trim() : slug,
      version: variant.version,
      promptFallback: typeof variant.promptFallback === 'string' ? variant.promptFallback : undefined,
      billingDuration: variant.billingDuration === 'output_video'
        ? 'output_video'
        : variant.billingDuration === 'extension_plus_source' ? 'extension_plus_source' : 'extension',
      providerCostPerSecondUsd: typeof variant.providerCostPerSecondUsd === 'number'
        && Number.isFinite(variant.providerCostPerSecondUsd) && variant.providerCostPerSecondUsd > 0
        ? variant.providerCostPerSecondUsd
        : undefined,
      providerCostPerSecondUsdByResolution: variant.providerCostPerSecondUsdByResolution
        && typeof variant.providerCostPerSecondUsdByResolution === 'object'
        ? Object.fromEntries(Object.entries(variant.providerCostPerSecondUsdByResolution)
          .filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] > 0))
        : undefined,
      sourceVideoCostMultiplier: typeof variant.sourceVideoCostMultiplier === 'number'
        && Number.isFinite(variant.sourceVideoCostMultiplier) && variant.sourceVideoCostMultiplier >= 0
        ? variant.sourceVideoCostMultiplier
        : undefined,
      credits: fallbackCredits,
      params: parseParams(variant.params, promptField, reservedFields),
      pricingRules,
      optionValues,
      extension,
      videoField: typeof variant.videoField === 'string' && FIELD_NAME.test(variant.videoField) ? variant.videoField : undefined,
      videoInputFormat: variant.videoInputFormat === 'url_array' ? 'url_array' : variant.videoInputFormat === 'url' ? 'url' : undefined,
      ignoredOptions: Array.isArray(variant.ignoredOptions)
        ? variant.ignoredOptions.filter((name): name is string => typeof name === 'string' && FIELD_NAME.test(name))
        : undefined,
      showInExtension: variant.showInExtension === true,
    }
  }
  return Object.keys(variants).length ? variants : undefined
}

export function resolveAiFeatureRun(feature: AiFeature, variantSlug?: string): ResolvedAiFeatureRun {
  const slug = variantSlug || feature.defaultVariant
  if (slug && feature.variants?.[slug]) {
    const variant = feature.variants[slug]
    return {
      version: variant.version,
      credits: variant.credits,
      params: { ...feature.params, ...(variant.params ?? {}) },
      extension: variant.extension,
      modelName: variant.name,
      promptFallback: variant.promptFallback,
      billingDuration: variant.billingDuration,
      providerCostPerSecondUsd: variant.providerCostPerSecondUsd,
      providerCostPerSecondUsdByResolution: variant.providerCostPerSecondUsdByResolution,
      sourceVideoCostMultiplier: variant.sourceVideoCostMultiplier,
      showInExtension: variant.showInExtension,
      videoField: variant.videoField ?? feature.videoField,
      videoInputFormat: variant.videoInputFormat ?? feature.videoInputFormat,
      ignoredOptions: variant.ignoredOptions,
    }
  }
  return { version: feature.version, credits: feature.credits, params: { ...feature.params }, videoField: feature.videoField, videoInputFormat: feature.videoInputFormat }
}

export function listAiFeaturePricing(feature: AiFeature, variantSlug?: string) {
  const variant = variantSlug ? feature.variants?.[variantSlug] : undefined
  return {
    credits: variant?.credits ?? feature.credits,
    pricingRules: variant?.pricingRules ?? feature.pricingRules ?? null,
    optionValues: { ...(feature.optionValues ?? {}), ...(variant?.optionValues ?? {}) },
  }
}

export function calculateAiFeatureCredits(
  feature: AiFeature,
  variantSlug: string | undefined,
  options: Record<string, string | number | boolean> = {},
): number {
  const variant = variantSlug ? feature.variants?.[variantSlug] : undefined
  if (variant?.billingDuration === 'output_video') {
    const sourceDurationSeconds = Number(options.sourceDurationSeconds)
    const extensionSeconds = Number(options.extensionSeconds)
    if (!Number.isFinite(sourceDurationSeconds) || sourceDurationSeconds <= 0
      || !Number.isFinite(extensionSeconds) || extensionSeconds <= 0
      || !variant.providerCostPerSecondUsd) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    return creditsForProviderCost((sourceDurationSeconds + extensionSeconds) * variant.providerCostPerSecondUsd)
  }
  if (variant?.billingDuration === 'extension_plus_source') {
    const sourceDurationSeconds = Number(options.sourceDurationSeconds)
    const extensionSeconds = Number(options.extensionSeconds)
    const resolution = String(options.resolution)
    const providerCostPerSecondUsd = variant.providerCostPerSecondUsdByResolution?.[resolution]
    if (!Number.isFinite(sourceDurationSeconds) || sourceDurationSeconds <= 0
      || !Number.isFinite(extensionSeconds) || extensionSeconds <= 0
      || !providerCostPerSecondUsd || variant.sourceVideoCostMultiplier === undefined) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    const providerCostUsd = providerCostPerSecondUsd
      * (extensionSeconds + sourceDurationSeconds * variant.sourceVideoCostMultiplier)
    return creditsForProviderCost(providerCostUsd)
  }
  const pricingRules = variant?.pricingRules ?? feature.pricingRules
  if (pricingRules) {
    const match = pricingRules
      .filter((rule) => Object.entries(rule.when).every(([key, value]) => options[key] === value))
      .sort((left, right) => Object.keys(right.when).length - Object.keys(left.when).length)[0]
    if (!match) throw new Error('app.ai.jobs.error.invalid')
    const specificity = Object.keys(match.when).length
    if (pricingRules.some((rule) => rule !== match && Object.keys(rule.when).length === specificity
      && Object.entries(rule.when).every(([key, value]) => options[key] === value))) {
      throw new Error('app.ai.jobs.error.unavailable')
    }
    return match.credits
  }
  if (variant?.extension) {
    const option = variant.extension.options.find((item) => item.seconds === options.extensionSeconds)
    if (!option) throw new Error('app.ai.jobs.error.invalid')
    return option.credits
  }
  return variant?.credits ?? feature.credits
}

export function validateAiFeatureOptions(
  feature: AiFeature,
  variantSlug: string | undefined,
  options: Record<string, string | number | boolean> = {},
) {
  const variant = variantSlug ? feature.variants?.[variantSlug] : undefined
  const optionValues = { ...(feature.optionValues ?? {}), ...(variant?.optionValues ?? {}) }
  return Object.entries(options).every(([key, value]) => !optionValues[key] || optionValues[key].includes(value))
}

export function listAiFeatures(): Array<{ key: string; credits: number; kind: AiFeatureKind }> {
  if (getEnv('REPLICATE_ENABLED') !== 'true') return []
  const features = readFeatures()
  if (!features) return []
  return Object.keys(features)
    .filter((key) => /^[a-z0-9_-]{1,40}$/.test(key))
    .map((key) => ({ key, feature: getAiFeature(key) }))
    .filter((item): item is { key: string; feature: AiFeature } => item.feature !== null)
    .map(({ key, feature }) => ({ key, credits: feature.credits, kind: feature.kind }))
}

export function listVideoExtensionModels(featureKey = 'video-extend') {
  const feature = getAiFeature(featureKey)
  if (!feature || feature.kind !== 'video_single') return []
  return Object.entries(feature.variants ?? {}).flatMap(([slug, variant]) => {
    if (!variant.extension || (variant.extension.outputMode !== 'continuation' && !variant.showInExtension)) return []
    return [{
      slug,
      name: variant.name,
      version: variant.version,
      billingDuration: variant.billingDuration,
      providerCostPerSecondUsd: variant.providerCostPerSecondUsd,
      providerCostPerSecondUsdByResolution: variant.providerCostPerSecondUsdByResolution,
      sourceVideoCostMultiplier: variant.sourceVideoCostMultiplier,
      ...variant.extension,
      pricingRules: variant.pricingRules ?? feature.pricingRules ?? null,
      optionValues: { ...(feature.optionValues ?? {}), ...(variant.optionValues ?? {}) },
    }]
  })
}

export function getAiFeature(key: string): AiFeature | null {
  if (getEnv('REPLICATE_ENABLED') !== 'true' || !getEnv('REPLICATE_API_TOKEN') || !getEnv('REPLICATE_WEBHOOK_SECRET')) return null
  const features = readFeatures()
  const rawFeature = features?.[key]
  if (!rawFeature || typeof rawFeature !== 'object' || Array.isArray(rawFeature)) return null
  const feature = rawFeature as Record<string, unknown>
  if (feature.enabled === false) return null
  const kind: AiFeatureKind = feature.kind === 'image_pair' || feature.kind === 'image_single'
    || feature.kind === 'audio_single' || feature.kind === 'video_single'
    ? feature.kind
    : 'text'
  const promptField = typeof feature.promptField === 'string' && FIELD_NAME.test(feature.promptField) ? feature.promptField : 'prompt'

  let imageFields: AiFeature['imageFields'] = ['image']
  const rawImageFields = Array.isArray(feature.imageFields) ? feature.imageFields : null
  if (kind === 'image_single' && typeof rawImageFields?.[0] === 'string' && FIELD_NAME.test(rawImageFields[0])) {
    imageFields = [rawImageFields[0]]
  }
  if (kind === 'image_pair') {
    const fields = rawImageFields ?? ['image', 'image_2']
    if (fields.length !== 2 || !fields.every((field) => typeof field === 'string' && FIELD_NAME.test(field)) || fields[0] === fields[1]) return null
    imageFields = [fields[0] as string, fields[1] as string]
  }

  const audioField = kind === 'audio_single'
    ? typeof feature.audioField === 'string' && FIELD_NAME.test(feature.audioField) ? feature.audioField : 'audio'
    : undefined
  const videoField = kind === 'video_single'
    ? typeof feature.videoField === 'string' && FIELD_NAME.test(feature.videoField) ? feature.videoField : 'video'
    : undefined
  if (feature.videoInputFormat !== undefined && feature.videoInputFormat !== 'url' && feature.videoInputFormat !== 'url_array') return null
  const videoInputFormat = feature.videoInputFormat === 'url_array' ? 'url_array' : 'url'
  if (videoInputFormat === 'url_array' && kind !== 'video_single') return null
  const reservedFields = [...imageFields, ...(audioField ? [audioField] : []), ...(videoField ? [videoField] : [])]
  const optionFields = parseOptionFields(feature.optionFields, [...reservedFields, promptField])
  const protectedFields = [...reservedFields, ...Object.values(optionFields ?? {})]
  const params = parseParams(feature.params, promptField, protectedFields)
  const pricingRules = feature.pricingRules === undefined ? undefined : parsePricingRules(feature.pricingRules)
  const optionValues = feature.optionValues === undefined ? undefined : parseOptionValues(feature.optionValues)
  if ((feature.pricingRules !== undefined && !pricingRules) || (feature.optionValues !== undefined && !optionValues)) return null
  const variants = parseVariants(feature.variants, promptField, protectedFields, kind)
  if (feature.variants !== undefined && !variants) return null
  const defaultVariant = typeof feature.defaultVariant === 'string' ? feature.defaultVariant : undefined
  if (defaultVariant && !variants?.[defaultVariant]) return null

  let version = typeof feature.version === 'string' && VERSION_RE.test(feature.version) ? feature.version : ''
  let credits = Number.isSafeInteger(feature.credits) && Number(feature.credits) > 0 ? Number(feature.credits) : 0
  if (variants && defaultVariant && variants[defaultVariant]) {
    version ||= variants[defaultVariant].version
    credits ||= variants[defaultVariant].credits
  }
  if ((!version || !credits) && variants) {
    const first = Object.values(variants)[0]
    if (first) {
      version ||= first.version
      credits ||= first.credits
    }
  }
  if (!version || !credits || (kind === 'video_single' && (!variants || !videoField || !optionFields))) return null

  const prompt = typeof feature.prompt === 'string' && feature.prompt.trim() && feature.prompt.length <= 2000
    ? feature.prompt.trim()
    : undefined
  return {
    version, credits, kind, prompt, promptField, imageFields, audioField, videoField,
    videoInputFormat, optionFields, params, pricingRules, optionValues, variants,
    defaultVariant,
  }
}
