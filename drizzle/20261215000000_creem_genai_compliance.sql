-- Creem Gen AI 合规: 添加 Creem 客户、钱包和 AI 任务审核字段
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "creem_customer_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "creem_credit_account_id" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN IF NOT EXISTS "creem_debit_id" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN IF NOT EXISTS "creem_moderation_id" text;
