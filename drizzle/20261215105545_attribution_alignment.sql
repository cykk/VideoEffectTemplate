CREATE TABLE IF NOT EXISTS "user_attributions" (
	"user_id" text PRIMARY KEY NOT NULL,
	"first_source_host" text,
	"first_referrer_host" text,
	"first_landing_path" text,
	"first_utm_source" text,
	"first_utm_medium" text,
	"first_utm_campaign" text,
	"first_utm_term" text,
	"first_utm_content" text,
	"country_code" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"binding_closed" boolean DEFAULT false NOT NULL,
	"signup_method" text DEFAULT 'unknown' NOT NULL,
	"registration_country" text,
	"registration_device" text,
	"browser_language" text,
	"first_medium" text,
	"first_campaign" text,
	"first_content" text,
	"first_term" text,
	"last_source" text,
	"last_medium" text,
	"last_campaign" text,
	"last_content" text,
	"last_term" text,
	"last_custom_ref" text,
	"last_referrer_host" text,
	"last_landing_path" text,
	"first_method" text,
	"last_method" text,
	"first_confidence" text,
	"last_confidence" text,
	"first_visit_at" timestamp with time zone,
	"last_touch_at" timestamp with time zone,
	"captured_at" timestamp with time zone,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending' NOT NULL;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "binding_closed" boolean DEFAULT false NOT NULL;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "signup_method" text DEFAULT 'unknown' NOT NULL;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "registration_country" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "registration_device" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "browser_language" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_medium" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_campaign" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_content" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_term" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_source" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_medium" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_campaign" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_content" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_term" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_custom_ref" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_referrer_host" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_landing_path" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_method" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_method" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_confidence" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_confidence" text;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "first_visit_at" timestamp with time zone;
ALTER TABLE "user_attributions" ADD COLUMN IF NOT EXISTS "last_touch_at" timestamp with time zone;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_attributions_user_id_users_id_fk') THEN
    ALTER TABLE "user_attributions" ADD CONSTRAINT "user_attributions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_attributions_country" ON "user_attributions" USING btree ("country_code");
--> statement-breakpoint
UPDATE "user_attributions"
SET "status" = 'attributed', "binding_closed" = true
WHERE "status" = 'pending'
  AND ("first_utm_source" IS NOT NULL OR "first_source_host" IS NOT NULL OR "first_referrer_host" IS NOT NULL);
