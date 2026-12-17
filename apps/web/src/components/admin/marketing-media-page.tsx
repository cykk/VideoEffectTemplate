"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clipboard, Film, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { Button } from "@/components/ui/button";

type MarketingMediaAsset = {
  id: string;
  name: string;
  videoUrl: string;
  videoKey: string;
  sourceVideoKey: string;
  posterUrl: string;
  posterKey: string;
  durationSeconds: number;
  width: number;
  height: number;
  fileSizeBytes: number;
  createdAt: string;
};

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MarketingMediaAdminPage() {
  const [items, setItems] = useState<MarketingMediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [assetName, setAssetName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/api/admin/marketing-media", { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload?.items)) throw new Error("Could not load marketing media.");
      setItems(payload.items as MarketingMediaAsset[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load marketing media.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function upload(file: File) {
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("name", assetName.trim());
      const response = await apiFetch("/api/admin/marketing-media", { method: "POST", body });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.item) {
        const messages: Record<string, string> = {
          invalid_video: "Choose an MP4, WebM, or MOV video up to 120 MB.",
          video_out_of_range: "Videos must be 60 seconds or shorter and no larger than 4096 × 4096 pixels.",
          processing_failed: "Video processing failed. Try exporting an H.264 MP4 and upload it again.",
          public_storage_unavailable: "Public R2 storage is not configured.",
        };
        throw new Error(messages[String(payload?.error)] || "Could not upload this video.");
      }
      setItems(current => [payload.item as MarketingMediaAsset, ...current]);
      setAssetName("");
      if (payload.sizeWarning === true) {
        toast.warning("The processed video is over 15 MB. Review its quality and consider a shorter or simpler clip.");
      } else {
        toast.success("Marketing video uploaded. Copy its video and poster URLs below.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload this video.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function copyUrl(label: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`${label} URL copied.`);
    } catch {
      setError("Could not copy the URL. Select and copy it from the field.");
    }
  }

  async function remove(item: MarketingMediaAsset) {
    const confirmed = window.confirm(
      `Delete “${item.name}”? Any page using this video or poster URL will stop displaying it.`,
    );
    if (!confirmed) return;
    const response = await apiFetch(`/api/admin/marketing-media/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Could not delete this marketing media asset.");
      return;
    }
    setItems(current => current.filter(candidate => candidate.id !== item.id));
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-50">Marketing Media</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-400">
            Upload videos for marketing page sections, then copy the processed video and cover URLs into the page configuration.
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="sr-only"
            aria-label="Upload a marketing video"
            disabled={uploading}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button type="button" disabled={uploading} onClick={() => inputRef.current?.click()}>
            <Upload className={uploading ? "size-4 animate-pulse" : "size-4"} aria-hidden="true" />
            {uploading ? "Processing video…" : "Upload video"}
          </Button>
        </div>
      </header>

      <div className="rounded-xl border border-studio-border bg-studio-card px-4 py-3 text-sm text-neutral-400">
        Upload MP4, WebM, or MOV files up to 120 MB and 60 seconds. The library stores a private original and creates a web-ready H.264 video with a WebP cover.
      </div>

      <label className="block max-w-xl space-y-1.5 text-sm font-medium text-neutral-300">
        Asset name <span className="font-normal text-neutral-500">(optional, defaults to the file name)</span>
        <input
          value={assetName}
          maxLength={120}
          onChange={event => setAssetName(event.target.value)}
          className="w-full rounded-lg border border-studio-border bg-studio-black px-3 py-2 text-sm text-neutral-100 outline-none focus:border-indigo-400"
        />
      </label>

      {error ? <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
      {loading ? <p className="text-sm text-neutral-400">Loading marketing media…</p> : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-studio-border px-6 py-14 text-center">
          <Film className="mx-auto size-8 text-neutral-500" aria-hidden="true" />
          <p className="mt-3 text-sm text-neutral-300">No marketing videos yet.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {items.map(item => (
            <article key={item.id} className="grid gap-5 rounded-xl border border-studio-border bg-studio-card p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-neutral-100">{item.name}</h2>
                    <p className="mt-1 text-xs text-neutral-400">
                      {item.width} × {item.height} · {item.durationSeconds.toFixed(1)} sec · {formatFileSize(item.fileSizeBytes)}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={() => void remove(item)} aria-label={`Delete ${item.name}`}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                <video
                  src={item.videoUrl}
                  poster={item.posterUrl}
                  controls
                  playsInline
                  preload="none"
                  className="aspect-video w-full rounded-lg bg-black object-contain"
                  aria-label={`${item.name} marketing video preview`}
                />
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Image src={item.posterUrl} alt={`${item.name} cover`} width={160} height={90} unoptimized className="aspect-video rounded-md border border-white/10 object-cover" />
                  <p className="text-sm text-neutral-300">Generated cover</p>
                </div>
                <label className="block space-y-1.5 text-xs font-medium text-neutral-400">
                  Processed video URL
                  <span className="flex gap-2">
                    <input readOnly value={item.videoUrl} className="min-w-0 flex-1 rounded-md border border-studio-border bg-studio-black px-2.5 py-2 text-xs text-neutral-200" />
                    <Button type="button" variant="outline" size="icon" onClick={() => void copyUrl("Video", item.videoUrl)} aria-label={`Copy ${item.name} video URL`}>
                      <Clipboard className="size-4" aria-hidden="true" />
                    </Button>
                  </span>
                </label>
                <label className="block space-y-1.5 text-xs font-medium text-neutral-400">
                  Cover URL
                  <span className="flex gap-2">
                    <input readOnly value={item.posterUrl} className="min-w-0 flex-1 rounded-md border border-studio-border bg-studio-black px-2.5 py-2 text-xs text-neutral-200" />
                    <Button type="button" variant="outline" size="icon" onClick={() => void copyUrl("Cover", item.posterUrl)} aria-label={`Copy ${item.name} cover URL`}>
                      <Clipboard className="size-4" aria-hidden="true" />
                    </Button>
                  </span>
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
