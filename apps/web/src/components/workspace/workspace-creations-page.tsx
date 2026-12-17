"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import Masonry from "react-masonry-css";
import { CheckSquare, Download, Heart, LoaderCircle, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { cn } from "@markless/shared/src/lib/utils";
import type { ImageToVideoTaskCardDictionary, Locale, WorkspaceCreationsDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { useStreamIdentity } from "@/hooks/use-stream-identity";
import { useUserStream } from "@/hooks/use-user-stream";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { fetchPlaybackUrl } from "@/lib/ai-jobs-client";
import { WorkspaceCreationCard } from "@/components/workspace/workspace-creation-card";
import { WorkspaceVideoModal } from "@/components/workspace/workspace-video-modal";
import { WorkspaceImageCreationModal } from "@/components/workspace/workspace-image-creation-modal";
import { WorkspaceImageLightbox } from "@/components/workspace/workspace-image-lightbox";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";

type MediaFilter = "all" | "videos" | "images";
type CreationsPageData = { jobs: WorkspaceJobRow[]; nextCursor: string | null };
type CreationsQueryData = InfiniteData<CreationsPageData, string | null>;

interface WorkspaceCreationsPageProps {
  locale: Locale;
  dictionary: WorkspaceCreationsDictionary;
  studioDictionary: WorkspaceStudioDictionary;
  cardDictionary: ImageToVideoTaskCardDictionary;
}

async function fetchCreationsPage(mediaType: MediaFilter, favoritesOnly: boolean, cursor: string | null) {
  const params = new URLSearchParams({ limit: "24", mediaType, favorite: String(favoritesOnly) });
  if (cursor) params.set("cursor", cursor);
  const response = await apiFetch(`/api/ai/creations?${params.toString()}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load creations");
  const payload = await response.json();
  return {
    jobs: Array.isArray(payload?.jobs) ? payload.jobs as WorkspaceJobRow[] : [],
    nextCursor: typeof payload?.nextCursor === "string" ? payload.nextCursor : null,
  } satisfies CreationsPageData;
}

function updateCreationCache(
  current: CreationsQueryData | undefined,
  jobId: string,
  update: (job: WorkspaceJobRow) => WorkspaceJobRow | null,
): CreationsQueryData | undefined {
  if (!current) return current;
  return {
    ...current,
    pages: current.pages.map((page) => ({
      ...page,
      jobs: page.jobs.flatMap((job) => {
        if (job.id !== jobId) return [job];
        const next = update(job);
        return next ? [next] : [];
      }),
    })),
  };
}

function featureLabel(featureKey: string, dictionary: WorkspaceCreationsDictionary) {
  if (featureKey === "image-to-video") return dictionary.featureLabels.imageToVideo;
  if (featureKey === "music-video") return dictionary.featureLabels.musicVideo;
  if (featureKey === "video-extend") return dictionary.featureLabels.videoExtend;
  if (featureKey === "raindance") return dictionary.featureLabels.raindance;
  return dictionary.featureLabels.other;
}

function statusLabel(status: string, dictionary: WorkspaceCreationsDictionary) {
  if (status === "succeeded") return dictionary.status.succeeded;
  if (status === "failed" || status === "canceled") return dictionary.status.failed;
  return dictionary.status.running;
}

function splitIntoBatches<T>(values: T[], batchSize: number) {
  const batches: T[][] = [];
  for (let index = 0; index < values.length; index += batchSize) {
    batches.push(values.slice(index, index + batchSize));
  }
  return batches;
}

export function WorkspaceCreationsPage({ locale, dictionary, studioDictionary, cardDictionary }: WorkspaceCreationsPageProps) {
  const { data: bootstrap, isFetched } = useUserBootstrap();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [videoModalJob, setVideoModalJob] = useState<WorkspaceJobRow | null>(null);
  const [imageModal, setImageModal] = useState<{ job: WorkspaceJobRow; url: string } | null>(null);
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [sourceVideo, setSourceVideo] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const userId = bootstrap?.user?.id ?? null;
  const streamIdentity = useStreamIdentity(!!bootstrap?.authenticated);
  const queryKey = useMemo(() => ["creations", "ai-jobs", userId, mediaFilter, favoritesOnly] as const,
    [favoritesOnly, mediaFilter, userId]);

  const query = useInfiniteQuery({
    queryKey,
    enabled: isFetched && !!bootstrap?.authenticated,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchCreationsPage(mediaFilter, favoritesOnly, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = query;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
        void fetchNextPage();
      }
    }, { rootMargin: "240px", threshold: 0.1 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const clearSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const refreshChangedJob = useCallback(async (jobId: string) => {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
    if (!response.ok) return;
    const payload = await response.json();
    const updated = payload?.job as WorkspaceJobRow | undefined;
    if (!updated) return;
    const previewUrl = updated.status === "succeeded" && updated.output?.kind === "asset"
      ? await fetchPlaybackUrl(updated.id)
      : null;
    queryClient.setQueriesData<CreationsQueryData>(
      { queryKey: ["creations", "ai-jobs", userId] },
      (current) => updateCreationCache(current, jobId, (previous) => ({
        ...previous,
        ...updated,
        isFavorited: previous.isFavorited,
        previewUrl: previewUrl ?? previous.previewUrl,
      })),
    );
  }, [queryClient, userId]);

  const handleStreamUpdate = useCallback((event: { eventType: string; payload?: Record<string, unknown> | null }) => {
    const jobId = event.payload?.jobId;
    if (typeof jobId !== "string") return;
    if (event.eventType === "ai-job.deleted") {
      queryClient.setQueriesData<CreationsQueryData>(
        { queryKey: ["creations", "ai-jobs", userId] },
        (current) => updateCreationCache(current, jobId, () => null),
      );
      return;
    }
    if (event.eventType === "ai-job.updated") void refreshChangedJob(jobId);
  }, [queryClient, refreshChangedJob, userId]);

  const handleConnectionStateChange = useCallback((connected: boolean) => {
    if (connected) void refetch();
  }, [refetch]);

  useUserStream({
    enabled: !!bootstrap?.authenticated && streamIdentity.ready && streamIdentity.authenticated,
    streamIdentity: streamIdentity.identity,
    onUpdate: handleStreamUpdate,
    onConnectionStateChange: handleConnectionStateChange,
  });

  function changeMediaFilter(value: MediaFilter) {
    setMediaFilter(value);
    clearSelection();
  }

  function changeFavoritesOnly(value: boolean) {
    setFavoritesOnly(value);
    clearSelection();
  }

  function toggleSelection(jobId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
  }

  async function updateFavorite(job: WorkspaceJobRow, favorite: boolean) {
    const previous = queryClient.getQueriesData<CreationsQueryData>({ queryKey: ["creations", "ai-jobs", userId] });
    queryClient.setQueriesData<CreationsQueryData>(
      { queryKey: ["creations", "ai-jobs", userId] },
      (current) => updateCreationCache(current, job.id, (item) => ({ ...item, isFavorited: favorite })),
    );
    try {
      const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(job.id)}/favorite`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite }),
      });
      if (!response.ok) throw new Error("favorite-failed");
      if (favoritesOnly && !favorite) {
        queryClient.setQueriesData<CreationsQueryData>(
          { queryKey: ["creations", "ai-jobs", userId] },
          (current) => updateCreationCache(current, job.id, () => null),
        );
      }
    } catch {
      for (const [key, data] of previous) queryClient.setQueryData(key, data);
      toast.error(dictionary.favoriteFailed);
    }
  }

  async function deleteJobs(ids: string[]) {
    const results: Array<{ id: string; deleted: boolean }> = [];
    for (const batch of splitIntoBatches(ids, 50)) {
      const response = await apiFetch("/api/ai/jobs/batch/delete", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: batch }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload?.results)) throw new Error("delete-failed");
      results.push(...payload.results);
    }
    const removedIds = new Set<string>(results.filter((result) => result.deleted).map((result) => result.id));
    queryClient.setQueriesData<CreationsQueryData>(
      { queryKey: ["creations", "ai-jobs", userId] },
      (current) => {
        if (!current) return current;
        return { ...current, pages: current.pages.map((page) => ({
          ...page, jobs: page.jobs.filter((job) => !removedIds.has(job.id)),
        })) };
      },
    );
    return { deletedCount: removedIds.size, failedCount: results.length - removedIds.size };
  }

  async function deleteOne(job: WorkspaceJobRow) {
    try {
      const result = await deleteJobs([job.id]);
      if (!result.deletedCount) throw new Error("delete-failed");
      setVideoModalJob((current) => current?.id === job.id ? null : current);
      setImageModal((current) => current?.job.id === job.id ? null : current);
    } catch {
      await queryClient.invalidateQueries({ queryKey: ["creations", "ai-jobs", userId] });
      toast.error(dictionary.deleteFailed);
    }
  }

  async function deleteSelected() {
    if (!selectedIds.size) return;
    try {
      const result = await deleteJobs([...selectedIds]);
      if (result.deletedCount) toast.success(dictionary.batchDeleted.replace("{count}", String(result.deletedCount)));
      if (result.failedCount) toast.error(dictionary.deleteFailed);
      clearSelection();
    } catch {
      await queryClient.invalidateQueries({ queryKey: ["creations", "ai-jobs", userId] });
      toast.error(dictionary.deleteFailed);
    }
  }

  async function favoriteSelected(favorite: boolean) {
    if (!selectedIds.size) return;
    try {
      for (const batch of splitIntoBatches([...selectedIds], 50)) {
        const response = await apiFetch("/api/ai/jobs/batch/favorite", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: batch, action: favorite ? "add" : "remove" }),
        });
        if (!response.ok) throw new Error("favorite-failed");
      }
      if (favoritesOnly && !favorite) {
        const ids = new Set(selectedIds);
        queryClient.setQueriesData<CreationsQueryData>(
          { queryKey: ["creations", "ai-jobs", userId] },
          (current) => current ? { ...current, pages: current.pages.map((page) => ({ ...page, jobs: page.jobs.filter((job) => !ids.has(job.id)) })) } : current,
        );
      } else {
        const ids = new Set(selectedIds);
        queryClient.setQueriesData<CreationsQueryData>(
          { queryKey: ["creations", "ai-jobs", userId] },
          (current) => current ? { ...current, pages: current.pages.map((page) => ({
            ...page, jobs: page.jobs.map((job) => ids.has(job.id) ? { ...job, isFavorited: favorite } : job),
          })) } : current,
        );
      }
      toast.success(dictionary.batchFavoriteUpdated.replace("{count}", String(selectedIds.size)));
      clearSelection();
    } catch {
      await queryClient.invalidateQueries({ queryKey: ["creations", "ai-jobs", userId] });
      toast.error(dictionary.favoriteFailed);
    }
  }

  async function downloadSelected() {
    if (!selectedIds.size) return;
    try {
      const items: Array<{ url: string; filename: string }> = [];
      for (const batch of splitIntoBatches([...selectedIds], 50)) {
        const response = await apiFetch("/api/ai/jobs/batch/download", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: batch }),
        });
        const payload = await response.json();
        if (!response.ok || !Array.isArray(payload?.items)) throw new Error("download-failed");
        items.push(...payload.items);
      }
      toast.success(dictionary.batchDownloadStarted.replace("{count}", String(items.length)));
      for (const item of items) {
        const anchor = document.createElement("a");
        anchor.href = item.url;
        anchor.download = item.filename;
        anchor.rel = "noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        await new Promise((resolve) => window.setTimeout(resolve, 300));
      }
      clearSelection();
    } catch {
      toast.error(dictionary.downloadFailed);
    }
  }

  function reprompt(job: WorkspaceJobRow) {
    const page = job.featureKey === "music-video" ? "/music-video" : "/video-extend";
    router.push(`${buildWorkspacePath(page, locale)}?repromptJob=${encodeURIComponent(job.id)}`);
  }

  const jobsInPages = query.data?.pages.flatMap((page) => page.jobs) ?? [];
  const selectedAreAllFavorited = selectedIds.size > 0 && [...selectedIds].every((id) => jobsInPages.find((job) => job.id === id)?.isFavorited);
  const isLoading = !isFetched || (query.isLoading && jobsInPages.length === 0);
  const links = [
    [dictionary.actions.openRaindance, "/raindance"],
    [dictionary.actions.openImageToVideo, "/image-to-video"],
    [dictionary.actions.openMusicVideo, "/music-video"],
    [dictionary.actions.openVideoExtend, "/video-extend"],
  ] as const;

  return (
    <div className="h-full overflow-y-auto bg-neutral-950 text-white scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent">
      <div className="mx-auto max-w-[1600px] px-4 py-8 pb-32 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-white/90">{dictionary.title}</h1>
        </header>

        {bootstrap?.authenticated ? (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/5 pb-6">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.02] p-1 backdrop-blur-sm">
              {(["all", "videos", "images"] as const).map((type) => (
                <button key={type} type="button" onClick={() => changeMediaFilter(type)}
                  className={cn("cursor-pointer rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition-all",
                    mediaFilter === type ? "bg-neutral-800 text-white shadow-inner ring-1 ring-white/10" : "text-white/60 hover:bg-white/[0.05] hover:text-white/90")}>
                  {dictionary.mediaFilter[type]}
                </button>
              ))}
              <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />
              <button type="button" onClick={() => changeFavoritesOnly(!favoritesOnly)}
                className={cn("group/fav inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition-all",
                  favoritesOnly ? "bg-neutral-800 text-white shadow-inner ring-1 ring-white/10" : "text-white/60 hover:bg-white/[0.05] hover:text-white")}>
                <Star className={cn("size-3.5", favoritesOnly ? "fill-amber-500 text-amber-500" : "group-hover/fav:text-amber-400")} aria-hidden="true" />
                {dictionary.favorites}
              </button>
            </div>

            {selectionMode ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm font-medium text-neutral-500">{dictionary.selectedCount.replace("{count}", String(selectedIds.size))}</span>
                <button type="button" disabled={!selectedIds.size} onClick={() => void deleteSelected()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs font-bold text-neutral-300 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-30">
                  <Trash2 className="size-3.5" aria-hidden="true" />{dictionary.delete}
                </button>
                <button type="button" disabled={!selectedIds.size} onClick={() => void downloadSelected()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs font-bold text-neutral-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30">
                  <Download className="size-3.5" aria-hidden="true" />{dictionary.download}
                </button>
                <button type="button" disabled={!selectedIds.size} onClick={() => void favoriteSelected(!selectedAreAllFavorited)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs font-bold text-neutral-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30">
                  <Heart className="size-3.5" aria-hidden="true" />{selectedAreAllFavorited ? dictionary.removeFromFavorites : dictionary.addToFavorites}
                </button>
                <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />
                <button type="button" onClick={clearSelection} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2 text-sm font-bold text-white transition hover:bg-white/[0.08]">
                  <X className="size-4" aria-hidden="true" />{dictionary.cancel}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setSelectionMode(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2 text-sm font-bold text-neutral-300 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white">
                <CheckSquare className="size-4" aria-hidden="true" />{dictionary.select}
              </button>
            )}
          </div>
        ) : null}

        {isLoading ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {[280, 320, 240, 360, 300, 280, 340, 260, 320, 290].map((height, index) => (
              <div key={index} className="animate-pulse rounded-2xl bg-white/[0.03]" style={{ height }} />
            ))}
          </div>
        ) : !bootstrap?.authenticated ? (
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-neutral-400">
            {links.map(([label, path]) => <Link key={path} href={buildWorkspacePath(path, locale)} className="font-medium text-platform-link underline-offset-2 hover:underline">{label}</Link>)}
          </div>
        ) : query.isError && jobsInPages.length === 0 ? (
          <button type="button" onClick={() => void query.refetch()} className="cursor-pointer text-sm font-medium text-platform-link">{dictionary.loadError} {dictionary.retry}</button>
        ) : jobsInPages.length === 0 ? (
          <div className="py-28 text-center">
            <p className="text-sm text-neutral-400">{favoritesOnly ? dictionary.emptyFavorites : dictionary.empty}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-4">
              {links.map(([label, path]) => <Link key={path} href={buildWorkspacePath(path, locale)} className="text-sm font-medium text-platform-link underline-offset-2 hover:underline">{label}</Link>)}
            </div>
          </div>
        ) : (
          <>
            <Masonry breakpointCols={{ default: 5, 1536: 4, 1024: 3, 640: 2 }} className="ml-[-20px] flex w-auto" columnClassName="bg-clip-padding pl-5">
              {jobsInPages.map((job) => {
                const mediaType = job.mediaType ?? (job.output?.contentType?.startsWith("image/") ? "image" : "video");
                return <WorkspaceCreationCard key={job.id} job={job} mediaType={mediaType} locale={locale}
                  featureLabel={featureLabel(job.featureKey, dictionary)} statusLabel={statusLabel(job.status, dictionary)}
                  cardCopy={cardDictionary} creationsCopy={dictionary} mediaCopy={studioDictionary.tasks.media}
                  selectionMode={selectionMode} selected={selectedIds.has(job.id)}
                  canReprompt={job.featureKey === "video-extend" || job.featureKey === "music-video"}
                  onSelect={() => toggleSelection(job.id)}
                  onOpen={(openedJob, url) => mediaType === "image" ? setImageModal({ job: openedJob, url }) : setVideoModalJob(openedJob)}
                  onFavorite={(favoriteJob, favorite) => void updateFavorite(favoriteJob, favorite)}
                  onDelete={(deletedJob) => void deleteOne(deletedJob)} onReprompt={reprompt}
                  onOpenSourceImage={setSourceImage} onOpenSourceVideo={setSourceVideo} />;
              })}
            </Masonry>
            <div ref={sentinelRef} className="flex min-h-20 items-center justify-center pt-10 text-neutral-600">
              {query.isFetchingNextPage ? <div className="flex items-center gap-3 text-sm text-neutral-400"><LoaderCircle className="size-5 animate-spin text-indigo-500" aria-hidden="true" />{dictionary.loadingMore}</div>
                : query.hasNextPage ? <span className="size-8 animate-pulse rounded-full bg-white/5" aria-hidden="true" />
                : <div className="flex items-center gap-4"><span className="h-px w-12 bg-white/5" /><span className="text-xs font-bold uppercase tracking-widest">{dictionary.endOfCreations}</span><span className="h-px w-12 bg-white/5" /></div>}
            </div>
          </>
        )}
      </div>

      <WorkspaceVideoModal job={videoModalJob} open={!!videoModalJob} onOpenChange={(open) => !open && setVideoModalJob(null)}
        copy={cardDictionary} modelLabel={videoModalJob?.modelLabel ?? null} deleteCopy={dictionary.deleteConfirm}
        onDelete={(job) => void deleteOne(job)} />
      <WorkspaceImageCreationModal job={imageModal?.job ?? null} imageUrl={imageModal?.url ?? null}
        open={!!imageModal} onOpenChange={(open) => !open && setImageModal(null)} copy={cardDictionary}
        mediaCopy={studioDictionary.tasks.media} modelLabel={imageModal?.job.modelLabel ?? null}
        deleteCopy={dictionary.deleteConfirm} onDelete={(job) => void deleteOne(job)} />
      <WorkspaceImageLightbox isOpen={!!sourceImage} onClose={() => setSourceImage(null)} imageUrl={sourceImage ?? ""}
        alt={cardDictionary.sourceAlt} title={studioDictionary.tasks.media.imagePreviewTitle} closeLabel={cardDictionary.modalClose} />
      <WorkspaceVideoModal job={null} open={!!sourceVideo} onOpenChange={(open) => !open && setSourceVideo(null)}
        copy={cardDictionary} modelLabel={null} directVideoUrl={sourceVideo}
        title={studioDictionary.tasks.media.sourceVideoTitle} />
    </div>
  );
}
