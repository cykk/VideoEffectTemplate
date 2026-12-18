import { NextRequest, NextResponse } from 'next/server'
import { listPublishedShowcaseVideos } from '@markless/server/src/lib/marketing/showcase-videos'
import { SHOWCASE_PAGE_KEYS, type ShowcasePageKey } from '@markless/server/src/lib/db/schema/showcase-videos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const placement = request.nextUrl.searchParams.get('placement')
  const pageKey = request.nextUrl.searchParams.get('pageKey')
  if (placement !== 'home' && placement !== 'workspace') {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (!pageKey || !SHOWCASE_PAGE_KEYS.includes(pageKey as ShowcasePageKey)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const items = await listPublishedShowcaseVideos(placement, pageKey as ShowcasePageKey)
  return NextResponse.json({ ok: true, items }, { headers: { 'Cache-Control': 'no-store' } })
}
