CREATE TABLE "creem_credit_sync_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"credit_transaction_id" text NOT NULL,
	"operation" text NOT NULL,
	"amount" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_until" timestamp with time zone,
	"creem_transaction_id" text,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "creem_credit_sync_jobs" ADD CONSTRAINT "creem_credit_sync_jobs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creem_credit_sync_jobs" ADD CONSTRAINT "creem_credit_sync_jobs_credit_transaction_id_credit_transactions_id_fk" FOREIGN KEY ("credit_transaction_id") REFERENCES "public"."credit_transactions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "creem_credit_sync_jobs_transaction_unique" ON "creem_credit_sync_jobs" USING btree ("credit_transaction_id");--> statement-breakpoint
CREATE INDEX "creem_credit_sync_jobs_pending_idx" ON "creem_credit_sync_jobs" USING btree ("status","next_attempt_at");