ALTER TABLE "showcase_videos"
  ADD COLUMN "page_key" text DEFAULT 'home' NOT NULL,
  ADD COLUMN "panel_key" text DEFAULT 'examples' NOT NULL;
--> statement-breakpoint
CREATE INDEX "showcase_videos_placement_page_status_order_idx" ON "showcase_videos" USING btree ("placement", "page_key", "status", "sort_order");
