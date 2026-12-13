"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Grid2X2, LoaderCircle, User } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import type { ImageToVideoWorkspaceInterfaceDictionary, Locale } from "@markless/shared/src/i18n/types";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { IMAGE_TO_VIDEO_FEATURE_KEY, jobInputImageUrl } from "@/components/image-to-video/lib/image-to-video-api";
import { WorkspaceDemoVideoPlayer } from "@/components/workspace/workspace-demo-video-player";
import { WorkspaceImageLightbox } from "@/components/workspace/workspace-image-lightbox";
import { WorkspaceVideoModal } from "@/components/workspace/workspace-video-modal";
import { WorkspaceVideoTaskCard } from "@/components/workspace/workspace-video-task-card";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import type { ImageToVideoGeneratorController } from "./use-image-to-video-generator";

const PAGE_SIZE = 5;
const MAX_DISPLAY = 15;

interface ImageToVideoTasksPanelProps {
  iface: ImageToVideoWorkspaceInterfaceDictionary;
  locale: Locale;
  controller: ImageToVideoGeneratorController;
}

function modelLabelFor(slug: string | undefined, models: ImageToVideoGeneratorController["modelFamilies"]): string | null {
  if (!slug) return null;
  const family = models.find((item) => item.versions.some((version) => version.slug === slug));
  const version = family?.versions.find((item) => item.slug === slug);
  if (!family || !version) return null;
  return version.name.includes(family.name) ? version.name : `${family.name} ${version.name}`;
}

/**
 * Image to Video 右侧任务面板。结构取自 zeovid `TasksPanel`：
 * 未登录展示演示视频；已登录为「Record + My Creations」导航 + 任务卡列表（5 条一批、最多 15 条）。
 */
export function ImageToVideoTasksPanel({ iface, locale, controller }: ImageToVideoTasksPanelProps) {
  const { authenticated, isFetched, phase, job, activeVersion, modelFamilies, prompt, durationLabel, aspectRatio, prefillFromJob } =
    controller;
  const card = iface.tasksPanel.card;
  const creationsHref = buildWorkspacePath("/creations", locale);

  const [jobs, setJobs] = useState<WorkspaceJobRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);
  const [modalJob, setModalJob] = useState<WorkspaceJobRow | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const startedAtRef = useRef<Record<string, string>>({});

  const refreshJobs = useCallback(async () => {
    if (!authenticated) {
      setJobs([]);
      return;
    }
    setLoading(true);
    try {
      const response = await apiFetch("/api/ai/jobs", { cache: "no-store" });
      const payload = await response.json();
      const list = (payload?.jobs as WorkspaceJobRow[] | undefined) ?? [];
      setJobs(list.filter((item) => item.featureKey === IMAGE_TO_VIDEO_FEATURE_KEY));
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    if (!isFetched) return;
    void refreshJobs();
  }, [isFetched, authenticated, refreshJobs]);

  const activeJobId = job?.id ?? null;
  useEffect(() => {
    if (activeJobId && (phase === "running" || phase === "done" || phase === "failed")) void refreshJobs();
  }, [phase, activeJobId, refreshJobs]);

  const rows = useMemo(() => {
    const list = jobs.map((row) => (row.id === job?.id ? { ...row, status: job.status } : row));
    if (job && !list.some((row) => row.id === job.id)) {
      startedAtRef.current[job.id] ??= new Date().toISOString();
      const options: Record<string, string | number | boolean> = {};
      if (durationLabel) options.duration = Number.parseInt(durationLabel, 10) || 5;
      if (aspectRatio) options.aspect_ratio = aspectRatio;
      list.unshift({
        id: job.id,
        featureKey: IMAGE_TO_VIDEO_FEATURE_KEY,
        status: job.status,
        createdAt: startedAtRef.current[job.id],
        input: { prompt, variantSlug: activeVersion?.version.slug, options },
      });
    }
    return list;
  }, [jobs, job, prompt, durationLabel, aspectRatio, activeVersion]);

  const visible = rows.slice(0, displayCount);
  const canLoadMore = displayCount < Math.min(rows.length, MAX_DISPLAY);
  const showViewAll = rows.length >= MAX_DISPLAY && !canLoadMore;

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      if (!node) return;
      observerRef.current = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setDisplayCount((count) => Math.min(count + PAGE_SIZE, MAX_DISPLAY));
        },
        { root: scrollRef.current, rootMargin: "200px", threshold: 0 },
      );
      observerRef.current.observe(node);
    },
    [],
  );

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const demoVideo = activeVersion?.family.previewVideo;

  if (!authenticated) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center overflow-hidden">
        {demoVideo?.src ? (
          <WorkspaceDemoVideoPlayer videoUrl={demoVideo.src} posterUrl={demoVideo.poster} label={iface.tasksPanel.title} />
        ) : (
          <>
            <p className="max-w-sm px-4 text-center text-sm text-neutral-400">{iface.tasksPanel.demoEmpty}</p>
            <p className="mt-6 max-w-sm px-4 text-center text-xs text-neutral-400">{iface.tasksPanel.signInHint}</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 shrink-0 pr-4">
        <div className="flex items-center justify-between border-b border-neutral-800/50 pb-4">
          <div className="flex cursor-default select-none items-center rounded-lg border border-neutral-700 px-3 py-1.5 text-sm font-medium text-neutral-300">
            <span>{iface.tasksPanel.record}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={creationsHref}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-700 px-3 py-1.5 text-sm font-medium text-neutral-400 outline-none transition-all hover:bg-neutral-800 hover:text-neutral-200 focus:ring-0"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{iface.tasksPanel.myCreations}</span>
            </Link>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-4"
      >
        {loading && rows.length === 0 ? (
          <p className="flex items-center justify-center gap-2 px-6 py-20 text-sm text-neutral-400">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          </p>
        ) : rows.length === 0 ? (
          <p className="px-6 py-20 text-center text-sm text-neutral-400">{iface.tasksPanel.emptyHistory}</p>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-500">
            {visible.map((row) => (
              <WorkspaceVideoTaskCard
                key={row.id}
                job={row}
                copy={card}
                modelLabel={modelLabelFor(row.input?.variantSlug, modelFamilies)}
                inputImageUrl={row.input?.imageKeys?.length ? jobInputImageUrl(row.id) : null}
                onReprompt={(target) => void prefillFromJob(target)}
                onOpen={setModalJob}
                onOpenSource={setSourceUrl}
              />
            ))}

            {canLoadMore ? (
              <div ref={sentinelRef} className="flex items-center justify-center py-4">
                <span className="sr-only">{iface.tasksPanel.loadingMore}</span>
              </div>
            ) : null}

            {showViewAll ? (
              <div className="flex justify-center pb-12 pt-8">
                <Link
                  href={creationsHref}
                  className="group relative flex cursor-pointer items-center gap-5 rounded-full border border-white/15 bg-white/[0.04] px-10 py-5 shadow-2xl backdrop-blur-md transition-all hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.98]"
                >
                  <Grid2X2 className="relative z-10 h-5 w-5 text-indigo-400 transition-transform group-hover:scale-110" aria-hidden="true" />
                  <span className="relative z-10 whitespace-nowrap text-[16px] font-bold text-white/90 group-hover:text-white">
                    {iface.tasksPanel.viewAll}
                  </span>
                  <div className="relative z-10 h-5 w-px bg-white/10" />
                  <ArrowRight className="relative z-10 h-5 w-5 text-neutral-400 transition-all group-hover:translate-x-1 group-hover:text-white" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <WorkspaceVideoModal
        job={modalJob}
        open={modalJob !== null}
        onOpenChange={(open) => {
          if (!open) setModalJob(null);
        }}
        copy={card}
        modelLabel={modelLabelFor(modalJob?.input?.variantSlug, modelFamilies)}
      />
      <WorkspaceImageLightbox
        isOpen={sourceUrl !== null}
        onClose={() => setSourceUrl(null)}
        imageUrl={sourceUrl ?? ""}
        alt={card.sourceAlt}
        title={iface.upload.lightboxTitle}
        closeLabel={iface.upload.closeLightbox}
      />
    </div>
  );
}
