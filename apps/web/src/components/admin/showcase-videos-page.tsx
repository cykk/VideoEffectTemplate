"use client";

import { useCallback, useEffect, useState } from "react";
import { Film, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ShowcaseVideo = {
  id: string;
  title: string | null;
  placement: "home" | "workspace";
  status: "draft" | "active" | "hidden";
  sortOrder: number;
  videoUrl: string;
  videoKey: string;
  posterUrl: string | null;
  posterKey: string | null;
};

type FormState = Omit<ShowcaseVideo, "id">;

const emptyForm: FormState = {
  title: "",
  placement: "home",
  status: "draft",
  sortOrder: 0,
  videoUrl: "",
  videoKey: "",
  posterUrl: null,
  posterKey: null,
};

const inputClassName = "w-full rounded-lg border border-studio-border bg-studio-black px-3 py-2 text-sm text-neutral-100 outline-none focus:border-indigo-400";

async function createVideoPoster(file: File): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not read video metadata"));
      video.src = objectUrl;
    });
    const time = Math.min(0.15, Math.max(0, video.duration / 2));
    if (time > 0) {
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error("Could not capture a video frame"));
        video.currentTime = time;
      });
    }
    const scale = Math.min(1, 1200 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare a poster image");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("Could not encode poster image")), "image/webp", 0.84);
    });
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "showcase"}-poster.webp`, { type: "image/webp" });
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export function ShowcaseVideosAdminPage() {
  const [items, setItems] = useState<ShowcaseVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"video" | "poster" | null>(null);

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
    setEditingId(null);
    setForm({ ...emptyForm });
    setDialogOpen(true);
  }

  function openEdit(item: ShowcaseVideo) {
    setEditingId(item.id);
    setForm({
      title: item.title ?? "",
      placement: item.placement,
      status: item.status,
      sortOrder: item.sortOrder,
      videoUrl: item.videoUrl,
      videoKey: item.videoKey,
      posterUrl: item.posterUrl,
      posterKey: item.posterKey,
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
        if (!response.ok || typeof payload?.url !== "string" || typeof payload?.key !== "string") {
          throw new Error(payload?.error || "Upload failed. Check the file type, size, and R2 configuration.");
        }
        return payload as { url: string; key: string };
      };

      const uploaded = await uploadAsset(file, kind);
      setForm(current => kind === "video"
        ? { ...current, videoUrl: uploaded.url, videoKey: uploaded.key }
        : { ...current, posterUrl: uploaded.url, posterKey: uploaded.key });
      if (kind === "video") {
        try {
          const posterFile = await createVideoPoster(file);
          const poster = await uploadAsset(posterFile, "poster");
          setForm(current => ({ ...current, posterUrl: poster.url, posterKey: poster.key }));
        } catch (cause) {
          setError(cause instanceof Error ? `Video uploaded. Add a poster image manually. ${cause.message}` : "Video uploaded. Add a poster image manually.");
        }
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
          <h1 className="text-2xl font-semibold text-neutral-50">Showcase videos</h1>
          <p className="mt-1 text-sm text-neutral-400">Manage published examples for the marketing home page and workspace.</p>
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
                    <p className="mt-1 text-xs text-neutral-400">{item.placement} · {item.status} · Order {item.sortOrder}</p>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto border-studio-border bg-studio-card text-neutral-50">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit showcase video" : "Add showcase video"}</DialogTitle>
            <DialogDescription className="text-neutral-400">Upload public demo media and choose where it appears.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={save}>
            <label className="block space-y-1.5 text-sm text-neutral-300">
              Admin title
              <input className={inputClassName} maxLength={120} value={form.title ?? ""} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5 text-sm text-neutral-300">Placement
                <select className={inputClassName} value={form.placement} onChange={event => setForm(current => ({ ...current, placement: event.target.value as FormState["placement"] }))}>
                  <option value="home">Marketing home page</option><option value="workspace">Workspace examples</option>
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
            <label className="block space-y-2 text-sm text-neutral-300">Video file (MP4, WebM, or MOV, up to 120 MB)
              <input className="block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-neutral-100" type="file" accept="video/mp4,video/webm,video/quicktime" disabled={uploading !== null} onChange={event => { const file = event.target.files?.[0]; if (file) void uploadFile(file, "video"); event.currentTarget.value = ""; }} />
              {uploading === "video" ? <span className="flex items-center gap-2 text-xs text-neutral-400"><Upload className="size-3 animate-pulse" /> Uploading video…</span> : null}
            </label>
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
