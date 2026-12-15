ALTER TABLE "users" ADD COLUMN "creem_customer_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "creem_credit_account_id" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "creem_debit_id" text;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "creem_moderation_id" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "binding_closed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "signup_method" text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "registration_country" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "registration_device" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "browser_language" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_medium" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_campaign" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_content" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_term" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_source" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_medium" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_campaign" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_content" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_term" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_custom_ref" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_referrer_host" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_landing_path" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_method" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_method" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_confidence" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_confidence" text;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "first_visit_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN "last_touch_at" timestamp with time zone;