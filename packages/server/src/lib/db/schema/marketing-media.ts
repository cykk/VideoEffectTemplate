import { doublePrecision, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const marketingMedia = pgTable('marketing_media', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  videoUrl: text('video_url').notNull(),
  videoKey: text('video_key').notNull(),
  sourceVideoKey: text('source_video_key').notNull(),
  posterUrl: text('poster_url').notNull(),
  posterKey: text('poster_key').notNull(),
  durationSeconds: doublePrecision('duration_seconds').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [
  index('marketing_media_created_at_idx').on(table.createdAt),
])

export type MarketingMedia = typeof marketingMedia.$inferSelect
