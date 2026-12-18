"use client";

import Image from "next/image";
import type { FormEvent, ReactNode } from "react";
import { useMemo, useRef, useState } from "react";
import {
  Clipboard,
  Copy,
  Eye,
  Film,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { cn } from "@markless/shared/src/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useAdminResource } from "@/components/admin/use-admin-resource";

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

type AdminMarketingMediaData = {
  items: MarketingMediaAsset[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

const PAGE_SIZES = [10, 20, 30, 50] as const;
const SOFT_SIZE_BYTES = 15 * 1024 * 1024;

const adminInputClassName =
  "w-full rounded-lg border border-studio-border bg-studio-black px-3 py-2 text-sm text-neutral-100 outline-none focus:border-indigo-400";

const filterFieldFocusClassName =
  "focus:border-indigo-400 focus:ring-0 focus-visible:border-indigo-400 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none";

const pageSizeSelectClassName = cn(
  "h-8 w-16 shrink-0 rounded-md border border-input bg-studio-card px-2 text-center text-sm tabular-nums shadow-xs transition-[color,box-shadow] outline-none",
  filterFieldFocusClassName,
);

const uploadErrorMessages: Record<string, string> = {
  invalid_video: "Choose an MP4, WebM, or MOV video up to 120 MB.",
  video_out_of_range: "Videos must be 60 seconds or shorter and no larger than 4096 × 4096 pixels.",
  processing_failed: "Video processing failed. Try exporting an H.264 MP4 and upload it again.",
  public_storage_unavailable: "Public R2 storage is not configured.",
};

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSpec(item: MarketingMediaAsset) {
  return `${item.width} × ${item.height} · ${item.durationSeconds.toFixed(1)} sec · ${formatFileSize(item.fileSizeBytes)}`;
}

function formatAbsoluteTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatRelativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return formatAbsoluteTime(iso);
}

function isLargeAsset(item: MarketingMediaAsset) {
  return item.fileSizeBytes > SOFT_SIZE_BYTES;
}

function truncateMiddle(text: string, maxLength = 56) {
  if (text.length <= maxLength) return text;
  const head = Math.ceil((maxLength - 1) / 2);
  const tail = Math.floor((maxLength - 1) / 2);
  return `${text.slice(0, head)}…${text.slice(-tail)}`;
}

export function MarketingMediaAdminPage() {
  const [nameDraft, setNameDraft] = useState("");
  const [name, setName] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<MarketingMediaAsset | null>(null);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<MarketingMediaAsset | null>(null);
  const [editName, setEditName] = useState("");
  const [savingEditName, setSavingEditName] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MarketingMediaAsset | null>(null);
  const [deleting, setDeleting] = useState(false);

  const listQuery = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (name) params.set("name", name);
    return `/api/admin/marketing-media?${params.toString()}`;
  }, [name, page, pageSize]);

  const { data, loading, error, reload } = useAdminResource<AdminMarketingMediaData>(listQuery);
  const items = data?.items ?? [];
  const pagination = data?.pagination ?? {
    page,
    pageSize,
    total: 0,
    totalPages: 1,
  };

  function openDetail(item: MarketingMediaAsset) {
    setDetailItem(item);
    setDetailDialogOpen(true);
  }

  function changeDetailDialogOpen(open: boolean) {
    setDetailDialogOpen(open);
    if (!open) {
      window.setTimeout(() => setDetailItem(null), 200);
    }
  }

  function openUploadDialog() {
    setUploadError("");
    setUploadName("");
    setSelectedFile(null);
    if (uploadInputRef.current) uploadInputRef.current.value = "";
    setUploadDialogOpen(true);
  }

  function changeUploadDialogOpen(open: boolean) {
    if (!open && uploading) return;
    if (!open) {
      setUploadError("");
      setUploadName("");
      setSelectedFile(null);
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
    setUploadDialogOpen(open);
  }

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setName(nameDraft.trim());
    setPage(1);
  };

  async function confirmUpload() {
    if (!selectedFile) return;
    setUploading(true);
    setUploadError("");
    try {
      const body = new FormData();
      body.set("file", selectedFile);
      body.set("name", uploadName.trim());
      const response = await apiFetch("/api/admin/marketing-media", { method: "POST", body });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.item) {
        throw new Error(uploadErrorMessages[String(payload?.error)] || "Could not upload this video.");
      }
      const item = payload.item as MarketingMediaAsset;
      changeUploadDialogOpen(false);
      setName("");
      setNameDraft("");
      setPage(1);
      await reload();
      openDetail(item);
      if (payload.sizeWarning === true) {
        toast.warning("The processed video is over 15 MB. Review its quality and consider a shorter or simpler clip.");
      } else {
        toast.success("Marketing video uploaded.");
      }
    } catch (cause) {
      setUploadError(cause instanceof Error ? cause.message : "Could not upload this video.");
    } finally {
      setUploading(false);
    }
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch {
      toast.error("Could not copy to the clipboard.");
    }
  }

  async function copyAssetJson(item: MarketingMediaAsset) {
    const payload = JSON.stringify({ videoUrl: item.videoUrl, posterUrl: item.posterUrl }, null, 2);
    await copyText("Video and cover JSON", payload);
  }

  async function patchAssetName(asset: MarketingMediaAsset, trimmed: string) {
    const response = await apiFetch(`/api/admin/marketing-media/${encodeURIComponent(asset.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.item) throw new Error("Could not rename this asset.");
    return payload.item as MarketingMediaAsset;
  }

  function openEditDialog(item: MarketingMediaAsset) {
    setEditItem(item);
    setEditName(item.name);
    setSavingEditName(false);
    setEditDialogOpen(true);
  }

  function changeEditDialogOpen(open: boolean) {
    if (!open && savingEditName) return;
    setEditDialogOpen(open);
    if (!open) {
      window.setTimeout(() => {
        setEditItem(null);
        setEditName("");
      }, 200);
    }
  }

  async function saveEditName() {
    if (!editItem) return;
    const trimmed = editName.trim();
    if (trimmed.length < 1 || trimmed.length > 120) {
      toast.error("Name must be 1–120 characters.");
      return;
    }
    if (trimmed === editItem.name) {
      changeEditDialogOpen(false);
      return;
    }
    setSavingEditName(true);
    try {
      const updated = await patchAssetName(editItem, trimmed);
      if (detailItem?.id === updated.id) setDetailItem(updated);
      await reload();
      changeEditDialogOpen(false);
      toast.success("Asset name updated.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not rename this asset.");
    } finally {
      setSavingEditName(false);
    }
  }

  function openDeleteDialog(item: MarketingMediaAsset) {
    setPendingDelete(item);
    setDeleting(false);
    setDeleteDialogOpen(true);
  }

  function changeDeleteDialogOpen(open: boolean) {
    if (!open && deleting) return;
    setDeleteDialogOpen(open);
    if (!open) {
      window.setTimeout(() => {
        setPendingDelete(null);
        setDeleting(false);
      }, 200);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    const item = pendingDelete;
    setDeleting(true);
    try {
      const response = await apiFetch(`/api/admin/marketing-media/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      if (!response.ok) {
        toast.error("Could not delete this marketing media asset.");
        return;
      }
      changeDeleteDialogOpen(false);
      if (detailItem?.id === item.id) changeDetailDialogOpen(false);
      if (items.length <= 1 && page > 1) setPage(current => current - 1);
      else await reload();
      toast.success("Marketing media deleted.");
    } finally {
      setDeleting(false);
    }
  }

  function renderCopyMenu(item: MarketingMediaAsset, triggerLabel: string) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label={triggerLabel}>
            <Copy className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="border-studio-border bg-studio-card text-neutral-100">
          <DropdownMenuItem onClick={() => void copyText("Video URL", item.videoUrl)}>Copy video URL</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void copyText("Cover URL", item.posterUrl)}>Copy cover URL</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void copyAssetJson(item)}>Copy video + cover JSON</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  function renderActions(item: MarketingMediaAsset) {
    return (
      <div className="flex shrink-0 items-center justify-end gap-1">
        <Button type="button" variant="ghost" size="icon" onClick={() => openDetail(item)} aria-label={`View ${item.name}`}>
          <Eye className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={() => openEditDialog(item)} aria-label={`Edit ${item.name}`}>
          <Pencil className="size-4" aria-hidden="true" />
        </Button>
        {renderCopyMenu(item, `Copy URLs for ${item.name}`)}
        <Button type="button" variant="ghost" size="icon" onClick={() => openDeleteDialog(item)} aria-label={`Delete ${item.name}`}>
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const emptyLibrary = !loading && !error && pagination.total === 0 && !name;
  const noSearchResults = !loading && !error && pagination.total === 0 && Boolean(name);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold text-neutral-50">Marketing Media</h1>
        <Button type="button" disabled={uploading} onClick={openUploadDialog}>
          <Upload className="size-4" aria-hidden="true" />
          Upload video
        </Button>
      </header>

      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
            aria-hidden="true"
          />
          <Input
            value={nameDraft}
            onChange={event => setNameDraft(event.target.value)}
            placeholder="Filter by name"
            maxLength={120}
            className={cn("pl-9 shadow-none", filterFieldFocusClassName)}
            aria-label="Filter by name"
          />
        </div>
        <Button type="submit" disabled={loading}>
          Search
        </Button>
      </form>

      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-studio-border bg-studio-card">
          <div className="flex items-center gap-3 text-sm text-neutral-300">
            <Loader2 className="size-4 animate-spin text-indigo-400" aria-hidden="true" />
            Loading marketing media…
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
          <p className="text-sm text-red-300">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      ) : emptyLibrary ? (
        <div className="rounded-xl border border-dashed border-studio-border px-6 py-14 text-center">
          <Film className="mx-auto size-8 text-neutral-500" aria-hidden="true" />
          <p className="mt-3 text-sm text-neutral-300">No marketing videos yet.</p>
          <Button type="button" className="mt-4" onClick={openUploadDialog}>
            Upload first video
          </Button>
        </div>
      ) : noSearchResults ? (
        <p className="text-sm text-neutral-400">No assets match this name filter.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-studio-border bg-studio-card">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="border-b border-studio-border bg-studio-black/60 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Preview</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Spec</th>
                  <th className="px-4 py-3 font-medium">Uploaded</th>
                  <th className="px-4 py-3 font-medium">Flags</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-studio-border">
                {items.map(item => (
                  <tr key={item.id} className="hover:bg-studio-card/80">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="block overflow-hidden rounded-md border border-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400"
                        onClick={() => openDetail(item)}
                        aria-label={`Preview ${item.name}`}
                      >
                        <Image
                          src={item.posterUrl}
                          alt=""
                          width={96}
                          height={54}
                          unoptimized
                          className="aspect-video w-24 object-cover"
                        />
                      </button>
                    </td>
                    <td className="max-w-[220px] px-4 py-3">
                      <p className="truncate font-medium text-neutral-100">{item.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-neutral-500">{item.id.slice(0, 8)}…</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-neutral-300">{formatSpec(item)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-neutral-400" title={formatAbsoluteTime(item.createdAt)}>
                      {formatRelativeTime(item.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {isLargeAsset(item) ? (
                        <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-200">
                          &gt;15 MB
                        </span>
                      ) : (
                        <span className="text-neutral-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{renderActions(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <MobileList
            items={items}
            onOpenDetail={openDetail}
            renderActions={renderActions}
            formatSpec={formatSpec}
            formatRelativeTime={formatRelativeTime}
            formatAbsoluteTime={formatAbsoluteTime}
            isLargeAsset={isLargeAsset}
          />

          <div className="flex flex-col gap-3 border-t border-studio-border px-4 py-3 text-sm text-neutral-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="tabular-nums text-neutral-400">
                {pagination.total.toLocaleString()}{" "}
                {pagination.total === 1 ? "asset" : "assets"}
              </p>
              <label className="flex items-center gap-2 text-neutral-400">
                <span className="whitespace-nowrap">Rows per page</span>
                <select
                  value={pageSize}
                  onChange={event => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  className={pageSizeSelectClassName}
                  aria-label="Rows per page"
                >
                  {PAGE_SIZES.map(size => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage(value => value - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => setPage(value => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={changeDeleteDialogOpen}>
        {deleteDialogOpen && pendingDelete ? (
          <AlertDialogContent className="max-w-md border-studio-border bg-studio-card text-neutral-50">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{pendingDelete.name}”?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-4 text-sm text-neutral-400">
                  <p>
                    This removes the asset from the library and deletes the public video and poster files. Any page or
                    config still pointing at these URLs will show broken media until you update them.
                  </p>
                  <div className="flex gap-3 rounded-lg border border-studio-border bg-studio-black/50 p-3">
                    <Image
                      src={pendingDelete.posterUrl}
                      alt=""
                      width={96}
                      height={54}
                      unoptimized
                      className="aspect-video w-24 shrink-0 rounded-md border border-white/10 object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5 text-left">
                      <p className="truncate text-sm font-medium text-neutral-100">{pendingDelete.name}</p>
                      <p className="text-xs text-neutral-400">{formatSpec(pendingDelete)}</p>
                      <p className="font-mono text-xs text-neutral-500" title={pendingDelete.videoUrl}>
                        {truncateMiddle(pendingDelete.videoUrl)}
                      </p>
                    </div>
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <Button
                type="button"
                disabled={deleting}
                className="bg-red-600 text-white hover:bg-red-500"
                onClick={() => void confirmDelete()}
              >
                {deleting ? "Deleting…" : "Delete"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>

      <Dialog open={editDialogOpen} onOpenChange={changeEditDialogOpen}>
        {editDialogOpen && editItem ? (
          <DialogContent className="max-w-md border-studio-border bg-studio-card text-neutral-50">
            <DialogHeader>
              <DialogTitle>Edit asset name</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <label className="block space-y-1.5 text-sm font-medium text-neutral-300">
                Name
                <input
                  value={editName}
                  maxLength={120}
                  disabled={savingEditName}
                  onChange={event => setEditName(event.target.value)}
                  className={adminInputClassName}
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" disabled={savingEditName} onClick={() => changeEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" disabled={savingEditName} onClick={() => void saveEditName()}>
                  {savingEditName ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={uploadDialogOpen} onOpenChange={changeUploadDialogOpen}>
        {uploadDialogOpen ? (
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto border-studio-border bg-studio-card text-neutral-50">
          <DialogHeader>
            <DialogTitle>Upload marketing video</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <label className="block space-y-1.5 text-sm font-medium text-neutral-300">
              Name <span className="font-normal text-neutral-500">(optional)</span>
              <input
                value={uploadName}
                maxLength={120}
                disabled={uploading}
                onChange={event => setUploadName(event.target.value)}
                className={adminInputClassName}
              />
            </label>
            <label className="block space-y-2 text-sm text-neutral-300">
              Video file
              <input
                ref={uploadInputRef}
                className="block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-neutral-100"
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                disabled={uploading}
                onChange={event => {
                  setSelectedFile(event.currentTarget.files?.[0] ?? null);
                  setUploadError("");
                }}
              />
              {selectedFile ? (
                <span className="block text-xs text-neutral-400">{selectedFile.name}</span>
              ) : null}
            </label>
            {uploadError ? (
              <p role="alert" className="text-sm text-red-300">
                {uploadError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={uploading} onClick={() => changeUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={uploading || !selectedFile} onClick={() => void confirmUpload()}>
                {uploading ? "Uploading and processing…" : "Confirm upload"}
              </Button>
            </div>
          </div>
        </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={detailDialogOpen} onOpenChange={changeDetailDialogOpen}>
        {detailDialogOpen && detailItem ? (
          <DialogContent className="max-h-[90dvh] max-w-4xl gap-5 overflow-y-auto border-studio-border bg-studio-card text-neutral-50 sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle id="marketing-media-detail-title" className="truncate pr-8 text-neutral-50">
                {detailItem.name}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              <video
                src={detailItem.videoUrl}
                poster={detailItem.posterUrl}
                controls
                playsInline
                preload="metadata"
                className="aspect-video w-full rounded-lg bg-black object-contain"
                aria-label={`${detailItem.name} preview`}
              />
              <div className="flex min-w-0 flex-col gap-4">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-neutral-500">Dimensions</dt>
                    <dd className="text-neutral-200">{detailItem.width} × {detailItem.height}</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Duration</dt>
                    <dd className="text-neutral-200">{detailItem.durationSeconds.toFixed(1)} sec</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">File size</dt>
                    <dd className="text-neutral-200">{formatFileSize(detailItem.fileSizeBytes)}</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Uploaded</dt>
                    <dd className="text-neutral-200">{formatAbsoluteTime(detailItem.createdAt)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-neutral-500">Asset ID</dt>
                    <dd className="font-mono text-xs break-all text-neutral-300">{detailItem.id}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-neutral-500">Source key</dt>
                    <dd className="font-mono text-xs break-all text-neutral-400">{detailItem.sourceVideoKey}</dd>
                  </div>
                </dl>
                <div className="mt-auto space-y-3 border-t border-studio-border pt-4">
                  <UrlCopyRow label="Processed video URL" url={detailItem.videoUrl} onCopy={() => void copyText("Video URL", detailItem.videoUrl)} />
                  <UrlCopyRow label="Cover URL" url={detailItem.posterUrl} onCopy={() => void copyText("Cover URL", detailItem.posterUrl)} />
                  <Button type="button" variant="outline" className="w-full" onClick={() => void copyAssetJson(detailItem)}>
                    <Clipboard className="size-4" aria-hidden="true" />
                    Copy video + cover JSON
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

function UrlCopyRow({ label, url, onCopy }: { label: string; url: string; onCopy: () => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-neutral-400">{label}</p>
      <UrlRow url={url} onCopy={onCopy} />
    </div>
  );
}

function UrlRow({ url, onCopy }: { url: string; onCopy: () => void }) {
  return (
    <div className="flex gap-2">
      <p className="min-w-0 flex-1 truncate rounded-md border border-studio-border bg-studio-black px-2.5 py-2 font-mono text-xs text-neutral-300" title={url}>
        {url}
      </p>
      <Button type="button" variant="outline" size="icon" onClick={onCopy} aria-label={`Copy ${url}`}>
        <Clipboard className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

type MobileListProps = {
  items: MarketingMediaAsset[];
  onOpenDetail: (item: MarketingMediaAsset) => void;
  renderActions: (item: MarketingMediaAsset) => ReactNode;
  formatSpec: (item: MarketingMediaAsset) => string;
  formatRelativeTime: (iso: string) => string;
  formatAbsoluteTime: (iso: string) => string;
  isLargeAsset: (item: MarketingMediaAsset) => boolean;
};

function MobileList(props: MobileListProps) {
  const { items, onOpenDetail, renderActions, formatSpec, formatRelativeTime, formatAbsoluteTime, isLargeAsset } = props;
  return (
    <div className="space-y-3 p-4 md:hidden">
      {items.map(item => (
        <article key={item.id} className="rounded-xl border border-studio-border bg-studio-black/30 p-4">
          <div className="flex gap-3">
            <button
              type="button"
              className="shrink-0 overflow-hidden rounded-md border border-white/10"
              onClick={() => onOpenDetail(item)}
              aria-label={`Preview ${item.name}`}
            >
              <Image src={item.posterUrl} alt="" width={88} height={50} unoptimized className="aspect-video w-[88px] object-cover" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-neutral-100">{item.name}</h2>
              <p className="mt-1 text-xs text-neutral-400">{formatSpec(item)}</p>
              <p className="mt-1 text-xs text-neutral-500" title={formatAbsoluteTime(item.createdAt)}>
                {formatRelativeTime(item.createdAt)}
                {isLargeAsset(item) ? " · >15 MB" : ""}
              </p>
            </div>
          </div>
          <div className="mt-3 flex justify-end border-t border-studio-border pt-3">{renderActions(item)}</div>
        </article>
      ))}
    </div>
  );
}