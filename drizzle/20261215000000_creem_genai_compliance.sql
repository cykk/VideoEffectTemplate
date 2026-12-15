-- Creem Gen AI 合规: 添加 Creem 客户和钱包字段
ALTER TABLE "users" ADD COLUMN "creem_customer_id" text;
ALTER TABLE "users" ADD COLUMN "creem_credit_account_id" text;
--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "creem_debit_id" text;
ALTER TABLE "ai_jobs" ADD COLUMN "creem_moderation_id" text;
