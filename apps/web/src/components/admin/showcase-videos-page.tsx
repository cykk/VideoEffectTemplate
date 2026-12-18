"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ShowcaseVideo = {
  id: string;
  title: string | null;
  placement: "home" | "workspace";
  pageKey: "home" | "video-extend" | "music-video";
  panelKey: "examples";
  status: "draft" | "active" | "hidden";
  sortOrder: number;
  videoUrl: string;
  videoKey: string;
  sourceVideoKey: string | null;
  posterUrl: string | null;
  posterKey: string | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  fileSizeBytes: number | null;
};

type FormState = Omit<ShowcaseVideo, "id">;

const emptyForm: FormState = {
  title: "",
  placement: "workspace",
  pageKey: "home",
  panelKey: "examples",
  status: "draft",
  sortOrder: 0,
  videoUrl: "",
  videoKey: "",
  sourceVideoKey: null,
  posterUrl: null,
  posterKey: null,
  durationSeconds: null,
  width: null,
  height: null,
  fileSizeBytes: null,
};

const inputClassName = "w-full rounded-lg border border-studio-border bg-studio-black px-3 py-2 text-sm text-neutral-100 outline-none focus:border-indigo-400";

export function ShowcaseVideosAdminPage() {
  const [items, setItems] = useState<ShowcaseVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"video" | "poster" | null>(null);
  const pendingUploadKeys = useRef(new Set<string>());

  const deletePendingUploads = useCallback((keys: string[]) => {
    if (!keys.length) return;
    void apiFetch("/api/admin/showcase-videos/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys }),
    }).catch(() => undefined);
  }, []);

  function changeDialogOpen(open: boolean) {
    if (!open) {
      if (uploading !== null || saving) return;
      const keys = [...pendingUploadKeys.current];
      pendingUploadKeys.current.clear();
      deletePendingUploads(keys);
    }
    setDialogOpen(open);
  }

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/admin/showcase-videos", { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload?.items)) throw new Error("Could not load showcase videos");
      setItems(payload.items as ShowcaseVideo[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load showcase videos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function openCreate() {
    pendingUploadKeys.current.clear();
    setEditingId(null);
    setForm({ ...emptyForm });
    setDialogOpen(true);
  }

  function openEdit(item: ShowcaseVideo) {
    pendingUploadKeys.current.clear();
    setEditingId(item.id);
    setForm({
      title: item.title ?? "",
      placement: item.placement,
      pageKey: item.pageKey,
      panelKey: item.panelKey,
      status: item.status,
      sortOrder: item.sortOrder,
      videoUrl: item.videoUrl,
      videoKey: item.videoKey,
      sourceVideoKey: item.sourceVideoKey,
      posterUrl: item.posterUrl,
      posterKey: item.posterKey,
      durationSeconds: item.durationSeconds,
      width: item.width,
      height: item.height,
      fileSizeBytes: item.fileSizeBytes,
    });
    setDialogOpen(true);
  }

  async function uploadFile(file: File, kind: "video" | "poster") {
    setUploading(kind);
    setError("");
    try {
      const uploadAsset = async (asset: File, assetKind: "video" | "poster") => {
        const body = new FormData();
        body.set("file", asset);
        body.set("kind", assetKind);
        const response = await apiFetch("/api/admin/showcase-videos/upload", { method: "POST", body });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          const errors: Record<string, string> = {
            invalid_video: "Choose a valid video file up to 120 MB.",
            video_out_of_range: "Videos must be 60 seconds or shorter and no larger than 4096 × 4096 pixels.",
            processing_failed: "Video processing failed. Try exporting an H.264 MP4 and upload it again.",
            public_storage_unavailable: "Public R2 storage is not configured.",
          };
          throw new Error(errors[String(payload?.error)] || "Upload failed. Check the file type, size, and R2 configuration.");
        }
        return payload as Record<string, unknown>;
      };

      const uploaded = await uploadAsset(file, kind);
      if (kind === "video") {
        if (typeof uploaded.videoUrl !== "string" || typeof uploaded.videoKey !== "string"
          || typeof uploaded.sourceVideoKey !== "string" || typeof uploaded.posterUrl !== "string"
          || typeof uploaded.posterKey !== "string") throw new Error("Processed video response was incomplete.");
        const previousKeys = [...pendingUploadKeys.current];
        pendingUploadKeys.current = new Set([
          uploaded.videoKey as string,
          uploaded.sourceVideoKey as string,
          uploaded.posterKey as string,
        ]);
        deletePendingUploads(previousKeys);
        setForm(current => ({
          ...current,
          videoUrl: uploaded.videoUrl as string,
          videoKey: uploaded.videoKey as string,
          sourceVideoKey: uploaded.sourceVideoKey as string,
          posterUrl: uploaded.posterUrl as string,
          posterKey: uploaded.posterKey as string,
          durationSeconds: typeof uploaded.durationSeconds === "number" ? uploaded.durationSeconds : null,
          width: typeof uploaded.width === "number" ? uploaded.width : null,
          height: typeof uploaded.height === "number" ? uploaded.height : null,
          fileSizeBytes: typeof uploaded.fileSizeBytes === "number" ? uploaded.fileSizeBytes : null,
        }));
        if (uploaded.sizeWarning === true) setError("Processed video is over 15 MB. Preview the quality and consider a shorter or simpler clip.");
      } else {
        if (typeof uploaded.url !== "string" || typeof uploaded.key !== "string") throw new Error("Poster upload response was incomplete.");
        const previousPosterKey = form.posterKey;
        if (previousPosterKey && pendingUploadKeys.current.delete(previousPosterKey)) {
          deletePendingUploads([previousPosterKey]);
        }
        pendingUploadKeys.current.add(uploaded.key as string);
        setForm(current => ({ ...current, posterUrl: uploaded.url as string, posterKey: uploaded.key as string }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.videoUrl || !form.videoKey) {
      setError("Upload a video before saving.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(editingId
        ? `/api/admin/showcase-videos/${encodeURIComponent(editingId)}`
        : "/api/admin/showcase-videos", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error("Could not save this showcase video");
      pendingUploadKeys.current.clear();
      setDialogOpen(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this showcase video");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: ShowcaseVideo) {
    if (!window.confirm(`Delete “${item.title || "Untitled video"}”?`)) return;
    const response = await apiFetch(`/api/admin/showcase-videos/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Could not delete this showcase video");
      return;
    }
    setItems(current => current.filter(candidate => candidate.id !== item.id));
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-50">Workspace Examples</h1>
          <p className="mt-1 text-sm text-neutral-400">Manage the published videos shown in the workspace Examples tab.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw className="size-4" aria-hidden="true" /> Refresh
          </Button>
          <Button type="button" onClick={openCreate}><Plus className="size-4" aria-hidden="true" /> Add video</Button>
        </div>
      </header>

      {error ? <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
      {loading ? <p className="text-sm text-neutral-400">Loading showcase videos…</p> : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-studio-border px-6 py-14 text-center">
          <Film className="mx-auto size-8 text-neutral-500" aria-hidden="true" />
          <p className="mt-3 text-sm text-neutral-300">No showcase videos yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => (
            <article key={item.id} className="overflow-hidden rounded-xl border border-studio-border bg-studio-card">
              <video src={item.videoUrl} poster={item.posterUrl ?? undefined} muted playsInline controls preload="metadata" className="aspect-video w-full bg-black object-contain" />
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-neutral-100">{item.title || "Untitled video"}</h2>
                    <p className="mt-1 text-xs text-neutral-400">{item.pageKey} · {item.status} · Order {item.sortOrder}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(item)} aria-label="Edit showcase video"><Pencil className="size-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" onClick={() => void remove(item)} aria-label="Delete showcase video"><Trash2 className="size-4" /></Button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={changeDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto border-studio-border bg-studio-card text-neutral-50">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit workspace example" : "Add workspace example"}</DialogTitle>
            <DialogDescription className="text-neutral-400">Upload a processed video and choose whether it appears in the workspace Examples tab.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={save}>
            <label className="block space-y-1.5 text-sm text-neutral-300">
              Admin title
              <input className={inputClassName} maxLength={120} value={form.title ?? ""} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5 text-sm text-neutral-300">Page
                <select className={inputClassName} value={form.pageKey} onChange={event => setForm(current => ({ ...current, pageKey: event.target.value as FormState["pageKey"] }))}>
                  <option value="home">Home</option>
                  <option value="video-extend">Video Extend</option>
                  <option value="music-video">Music Video</option>
                </select>
              </label>
              <label className="block space-y-1.5 text-sm text-neutral-300">Status
                <select className={inputClassName} value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as FormState["status"] }))}>
                  <option value="draft">Draft</option><option value="active">Active</option><option value="hidden">Hidden</option>
                </select>
              </label>
              <label className="block space-y-1.5 text-sm text-neutral-300">Sort order
                <input className={inputClassName} type="number" min={0} step={1} value={form.sortOrder} onChange={event => setForm(current => ({ ...current, sortOrder: Number(event.target.value) || 0 }))} />
              </label>
            </div>
            <label className="block space-y-2 text-sm text-neutral-300">Video file (MP4, WebM, or MOV, up to 120 MB and 60 seconds)
              <span className="block text-xs text-neutral-500">The web copy is encoded as H.264 MP4 at up to 720p. The original is kept as a private master. Keep the web copy under 15 MB when practical.</span>
              <input className="block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-neutral-100" type="file" accept="video/mp4,video/webm,video/quicktime" disabled={uploading !== null} onChange={event => { const file = event.target.files?.[0]; if (file) void uploadFile(file, "video"); event.currentTarget.value = ""; }} />
              {uploading === "video" ? <span className="flex items-center gap-2 text-xs text-neutral-400"><Upload className="size-3 animate-pulse" /> Processing video and generating cover…</span> : null}
            </label>
            {form.durationSeconds !== null && form.width !== null && form.height !== null && form.fileSizeBytes !== null ? (
              <p className="text-xs text-neutral-400">
                Web playback: {form.width} × {form.height} · {form.durationSeconds.toFixed(1)} sec · {(form.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB
              </p>
            ) : null}
            {editingId && form.sourceVideoKey ? (
              <a
                href={`/api/admin/showcase-videos/${encodeURIComponent(editingId)}`}
                className="inline-flex text-sm font-medium text-indigo-300 underline-offset-4 hover:underline"
              >
                Download original master
              </a>
            ) : null}
            {form.videoUrl ? <video src={form.videoUrl} poster={form.posterUrl ?? undefined} muted controls playsInline preload="metadata" className="max-h-64 w-full rounded-lg bg-black object-contain" /> : null}
            <label className="block space-y-2 text-sm text-neutral-300">Poster image (optional, up to 8 MB)
              <input className="block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-neutral-100" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading !== null} onChange={event => { const file = event.target.files?.[0]; if (file) void uploadFile(file, "poster"); event.currentTarget.value = ""; }} />
              {uploading === "poster" ? <span className="flex items-center gap-2 text-xs text-neutral-400"><Upload className="size-3 animate-pulse" /> Uploading poster…</span> : null}
            </label>
            {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || uploading !== null || !form.videoKey}>{saving ? "Saving…" : "Save video"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
