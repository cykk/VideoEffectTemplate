import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { users } from './users'

export const aiJobs = pgTable('ai_jobs', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  requestKey: text('request_key').notNull(),
  featureKey: text('feature_key').notNull(),
  modelVersion: text('model_version').notNull(),
  status: text('status').notNull().default('reserved'),
  predictionId: text('prediction_id'),
  credits: integer('credits').notNull(),
  creditBreakdown: jsonb('credit_breakdown').$type<{ subscription: number; bonus: number; purchased: number }>().notNull(),
  input: jsonb('input').$type<Record<string, unknown>>().notNull(),
  output: jsonb('output'),
  errorCode: text('error_code'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),

  // Creem Gen AI 合规字段
  creemDebitId: text('creem_debit_id'),       // Creem Customer Credits 扣款交易ID (txn_xxx)
  creemModerationId: text('creem_moderation_id'), // Creem Moderation 审核结果ID (mod_xxx)
  waffoModerationId: text('waffo_moderation_id'),

  // 失败诊断：脱敏后的摘要（仅后台可见，不要返回给终端用户）
  errorDetail: text('error_detail'),

  // 退款状态机：失败标记与退款解耦。null=历史数据或无需退款；pending=待退款；done=已完成；failed=重试耗尽需人工处理
  refundStatus: text('refund_status'),
  refundAttempts: integer('refund_attempts').notNull().default(0),
  refundClaimedAt: timestamp('refund_claimed_at', { withTimezone: true }),
  // Creem 反向交易已成功的时间，用于保证重试时不会重复 reverse
  creemReversedAt: timestamp('creem_reversed_at', { withTimezone: true }),
  refundError: text('refund_error'),
  refundReview: jsonb('refund_review').$type<{ adminId: string; evidence: string }>(),
}, table => [
  uniqueIndex('ai_jobs_user_request').on(table.userId, table.requestKey),
  uniqueIndex('ai_jobs_prediction').on(table.predictionId),
  index('ai_jobs_user_created').on(table.userId, table.createdAt),
  index('ai_jobs_pending').on(table.status, table.updatedAt),
  index('ai_jobs_refund').on(table.refundStatus, table.updatedAt),
])
