import { and, asc, eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { showcaseVideos, type ShowcasePlacement } from '@markless/server/src/lib/db/schema/showcase-videos'

export async function listPublishedShowcaseVideos(placement: ShowcasePlacement) {
  try {
    return await db.select({
      id: showcaseVideos.id,
      videoUrl: showcaseVideos.videoUrl,
      posterUrl: showcaseVideos.posterUrl,
      sortOrder: showcaseVideos.sortOrder,
    }).from(showcaseVideos).where(and(
      eq(showcaseVideos.placement, placement),
      eq(showcaseVideos.status, 'active'),
    )).orderBy(asc(showcaseVideos.sortOrder), asc(showcaseVideos.createdAt)).limit(6)
  } catch (error) {
    console.error('[Showcase videos] Failed to load published items', { placement, error })
    return []
  }
}
