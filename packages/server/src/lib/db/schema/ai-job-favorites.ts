import { index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { users } from './users'
import { aiJobs } from './ai-jobs'

export const aiJobFavorites = pgTable('ai_job_favorites', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  jobId: text('job_id').notNull().references(() => aiJobs.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [
  uniqueIndex('ai_job_favorites_user_job').on(table.userId, table.jobId),
  index('ai_job_favorites_user_created').on(table.userId, table.createdAt),
])

export type AiJobFavorite = typeof aiJobFavorites.$inferSelect
