import { NextResponse } from 'next/server'
import { getAiFeature, listAiFeaturePricing } from '@markless/server/src/lib/ai/features'
import { RAINDANCE_FEATURE_KEY } from '@markless/server/src/lib/ai/raindance'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** 公开接口：首页在登录前就能展示单次生成的积分消耗，以及服务是否可用。 */
export async function GET() {
  const feature = getAiFeature(RAINDANCE_FEATURE_KEY)
  const available = feature?.kind === 'image_pair'
  const pricing = feature ? listAiFeaturePricing(feature) : null
  return NextResponse.json({
    ok: true,
    featureKey: RAINDANCE_FEATURE_KEY,
    available,
    credits: available ? pricing?.credits ?? null : null,
    pricingRules: available ? pricing?.pricingRules ?? null : null,
    optionValues: available ? pricing?.optionValues ?? {} : {},
  })
}
