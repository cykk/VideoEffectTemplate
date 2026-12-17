CREATE TABLE "marketing_media" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "video_url" text NOT NULL,
  "video_key" text NOT NULL,
  "source_video_key" text NOT NULL,
  "poster_url" text NOT NULL,
  "poster_key" text NOT NULL,
  "duration_seconds" double precision NOT NULL,
  "width" integer NOT NULL,
  "height" integer NOT NULL,
  "file_size_bytes" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "marketing_media_created_at_idx" ON "marketing_media" USING btree ("created_at");
