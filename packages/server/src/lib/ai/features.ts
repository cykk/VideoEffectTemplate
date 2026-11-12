import { getEnv } from '@markless/shared/src/lib/config/env'

export type AiFeatureKind = 'text' | 'image_pair' | 'image_single'

export type AiFeatureVariant = {
  version: string
  credits: number
  params?: Record<string, string | number | boolean>
}

export type AiFeature = {
  version: string
  credits: number
  kind: AiFeatureKind
  /** 仅 image_pair 使用，缺省时回退到内置默认 Prompt。 */
  prompt?: string
  promptField: string
  /** image_single 一项；image_pair 两项。 */
  imageFields: [string] | [string, string]
  params: Record<string, string | number | boolean>
  variants?: Record<string, AiFeatureVariant>
  defaultVariant?: string
}

const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/
const VERSION_RE = /^[a-f0-9]{64}$/

function readFeatures(): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(getEnv('AI_FEATURES', '{}') || '{}') as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function parseParams(source: unknown, promptField: string, imageFields: string[]): Record<string, string | number | boolean> {
  const params: AiFeature['params'] = {}
  if (!source || typeof source !== 'object' || Array.isArray(source)) return params
  for (const [name, param] of Object.entries(source as Record<string, unknown>)) {
    if (!FIELD_NAME.test(name) || name === promptField || imageFields.includes(name)) continue
    if (typeof param === 'string' || typeof param === 'number' || typeof param === 'boolean') params[name] = param
  }
  return params
}

function parseVariants(
  raw: unknown,
  promptField: string,
  imageFields: string[],
): Record<string, AiFeatureVariant> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const variants: Record<string, AiFeatureVariant> = {}
  for (const [slug, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[a-z0-9._/-]{1,80}$/i.test(slug) || !value || typeof value !== 'object') continue
    const item = value as Record<string, unknown>
    if (typeof item.version !== 'string' || !VERSION_RE.test(item.version)) continue
    if (!Number.isSafeInteger(item.credits) || (item.credits as number) < 1) continue
    variants[slug] = {
      version: item.version,
      credits: item.credits as number,
      params: parseParams(item.params, promptField, imageFields),
    }
  }
  return Object.keys(variants).length > 0 ? variants : undefined
}

export function resolveAiFeatureRun(
  feature: AiFeature,
  variantSlug?: string,
): { version: string; credits: number; params: Record<string, string | number | boolean> } {
  const slug = variantSlug || feature.defaultVariant
  if (slug && feature.variants?.[slug]) {
    const variant = feature.variants[slug]
    return {
      version: variant.version,
      credits: variant.credits,
      params: { ...feature.params, ...variant.params },
    }
  }
  return { version: feature.version, credits: feature.credits, params: { ...feature.params } }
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

export function getAiFeature(key: string): AiFeature | null {
  if (getEnv('REPLICATE_ENABLED') !== 'true' || !getEnv('REPLICATE_API_TOKEN') || !getEnv('REPLICATE_WEBHOOK_SECRET')) {
    return null
  }
  const features = readFeatures()
  if (!features) return null
  const value = features[key]
  if (!value || typeof value !== 'object') return null
  const feature = value as Record<string, unknown>

  const kind: AiFeatureKind =
    feature.kind === 'image_pair'
      ? 'image_pair'
      : feature.kind === 'image_single'
        ? 'image_single'
        : 'text'

  const promptField =
    typeof feature.promptField === 'string' && FIELD_NAME.test(feature.promptField) ? feature.promptField : 'prompt'

  let imageFields: AiFeature['imageFields']
  const rawFields = Array.isArray(feature.imageFields) ? feature.imageFields : null
  if (kind === 'image_single') {
    const field = rawFields?.[0]
    if (typeof field !== 'string' || !FIELD_NAME.test(field)) imageFields = ['image']
    else imageFields = [field]
  } else if (kind === 'image_pair') {
    const fields = rawFields ?? ['image', 'image_2']
    if (
      fields.length !== 2 ||
      !fields.every((f) => typeof f === 'string' && FIELD_NAME.test(f)) ||
      fields[0] === fields[1]
    ) {
      return null
    }
    imageFields = [fields[0], fields[1]]
  } else {
    imageFields = ['image']
  }

  const params = parseParams(feature.params, promptField, [...imageFields])
  const variants = parseVariants(feature.variants, promptField, [...imageFields])
  const defaultVariant = typeof feature.defaultVariant === 'string' ? feature.defaultVariant : undefined

  let version = typeof feature.version === 'string' && VERSION_RE.test(feature.version) ? feature.version : ''
  let credits = Number.isSafeInteger(feature.credits) && (feature.credits as number) >= 1 ? (feature.credits as number) : 0

  if (variants && defaultVariant && variants[defaultVariant]) {
    if (!version) version = variants[defaultVariant].version
    if (!credits) credits = variants[defaultVariant].credits
  }

  if (!version || !credits) {
    if (variants) {
      const first = Object.values(variants)[0]
      if (first) {
        if (!version) version = first.version
        if (!credits) credits = first.credits
      }
    }
  }

  if (!version || !credits) return null

  const prompt =
    typeof feature.prompt === 'string' && feature.prompt.trim() && feature.prompt.length <= 2000
      ? feature.prompt.trim()
      : undefined

  return {
    version,
    credits,
    kind,
    prompt,
    promptField,
    imageFields,
    params,
    variants,
    defaultVariant,
  }
}
