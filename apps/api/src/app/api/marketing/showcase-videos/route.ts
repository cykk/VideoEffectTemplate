import { NextRequest, NextResponse } from 'next/server'
import { listPublishedShowcaseVideos } from '@markless/server/src/lib/marketing/showcase-videos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const placement = request.nextUrl.searchParams.get('placement')
  if (placement !== 'home' && placement !== 'workspace') {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const items = await listPublishedShowcaseVideos(placement)
  return NextResponse.json({ ok: true, items }, { headers: { 'Cache-Control': 'no-store' } })
}
