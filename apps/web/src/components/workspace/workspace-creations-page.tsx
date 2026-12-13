"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import type { Locale, WorkspaceCreationsDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { WorkspaceTaskCard } from "@/components/workspace/workspace-task-card";
import {
  type WorkspaceJobRow,
  type WorkspaceVideoFeatureKey,
  isWorkspaceVideoFeatureKey,
} from "@/components/workspace/workspace-job-types";

type CreationsFilter = "all" | WorkspaceVideoFeatureKey;

interface WorkspaceCreationsPageProps {
  locale: Locale;
  dictionary: WorkspaceCreationsDictionary;
}

export function WorkspaceCreationsPage({ locale, dictionary }: WorkspaceCreationsPageProps) {
  const { data: bootstrap, isFetched } = useUserBootstrap();
  const [jobs, setJobs] = useState<WorkspaceJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<CreationsFilter>("all");

  const raindanceHref = buildWorkspacePath("/raindance", locale);
  const imageToVideoHref = buildWorkspacePath("/image-to-video", locale);
  const musicVideoHref = buildWorkspacePath("/music-video", locale);
  const videoExtendHref = buildWorkspacePath("/video-extend", locale);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const response = await apiFetch("/api/ai/jobs");
      const payload = await response.json();
      const list = (payload?.jobs as WorkspaceJobRow[] | undefined) ?? [];
      setJobs(list.filter((job) => isWorkspaceVideoFeatureKey(job.featureKey)));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isFetched) return;
    if (!bootstrap?.authenticated) {
      setLoading(false);
      setJobs([]);
      return;
    }
    void refresh();
  }, [bootstrap?.authenticated, isFetched, refresh]);

  const statusLabel = (status: string) => {
    if (status === "succeeded") return dictionary.status.succeeded;
    if (status === "failed" || status === "canceled") return dictionary.status.failed;
    return dictionary.status.running;
  };

  const featureLabel = (featureKey: string) => {
    if (featureKey === "image-to-video") return dictionary.featureLabels.imageToVideo;
    if (featureKey === "music-video") return dictionary.featureLabels.musicVideo;
    if (featureKey === "video-extend") return dictionary.featureLabels.videoExtend;
    return dictionary.featureLabels.raindance;
  };

  const filteredJobs = useMemo(() => {
    if (filter === "all") return jobs;
    return jobs.filter((job) => job.featureKey === filter);
  }, [jobs, filter]);

  const filterOptions: Array<{ id: CreationsFilter; label: string }> = [
    { id: "all", label: dictionary.filters.all },
    { id: "raindance", label: dictionary.filters.raindance },
    { id: "image-to-video", label: dictionary.filters.imageToVideo },
    { id: "music-video", label: dictionary.filters.musicVideo },
    { id: "video-extend", label: dictionary.filters.videoExtend },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-50">{dictionary.title}</h1>
      <p className="mt-1 text-sm text-neutral-400">{dictionary.description}</p>

      {bootstrap?.authenticated ? (
        <div
          className="mt-6 flex flex-wrap gap-2"
          role="tablist"
          aria-label={dictionary.filters.all}
        >
          {filterOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={filter === option.id}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                filter === option.id
                  ? "border-indigo-500 bg-indigo-500/10 text-indigo-400"
                  : "border-studio-border text-neutral-400 hover:border-indigo-500/40 hover:text-neutral-200",
              )}
              onClick={() => setFilter(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-neutral-400">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        </p>
      ) : !bootstrap?.authenticated ? (
        <p className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-sm text-neutral-400">
          <Link href={raindanceHref} className="font-medium text-platform-link underline-offset-2 hover:underline">
            {dictionary.actions.openRaindance}
          </Link>
          <Link
            href={imageToVideoHref}
            className="font-medium text-platform-link underline-offset-2 hover:underline"
          >
            {dictionary.actions.openImageToVideo}
          </Link>
          <Link href={musicVideoHref} className="font-medium text-platform-link underline-offset-2 hover:underline">
            {dictionary.actions.openMusicVideo}
          </Link>
          <Link href={videoExtendHref} className="font-medium text-platform-link underline-offset-2 hover:underline">
            {dictionary.actions.openVideoExtend}
          </Link>
        </p>
      ) : error ? (
        <button
          type="button"
          className="mt-8 cursor-pointer text-sm font-medium text-platform-link"
          onClick={() => void refresh()}
        >
          {dictionary.loadError} {dictionary.retry}
        </button>
      ) : filteredJobs.length === 0 ? (
        <p className="mt-8 text-sm text-neutral-400">
          {dictionary.empty}{" "}
          <Link href={raindanceHref} className="font-medium text-platform-link underline-offset-2 hover:underline">
            {dictionary.actions.openRaindance}
          </Link>
          {" · "}
          <Link href={imageToVideoHref} className="font-medium text-platform-link underline-offset-2 hover:underline">
            {dictionary.actions.openImageToVideo}
          </Link>
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {filteredJobs.map((job) => (
            <li key={job.id}>
              <WorkspaceTaskCard
                job={job}
                featureLabel={featureLabel(job.featureKey)}
                statusLabel={statusLabel(job.status)}
                downloadLabel={dictionary.actions.download}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
