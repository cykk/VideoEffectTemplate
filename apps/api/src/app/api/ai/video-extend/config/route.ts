import { NextResponse } from 'next/server'
import { listVideoExtensionModels } from '@markless/server/src/lib/ai/features'
import { VIDEO_EXTENSION_FEATURE_KEY } from '@markless/server/src/lib/ai/video-extension'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const models = listVideoExtensionModels()
  return NextResponse.json({
    ok: true,
    featureKey: VIDEO_EXTENSION_FEATURE_KEY,
    available: models.length > 0,
    models,
  }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } })
}
