import { nanoid } from "nanoid"
import { index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core"
import { creditTransactions } from "./credits"
import { users } from "./users"

export const creemCreditSyncJobs = pgTable("creem_credit_sync_jobs", {
  id: text("id").primaryKey().notNull().$defaultFn(() => nanoid()),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  creditTransactionId: text("credit_transaction_id").notNull().references(() => creditTransactions.id, { onDelete: "cascade" }),
  operation: text("operation").notNull(),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).defaultNow().notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  creemTransactionId: text("creem_transaction_id"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  transactionUnique: uniqueIndex("creem_credit_sync_jobs_transaction_unique").on(table.creditTransactionId),
  pendingIndex: index("creem_credit_sync_jobs_pending_idx").on(table.status, table.nextAttemptAt),
}))

export type CreemCreditSyncJob = typeof creemCreditSyncJobs.$inferSelect
