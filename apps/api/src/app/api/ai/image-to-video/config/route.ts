import { NextResponse } from 'next/server'
import { getAiFeature } from '@markless/server/src/lib/ai/features'
import { IMAGE_TO_VIDEO_FEATURE_KEY } from '@markless/server/src/lib/ai/image-to-video'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const feature = getAiFeature(IMAGE_TO_VIDEO_FEATURE_KEY)
  const variants = feature?.variants
    ? Object.entries(feature.variants).map(([slug, variant]) => ({
        slug,
        credits: variant.credits,
      }))
    : []
  return NextResponse.json({
    ok: true,
    featureKey: IMAGE_TO_VIDEO_FEATURE_KEY,
    available: Boolean(feature && feature.kind === 'image_single'),
    defaultVariant: feature?.defaultVariant ?? variants[0]?.slug ?? null,
    variants,
    baseCredits: feature?.credits ?? null,
  })
}
