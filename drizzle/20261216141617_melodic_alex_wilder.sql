CREATE TABLE "ai_job_favorites" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"job_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ai_job_favorites" ADD CONSTRAINT "ai_job_favorites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_job_favorites" ADD CONSTRAINT "ai_job_favorites_job_id_ai_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."ai_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_job_favorites_user_job" ON "ai_job_favorites" USING btree ("user_id","job_id");--> statement-breakpoint
CREATE INDEX "ai_job_favorites_user_created" ON "ai_job_favorites" USING btree ("user_id","created_at");