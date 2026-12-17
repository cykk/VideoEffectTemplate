ALTER TABLE "showcase_videos"
  ADD COLUMN "source_video_key" text,
  ADD COLUMN "duration_seconds" double precision,
  ADD COLUMN "width" integer,
  ADD COLUMN "height" integer,
  ADD COLUMN "file_size_bytes" integer;
