ALTER TABLE "ai_jobs" ADD COLUMN "error_detail" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "refund_status" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "refund_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "refund_claimed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "creem_reversed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "refund_error" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "refund_review" jsonb;--> statement-breakpoint
CREATE INDEX "ai_jobs_refund" ON "ai_jobs" USING btree ("refund_status","updated_at");