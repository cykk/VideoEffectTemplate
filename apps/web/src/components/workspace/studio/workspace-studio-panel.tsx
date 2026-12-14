"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, LoaderCircle, Play, Sparkles } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import type { Locale, WorkspaceCreationsDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { fetchPlaybackUrl, videoDownloadUrl } from "@/components/home/raindance/lib/raindance-api";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import { isTerminalJobStatus } from "@/components/workspace/workspace-job-types";
import { STUDIO_JOB_CREATED_EVENT } from "./studio-events";

type StudioTab = "templates" | "tasks";
type StatusFilter = "all" | "processing" | "completed" | "failed";
type JobsPage = { jobs: WorkspaceJobRow[]; nextCursor: string | null };

interface WorkspaceStudioPanelProps {
  locale: Locale;
  dictionary: WorkspaceStudioDictionary;
  creationsDictionary: WorkspaceCreationsDictionary;
  templateVideos: Array<{ video: string; poster: string; label: string }>;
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

export function WorkspaceStudioPanel({ locale, dictionary, creationsDictionary, templateVideos }: WorkspaceStudioPanelProps) {
  const { data: bootstrap, isFetched } = useUserBootstrap();
  const [tab, setTab] = useState<StudioTab>("templates");
  const [jobs, setJobs] = useState<WorkspaceJobRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [featureFilter, setFeatureFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [newestJobId, setNewestJobId] = useState<string | null>(null);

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
      setSelectedJobId((current) => current ?? page.jobs[0]?.id ?? null);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [bootstrap?.authenticated]);

  useEffect(() => {
    if (isFetched) void loadFirstPage();
  }, [isFetched, loadFirstPage]);

  useEffect(() => {
    if (!jobs.some((job) => !isTerminalJobStatus(job.status))) return;
    const timer = window.setInterval(() => void loadFirstPage(true), 5000);
    return () => window.clearInterval(timer);
  }, [jobs, loadFirstPage]);

  useEffect(() => {
    const onJobCreated = (event: Event) => {
      const jobId = (event as CustomEvent<{ jobId?: string }>).detail?.jobId;
      setTab("tasks");
      if (jobId) {
        setNewestJobId(jobId);
        setSelectedJobId(jobId);
      }
      void loadFirstPage(true);
    };
    window.addEventListener(STUDIO_JOB_CREATED_EVENT, onJobCreated);
    return () => window.removeEventListener(STUDIO_JOB_CREATED_EVENT, onJobCreated);
  }, [loadFirstPage]);

  const featureOptions = useMemo(
    () => [...new Set([
      "raindance",
      "image-to-video",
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

  const selectedJob = filteredJobs.find((job) => job.id === selectedJobId) ?? filteredJobs[0] ?? null;
  const selectedPreviewJobId = selectedJob?.id;
  const selectedPreviewStatus = selectedJob?.status;
  const selectedPreviewKind = selectedJob?.output?.kind;
  useEffect(() => {
    if (!selectedPreviewJobId || selectedPreviewStatus !== "succeeded" || selectedPreviewKind !== "asset") {
      setPlaybackUrl(null);
      return;
    }
    let active = true;
    setPlaybackUrl(null);
    void fetchPlaybackUrl(selectedPreviewJobId).then((url) => {
      if (active) setPlaybackUrl(url);
    });
    return () => { active = false; };
  }, [selectedPreviewJobId, selectedPreviewStatus, selectedPreviewKind]);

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

  return (
    <aside className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-xl bg-panel pb-4 pl-4 pr-0 pt-4 shadow-md lg:min-h-0">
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
        <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pr-8">
          {templateVideos.length === 0 ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-indigo-300/15 bg-indigo-300/5 text-indigo-200">
                <Sparkles className="size-6" aria-hidden="true" />
              </div>
              <p className="max-w-sm text-sm text-neutral-400">{dictionary.templates.empty}</p>
            </div>
          ) : templateVideos.map((template) => (
            <div key={template.video} className="overflow-hidden rounded-xl border border-white/5 bg-elevated">
              <video className="aspect-video w-full bg-neutral-950 object-contain" src={template.video} poster={template.poster} controls playsInline aria-label={template.label} />
            </div>
          ))}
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

          <div className="mb-3 shrink-0 overflow-hidden rounded-xl border border-white/5 bg-black/40">
            <div className="relative aspect-video bg-neutral-900">
              {selectedJob?.status === "succeeded" && playbackUrl ? (
                <video className="size-full object-contain" src={playbackUrl} controls playsInline aria-label={dictionary.templates.videoAlt} />
              ) : selectedJob ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                  {!isTerminalJobStatus(selectedJob.status) ? <LoaderCircle className="size-7 animate-spin text-indigo-300" aria-hidden="true" /> : <Play className="size-7 text-neutral-500" aria-hidden="true" />}
                  <span className="text-sm text-neutral-300">{studioStatusLabel(selectedJob.status, dictionary)}</span>
                </div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-500">{dictionary.tasks.empty}</div>
              )}
            </div>
            {selectedJob ? (
              <div className="flex items-center justify-between gap-3 border-t border-white/5 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-neutral-200">{studioFeatureLabel(selectedJob.featureKey, dictionary)}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">{studioStatusLabel(selectedJob.status, dictionary)}</p>
                </div>
                {selectedJob.status === "succeeded" && selectedJob.output?.kind === "asset" ? (
                  <a href={videoDownloadUrl(selectedJob.id)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-700 bg-studio-dark px-2.5 py-1.5 text-xs font-semibold text-neutral-300 transition-colors hover:border-indigo-400/50 hover:text-white">
                    <Download className="size-3.5" aria-hidden="true" />{dictionary.tasks.download}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-2 overflow-y-auto pb-2">
            {loading ? (
              <p className="flex items-center justify-center gap-2 py-8 text-sm text-neutral-400"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />{dictionary.tasks.loading}</p>
            ) : error && jobs.length === 0 ? (
              <button type="button" className="w-full py-8 text-sm text-neutral-400 hover:text-white" onClick={() => void loadFirstPage()}>{dictionary.tasks.loadError} {dictionary.tasks.retry}</button>
            ) : filteredJobs.length === 0 ? (
              <p className="py-8 text-center text-sm text-neutral-400">{dictionary.tasks.empty}</p>
            ) : (
              filteredJobs.map((job) => {
                const active = selectedJob?.id === job.id;
                const highlighted = newestJobId === job.id;
                const rowClass = active ? "border-indigo-400/60 bg-indigo-950/20" : "border-neutral-700/70 bg-elevated hover:border-neutral-500";
                const highlightClass = highlighted ? " ring-1 ring-indigo-400/30" : "";
                const badgeClass = job.status === "succeeded" ? "bg-emerald-500/10 text-emerald-400" : isFailed(job.status) ? "bg-red-500/10 text-red-400" : "bg-indigo-500/10 text-indigo-300";
                return (
                  <button key={job.id} type="button" onClick={() => setSelectedJobId(job.id)}
                    className={"flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors " + rowClass + highlightClass}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-neutral-100">{studioFeatureLabel(job.featureKey, dictionary)}</p>
                      <time className="mt-0.5 block text-xs text-neutral-500" dateTime={job.createdAt}>{new Date(job.createdAt).toLocaleString(locale)}</time>
                    </div>
                    <span className={"inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium " + badgeClass}>
                      {!isTerminalJobStatus(job.status) ? <LoaderCircle className="size-3 animate-spin" aria-hidden="true" /> : null}
                      {studioStatusLabel(job.status, dictionary)}
                    </span>
                  </button>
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
    </aside>
  );
}
