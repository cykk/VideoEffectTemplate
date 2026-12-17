CREATE TABLE "showcase_videos" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text,
	"placement" text DEFAULT 'home' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"video_url" text NOT NULL,
	"video_key" text NOT NULL,
	"poster_url" text,
	"poster_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "showcase_videos_placement_status_order_idx" ON "showcase_videos" USING btree ("placement","status","sort_order");