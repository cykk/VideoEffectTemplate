import { NextResponse } from 'next/server'
import { getAiFeature, listAiFeaturePricing } from '@markless/server/src/lib/ai/features'
import { IMAGE_TO_VIDEO_FEATURE_KEY } from '@markless/server/src/lib/ai/image-to-video'
import { IMAGE_TO_VIDEO_MODELS } from '@markless/server/src/lib/ai/model-catalog'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const feature = getAiFeature(IMAGE_TO_VIDEO_FEATURE_KEY)
  const variants = feature?.variants
    ? Object.entries(feature.variants).map(([slug, variant]) => ({
        slug,
        credits: variant.credits,
        pricingRules: variant.pricingRules ?? feature.pricingRules ?? null,
        optionValues: listAiFeaturePricing(feature, slug).optionValues,
      }))
    : []
  return NextResponse.json({
    ok: true,
    featureKey: IMAGE_TO_VIDEO_FEATURE_KEY,
    available: Boolean(feature && feature.kind === 'image_single'),
    models: IMAGE_TO_VIDEO_MODELS,
    defaultVariant: feature?.defaultVariant ?? variants[0]?.slug ?? null,
    variants,
    baseCredits: feature?.credits ?? null,
    pricingRules: feature?.pricingRules ?? null,
    optionValues: feature ? listAiFeaturePricing(feature).optionValues : {},
  })
}
