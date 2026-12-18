import { doublePrecision, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const SHOWCASE_PLACEMENTS = ['home', 'workspace'] as const
export type ShowcasePlacement = typeof SHOWCASE_PLACEMENTS[number]
export type ShowcaseStatus = 'draft' | 'active' | 'hidden'
export const SHOWCASE_PANEL = 'examples' as const
export const SHOWCASE_PAGE_KEYS = ['home', 'video-extend', 'music-video'] as const
export type ShowcasePageKey = typeof SHOWCASE_PAGE_KEYS[number]

export const showcaseVideos = pgTable('showcase_videos', {
  id: text('id').primaryKey().notNull(),
  title: text('title'),
  placement: text('placement').$type<ShowcasePlacement>().notNull().default('home'),
  pageKey: text('page_key').$type<ShowcasePageKey>().notNull().default('home'),
  panelKey: text('panel_key').notNull().default(SHOWCASE_PANEL),
  status: text('status').$type<ShowcaseStatus>().notNull().default('draft'),
  sortOrder: integer('sort_order').notNull().default(0),
  videoUrl: text('video_url').notNull(),
  videoKey: text('video_key').notNull(),
  sourceVideoKey: text('source_video_key'),
  posterUrl: text('poster_url'),
  posterKey: text('poster_key'),
  durationSeconds: doublePrecision('duration_seconds'),
  width: integer('width'),
  height: integer('height'),
  fileSizeBytes: integer('file_size_bytes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [
  index('showcase_videos_placement_page_status_order_idx').on(table.placement, table.pageKey, table.status, table.sortOrder),
])

export type ShowcaseVideo = typeof showcaseVideos.$inferSelect
