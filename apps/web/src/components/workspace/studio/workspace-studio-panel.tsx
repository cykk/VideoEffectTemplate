"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import type { ImageToVideoTaskCardDictionary, Locale, WorkspaceCreationsDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { buildWorkspacePath, normalizeWorkspacePath } from "@/lib/workspace/paths";
import { VIDEO_EXTEND_REPROMPT_EVENT } from "@/components/video-extend/video-extend-api";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { useStreamIdentity } from "@/hooks/use-stream-identity";
import { useUserStream } from "@/hooks/use-user-stream";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import { isTerminalJobStatus } from "@/components/workspace/workspace-job-types";
import { cn } from "@markless/shared/src/lib/utils";
import { STUDIO_JOB_CREATED_EVENT } from "./studio-events";
import { StudioDemoVideo } from "./studio-demo-video";
import { WorkspaceVideoTaskCard } from "@/components/workspace/workspace-video-task-card";
import { WorkspaceVideoModal } from "@/components/workspace/workspace-video-modal";
import { WorkspaceImageLightbox } from "@/components/workspace/workspace-image-lightbox";

type StudioTab = "templates" | "tasks";
type StatusFilter = "all" | "processing" | "completed" | "failed";
type JobsPage = { jobs: WorkspaceJobRow[]; nextCursor: string | null };

interface WorkspaceStudioPanelProps {
  locale: Locale;
  dictionary: WorkspaceStudioDictionary;
  creationsDictionary: WorkspaceCreationsDictionary;
  cardDictionary: ImageToVideoTaskCardDictionary;
  templateVideos: Array<{ video: string; poster: string; label: string }>;
  className?: string;
  /** 页面 H1：仅在 Examples 内容区顶部渲染（演示视频上方） */
  heading?: string;
  headingAlign?: "left" | "center";
}

async function fetchJobsPage(cursor?: string | null): Promise<JobsPage> {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor) params.set("cursor", cursor);
  const response = await apiFetch("/api/ai/jobs?" + params.toString(), { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load AI jobs");
  const payload = await response.json();
  return {
    jobs: Array.isArray(payload?.jobs) ? payload.jobs as WorkspaceJobRow[] : [],
    nextCursor: typeof payload?.nextCursor === "string" ? payload.nextCursor : null,
  };
}

async function fetchJobDetail(jobId: string): Promise<WorkspaceJobRow | null> {
  const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
  if (!response.ok) return null;
  const payload = await response.json();
  return payload?.ok && payload.job ? payload.job as WorkspaceJobRow : null;
}

function mergeJobs(current: WorkspaceJobRow[], incoming: WorkspaceJobRow[]) {
  const byId = new Map(current.map((job) => [job.id, job]));
  for (const job of incoming) byId.set(job.id, job);
  return [...byId.values()].sort((left, right) => {
    const difference = new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    return difference || right.id.localeCompare(left.id);
  });
}

function isFailed(status: string) {
  return status === "failed" || status === "canceled";
}

function studioFeatureLabel(featureKey: string, dictionary: WorkspaceStudioDictionary) {
  if (featureKey === "raindance") return dictionary.features.raindance;
  if (featureKey === "image-to-video") return dictionary.features.imageToVideo;
  if (featureKey === "music-video") return dictionary.features.musicVideo;
  if (featureKey === "video-extend") return dictionary.features.videoExtend;
  return dictionary.tasks.otherFeature;
}

function studioStatusLabel(status: string, dictionary: WorkspaceStudioDictionary) {
  if (status === "validating") return dictionary.statuses.validating;
  if (status === "submitting") return dictionary.statuses.submitting;
  if (status === "processing_output") return dictionary.statuses.processingOutput;
  if (status === "assembling") return dictionary.statuses.assembling;
  if (status === "succeeded") return dictionary.statuses.succeeded;
  if (status === "failed") return dictionary.statuses.failed;
  if (status === "canceled") return dictionary.statuses.canceled;
  if (status === "unknown") return dictionary.statuses.unknown;
  return dictionary.statuses.processing;
}

export function WorkspaceStudioPanel({
  locale,
  dictionary,
  creationsDictionary,
  cardDictionary,
  templateVideos,
  className,
  heading,
  headingAlign = "left",
}: WorkspaceStudioPanelProps) {
  const { data: bootstrap, isFetched } = useUserBootstrap();
  const router = useRouter();
  const streamIdentity = useStreamIdentity(!!bootstrap?.authenticated);
  const [tab, setTab] = useState<StudioTab>("templates");
  const [jobs, setJobs] = useState<WorkspaceJobRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [featureFilter, setFeatureFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [videoModalJob, setVideoModalJob] = useState<WorkspaceJobRow | null>(null);
  const [sourceVideoUrl, setSourceVideoUrl] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<{ url: string; alt: string; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [newestJobId, setNewestJobId] = useState<string | null>(null);
  const [isStreamConnected, setIsStreamConnected] = useState(false);

  const loadFirstPage = useCallback(async (preserveExisting = false) => {
    if (!bootstrap?.authenticated) {
      setJobs([]);
      setNextCursor(null);
      setLoading(false);
      return;
    }
    setError(false);
    try {
      const page = await fetchJobsPage();
      setJobs((current) => preserveExisting ? mergeJobs(current, page.jobs) : page.jobs);
      setNextCursor(page.nextCursor);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [bootstrap?.authenticated]);

  const refreshChangedJob = useCallback(async (jobId: string) => {
    const updatedJob = await fetchJobDetail(jobId);
    if (updatedJob) setJobs((current) => mergeJobs(current, [updatedJob]));
  }, []);

  const handleStreamUpdate = useCallback((event: { eventType: string; payload?: Record<string, unknown> | null }) => {
    if (event.eventType !== "ai-job.updated") return;
    const jobId = event.payload?.jobId;
    if (typeof jobId === "string" && jobId.length > 0) void refreshChangedJob(jobId);
  }, [refreshChangedJob]);

  const handleConnectionStateChange = useCallback((connected: boolean) => {
    setIsStreamConnected(connected);
    if (connected) void loadFirstPage(true);
  }, [loadFirstPage]);

  useUserStream({
    enabled: !!bootstrap?.authenticated && streamIdentity.ready && streamIdentity.authenticated,
    streamIdentity: streamIdentity.identity,
    onUpdate: handleStreamUpdate,
    onConnectionStateChange: handleConnectionStateChange,
  });

  useEffect(() => {
    if (isFetched) void loadFirstPage();
  }, [isFetched, loadFirstPage]);

  useEffect(() => {
    if (!jobs.some((job) => !isTerminalJobStatus(job.status))) return;
    if (isStreamConnected) return;
    const timer = window.setInterval(() => void loadFirstPage(true), 30000);
    return () => window.clearInterval(timer);
  }, [isStreamConnected, jobs, loadFirstPage]);

  useEffect(() => {
    const onJobCreated = (event: Event) => {
      const jobId = (event as CustomEvent<{ jobId?: string }>).detail?.jobId;
      setTab("tasks");
      if (jobId) {
        setNewestJobId(jobId);
      }
      void loadFirstPage(true);
    };
    window.addEventListener(STUDIO_JOB_CREATED_EVENT, onJobCreated);
    return () => window.removeEventListener(STUDIO_JOB_CREATED_EVENT, onJobCreated);
  }, [loadFirstPage]);

  const featureOptions = useMemo(
    () => [...new Set([
      "music-video",
      "video-extend",
      ...jobs.map((job) => job.featureKey),
    ])].sort((left, right) => studioFeatureLabel(left, dictionary).localeCompare(studioFeatureLabel(right, dictionary))),
    [jobs, dictionary],
  );
  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const matchesFeature = featureFilter === "all" || job.featureKey === featureFilter;
    const matchesStatus = statusFilter === "all"
      || (statusFilter === "processing" && !isTerminalJobStatus(job.status))
      || (statusFilter === "completed" && job.status === "succeeded")
      || (statusFilter === "failed" && isFailed(job.status));
    return matchesFeature && matchesStatus;
  }), [featureFilter, jobs, statusFilter]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchJobsPage(nextCursor);
      setJobs((current) => mergeJobs(current, page.jobs));
      setNextCursor(page.nextCursor);
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const creationsHref = buildWorkspacePath("/creations", locale);

  function repromptJob(job: WorkspaceJobRow) {
    if (job.featureKey === "video-extend") {
      // 视频续写工作台就是首页；已在首页时不会重新挂载，改用事件通知并滚回工作台
      if (normalizeWorkspacePath(window.location.pathname, locale) === "/") {
        window.dispatchEvent(new CustomEvent(VIDEO_EXTEND_REPROMPT_EVENT, { detail: job.id }));
        document.getElementById("home-start")?.scrollIntoView({ block: "start" });
        return;
      }
    }
    const page = job.featureKey === "music-video"
      ? "/music-video"
      : job.featureKey === "video-extend" ? "/" : `/${job.featureKey}`;
    router.push(`${buildWorkspacePath(page, locale)}?repromptJob=${encodeURIComponent(job.id)}`);
  }

  return (
    <aside className={cn("flex h-full min-h-[420px] flex-col overflow-hidden rounded-xl bg-panel pb-4 pl-4 pr-0 pt-4 shadow-md lg:min-h-0", className)}>
      <div className="mb-4 shrink-0 pr-4">
        <div className="flex items-center gap-1 border-b border-neutral-800/50 pb-4" role="tablist" aria-label={dictionary.tasks.title}>
          <button type="button" role="tab" aria-selected={tab === "templates"} onClick={() => setTab("templates")}
            className={tab === "templates" ? "cursor-pointer rounded-lg border border-indigo-400 bg-indigo-950/30 px-3 py-1.5 text-sm font-medium text-indigo-200" : "cursor-pointer rounded-lg border border-transparent px-3 py-1.5 text-sm font-medium text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-200"}>
            {dictionary.tabs.templates}
          </button>
          <button type="button" role="tab" aria-selected={tab === "tasks"} onClick={() => setTab("tasks")}
            className={tab === "tasks" ? "cursor-pointer rounded-lg border border-indigo-400 bg-indigo-950/30 px-3 py-1.5 text-sm font-medium text-indigo-200" : "cursor-pointer rounded-lg border border-transparent px-3 py-1.5 text-sm font-medium text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-200"}>
            {dictionary.tabs.myCreations}
          </button>
        </div>
      </div>

      {tab === "templates" ? (
        <div
          className={cn(
            "scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 overflow-y-auto px-4 pr-8",
            heading ? "pt-4" : "space-y-4",
          )}
        >
          {heading ? (
            <div
              className={cn(
                "space-y-6 sm:space-y-8",
                templateVideos.length === 1 && "pb-6",
              )}
            >
              <div className={cn(headingAlign === "center" && "-mr-4")}>
                <h1
                  className={cn(
                    "text-2xl font-semibold tracking-tight text-neutral-50 sm:text-3xl",
                    headingAlign === "center" && "w-full text-center",
                  )}
                >
                  {heading}
                </h1>
              </div>
              {templateVideos.length === 0 ? (
                <div className="flex min-h-64 flex-col items-center justify-center text-center">
                  <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-indigo-300/15 bg-indigo-300/5 text-indigo-200">
                    <Sparkles className="size-6" aria-hidden="true" />
                  </div>
                </div>
              ) : templateVideos.map((template, index) => index === 0 ? (
                <StudioDemoVideo
                  key={template.video}
                  video={template.video}
                  poster={template.poster}
                  label={template.label}
                  segmentLabels={dictionary.templates.demoSegment}
                />
              ) : (
                <div key={template.video} className="overflow-hidden rounded-xl border border-white/5 bg-elevated">
                  <video className="aspect-video w-full bg-neutral-950 object-contain" src={template.video} poster={template.poster} controls playsInline preload="none" aria-label={template.label} />
                </div>
              ))}
            </div>
          ) : templateVideos.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-indigo-300/15 bg-indigo-300/5 text-indigo-200">
                <Sparkles className="size-6" aria-hidden="true" />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {templateVideos.map((template, index) => index === 0 ? (
                <StudioDemoVideo
                  key={template.video}
                  video={template.video}
                  poster={template.poster}
                  label={template.label}
                  segmentLabels={dictionary.templates.demoSegment}
                />
              ) : (
                <div key={template.video} className="overflow-hidden rounded-xl border border-white/5 bg-elevated">
                  <video className="aspect-video w-full bg-neutral-950 object-contain" src={template.video} poster={template.poster} controls playsInline preload="none" aria-label={template.label} />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : !bootstrap?.authenticated ? (
        <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-sm text-neutral-400">
          {dictionary.tasks.signIn}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col pr-4">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
            <p className="text-sm font-semibold text-neutral-300">{dictionary.tasks.title}</p>
            <div className="flex gap-2">
              <select aria-label={dictionary.tasks.featureFilter} className="max-w-36 rounded-lg border border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-indigo-400"
                value={featureFilter} onChange={(event) => setFeatureFilter(event.target.value)}>
                <option value="all">{dictionary.tasks.allFeatures}</option>
                {featureOptions.map((key) => <option key={key} value={key}>{studioFeatureLabel(key, dictionary)}</option>)}
              </select>
              <select aria-label={dictionary.tasks.statusFilter} className="max-w-36 rounded-lg border border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-indigo-400"
                value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>
                <option value="all">{dictionary.tasks.allStatuses}</option>
                <option value="processing">{dictionary.tasks.processing}</option>
                <option value="completed">{dictionary.tasks.completed}</option>
                <option value="failed">{dictionary.tasks.failed}</option>
              </select>
            </div>
          </div>

          <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-4 overflow-y-auto pb-2">
            {loading ? (
              <p className="flex items-center justify-center gap-2 py-8 text-sm text-neutral-400"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />{dictionary.tasks.loading}</p>
            ) : error && jobs.length === 0 ? (
              <button type="button" className="w-full py-8 text-sm text-neutral-400 hover:text-white" onClick={() => void loadFirstPage()}>{dictionary.tasks.loadError} {dictionary.tasks.retry}</button>
            ) : filteredJobs.length === 0 ? (
              <p className="py-8 text-center text-sm text-neutral-400">{dictionary.tasks.empty}</p>
            ) : (
              filteredJobs.map((job) => {
                const highlighted = newestJobId === job.id;
                const mediaType = job.mediaType ?? (job.output?.contentType?.startsWith("image/") ? "image" : "video");
                const sourceUrl = job.input?.imageKeys?.length || job.input?.videoKey
                  ? `/api/ai/jobs/${encodeURIComponent(job.id)}/input`
                  : null;
                const modelLabel = job.modelLabel ?? (job.input?.variantSlug
                  ? job.input.variantSlug.split("/").at(-1)?.replace(/[-_]+/g, " ") ?? null
                  : null);
                return (
                  <div key={job.id} className={cn(highlighted && "rounded-xl ring-1 ring-indigo-400/35")}>
                    <WorkspaceVideoTaskCard
                      job={job}
                      copy={cardDictionary}
                      mediaCopy={dictionary.tasks.media}
                      mediaType={mediaType}
                      toolLabel={studioFeatureLabel(job.featureKey, dictionary)}
                      statusLabel={studioStatusLabel(job.status, dictionary)}
                      modelLabel={modelLabel}
                      inputImageUrl={sourceUrl && job.input?.imageKeys?.length ? sourceUrl : null}
                      inputVideoUrl={sourceUrl && job.input?.videoKey ? sourceUrl : null}
                      canReprompt={job.featureKey === "video-extend" || job.featureKey === "music-video"}
                      onReprompt={repromptJob}
                      onOpen={(openedJob, outputUrl) => {
                        if (mediaType === "image") {
                          setImagePreview({ url: outputUrl, alt: dictionary.tasks.media.imagePreviewAlt,
                            title: dictionary.tasks.media.imagePreviewTitle });
                        } else {
                          setVideoModalJob(openedJob);
                        }
                      }}
                      onOpenSource={(url) => setImagePreview({ url, alt: cardDictionary.sourceAlt,
                        title: dictionary.tasks.media.imagePreviewTitle })}
                      onOpenSourceVideo={setSourceVideoUrl}
                    />
                  </div>
                );
              })
            )}
            {nextCursor ? (
              <button type="button" disabled={loadingMore} onClick={() => void loadMore()} className="w-full rounded-lg py-3 text-xs font-medium text-neutral-400 hover:text-white disabled:opacity-50">
                {loadingMore ? dictionary.tasks.loadingMore : dictionary.tasks.loadMore}
              </button>
            ) : null}
            {jobs.length > 0 ? <a href={creationsHref} className="block py-2 text-center text-xs font-medium text-neutral-500 hover:text-neutral-200">{creationsDictionary.title}</a> : null}
          </div>
        </div>
      )}
      <WorkspaceVideoModal job={videoModalJob} open={!!videoModalJob} onOpenChange={(open) => !open && setVideoModalJob(null)}
        copy={cardDictionary} modelLabel={videoModalJob?.modelLabel
          ?? videoModalJob?.input?.variantSlug?.split("/").at(-1)?.replace(/[-_]+/g, " ") ?? null} />
      <WorkspaceVideoModal job={null} open={!!sourceVideoUrl} onOpenChange={(open) => !open && setSourceVideoUrl(null)}
        copy={cardDictionary} modelLabel={null} directVideoUrl={sourceVideoUrl}
        title={dictionary.tasks.media.sourceVideoTitle} />
      <WorkspaceImageLightbox isOpen={!!imagePreview} onClose={() => setImagePreview(null)}
        imageUrl={imagePreview?.url ?? ""} alt={imagePreview?.alt ?? ""}
        title={imagePreview?.title ?? dictionary.tasks.media.imagePreviewTitle} closeLabel={cardDictionary.modalClose} />
    </aside>
  );
}
