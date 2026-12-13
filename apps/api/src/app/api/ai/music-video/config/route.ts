import { NextResponse } from 'next/server'
import { getAiFeature, listAiFeaturePricing } from '@markless/server/src/lib/ai/features'
import { MUSIC_VIDEO_FEATURE_KEY } from '@markless/server/src/lib/ai/music-video'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const feature = getAiFeature(MUSIC_VIDEO_FEATURE_KEY)
  const available = Boolean(feature?.kind === 'audio_single' && feature.optionFields?.aspectRatio)
  const pricing = feature ? listAiFeaturePricing(feature) : null
  return NextResponse.json({
    ok: true,
    featureKey: MUSIC_VIDEO_FEATURE_KEY,
    available,
    credits: available ? pricing?.credits ?? null : null,
    pricingRules: available ? pricing?.pricingRules ?? null : null,
    optionValues: available ? pricing?.optionValues ?? {} : {},
  })
}
