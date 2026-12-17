"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Download, Pencil, RefreshCcw, ZoomIn, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import type { ImageToVideoTaskCardDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { fetchPlaybackUrl, videoDownloadUrl } from "@/lib/ai-jobs-client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { WorkspaceJobRow } from "./workspace-job-types";
import { isTerminalJobStatus } from "./workspace-job-types";

const HOVER_PREVIEW_DELAY_MS = 500;
const PREVIEW_START_SECONDS = 0.1;

interface WorkspaceVideoTaskCardProps {
  job: WorkspaceJobRow;
  copy: ImageToVideoTaskCardDictionary;
  mediaCopy: WorkspaceStudioDictionary["tasks"]["media"];
  mediaType: "image" | "video";
  toolLabel: string;
  statusLabel: string;
  modelLabel: string | null;
  inputImageUrl: string | null;
  inputVideoUrl: string | null;
  canReprompt: boolean;
  onReprompt: (job: WorkspaceJobRow) => void;
  onOpen: (job: WorkspaceJobRow, outputUrl: string) => void;
  onOpenSource: (url: string) => void;
  onOpenSourceVideo: (url: string) => void;
}

function formatTime(value: string): string {
  const date = new Date(value);
  const pad = (input: number) => String(input).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * 工作台视频任务卡。版式与交互取自 zeovid `task-card.tsx`：
 * 头部信息条、16:9 预览（悬停播放）、生成中计时 + 进度条、失败重试、
 * Reprompt、原图缩略图与可展开/复制的提示词。
 */
export function WorkspaceVideoTaskCard({
  job,
  copy,
  mediaCopy,
  mediaType,
  toolLabel,
  statusLabel,
  modelLabel,
  inputImageUrl,
  inputVideoUrl,
  canReprompt,
  onReprompt,
  onOpen,
  onOpenSource,
  onOpenSourceVideo,
}: WorkspaceVideoTaskCardProps) {
  const running = !isTerminalJobStatus(job.status);
  const succeeded = job.status === "succeeded";
  const failed = job.status === "failed" || job.status === "canceled";
  const prompt = job.input?.prompt?.trim() ?? "";

  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [isHoverPlaying, setIsHoverPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [promptClamped, setPromptClamped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sourceFailed, setSourceFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const promptRef = useRef<HTMLParagraphElement>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!succeeded) return;
    let active = true;
    void fetchPlaybackUrl(job.id).then((url) => {
      if (active) setPlaybackUrl(url);
    });
    return () => {
      active = false;
    };
  }, [succeeded, job.id]);

  useEffect(() => {
    if (!running) return;
    const created = new Date(job.createdAt).getTime();
    const tick = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - created) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [running, job.createdAt]);

  useEffect(() => {
    if (!running) {
      setDisplayProgress(succeeded ? 100 : 0);
      return;
    }
    const timer = window.setInterval(() => {
      setDisplayProgress((prev) => {
        const increment =
          prev < 30 ? Math.random() * 1.5 + 0.5 : prev < 60 ? Math.random() * 0.8 + 0.2 : prev < 85 ? Math.random() * 0.4 + 0.1 : Math.random() * 0.1 + 0.05;
        return Math.min(prev + increment, 95);
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, succeeded]);

  useEffect(() => {
    const check = () => {
      if (promptRef.current) setPromptClamped(promptRef.current.scrollHeight > promptRef.current.clientHeight);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [prompt]);

  useEffect(
    () => () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    },
    [],
  );

  const startPreview = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      video.currentTime = PREVIEW_START_SECONDS;
    } catch {
      /* 元数据未就绪时忽略 */
    }
    setIsHoverPlaying(true);
    await video.play().catch(() => undefined);
  };

  const handleMouseEnter = () => {
    if (mediaType !== "video" || !succeeded || !playbackUrl) return;
    hoverTimerRef.current = setTimeout(() => void startPreview(), HOVER_PREVIEW_DELAY_MS);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      try {
        video.currentTime = PREVIEW_START_SECONDS;
      } catch {
        /* 忽略 */
      }
    }
    setIsHoverPlaying(false);
  };

  const handleCopy = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      toast.success(copy.copied, { duration: 2000 });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(copy.copyFailed);
    }
  };

  const showSourceImage = Boolean(inputImageUrl) && !sourceFailed;
  const showSourceVideo = Boolean(inputVideoUrl);

  return (
    <div className="group/card w-full overflow-hidden rounded-xl border border-white/[0.05] bg-elevated shadow-xl">
      <div className="flex items-center gap-2 border-b border-neutral-700/30 px-6 py-4">
        <span className="text-[15px] font-bold tracking-tight text-white">{copy.brandName}</span>
        <span className="mx-0.5 text-neutral-700" aria-hidden="true">
          |
        </span>
        <div className="rounded-[4px] border border-white/10 bg-white/[0.02] px-2 py-0.5">
          <span className="whitespace-nowrap text-xs text-neutral-400">{toolLabel}</span>
        </div>
        {modelLabel ? (
          <div className="rounded-[4px] border border-white/10 bg-white/[0.02] px-2 py-0.5">
            <span className="whitespace-nowrap text-xs text-neutral-400">{modelLabel}</span>
          </div>
        ) : null}
        <time className="ml-1 whitespace-nowrap text-xs text-neutral-400" dateTime={job.createdAt}>
          {formatTime(job.createdAt)}
        </time>
      </div>

      <div className="relative pb-0 pl-6 pr-6 pt-5">
        <div
          className={cn(
            "group/video relative w-full overflow-hidden rounded-xl border border-white/5 bg-black/40 shadow-inner",
            succeeded && playbackUrl && "cursor-pointer",
          )}
          style={{ aspectRatio: "16/9" }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={() => {
            if (succeeded && playbackUrl) onOpen(job, playbackUrl);
          }}
        >
          <div className="relative h-full w-full overflow-hidden bg-neutral-900">
            {inputImageUrl && !sourceFailed && !(succeeded && playbackUrl) ? (
              <div className="absolute inset-0 z-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={inputImageUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-40 blur-2xl"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={inputImageUrl} alt={copy.sourceAlt} className="absolute inset-0 size-full object-contain opacity-70" />
              </div>
            ) : null}

            {succeeded && playbackUrl && mediaType === "video" ? (
              <div className="absolute inset-0 z-10">
                <video
                  ref={videoRef}
                  src={`${playbackUrl}#t=${PREVIEW_START_SECONDS}`}
                  preload="metadata"
                  loop
                  muted
                  playsInline
                  aria-label={copy.previewAlt}
                  className={cn("size-full bg-transparent object-contain transition-opacity duration-500", isHoverPlaying ? "opacity-100" : "opacity-95")}
                />
              </div>
            ) : null}

            {succeeded && playbackUrl && mediaType === "image" ? (
              <div className="absolute inset-0 z-10 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={playbackUrl} alt={mediaCopy.imagePreviewAlt} loading="lazy"
                  className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-2xl" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={playbackUrl} alt={mediaCopy.imagePreviewAlt} loading="lazy"
                  className="absolute inset-0 size-full object-contain" />
              </div>
            ) : null}

            {running || failed ? <div className="pointer-events-none absolute inset-0 z-30 bg-white/5" /> : null}

            {running ? (
              <>
                <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/10 backdrop-blur-[1px]">
                  <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-4 py-2 shadow-xl backdrop-blur-md animate-in fade-in zoom-in duration-300">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-400" aria-hidden="true" />
                    <span className="text-[13px] font-medium text-white/90">
                      {statusLabel}{" "}
                      <span className="ml-1 font-mono text-[11px] text-white/50">
                        {copy.elapsed.replace("{seconds}", String(elapsedSeconds))}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 right-0 z-40 h-[3px] bg-white/10">
                  <div
                    className="h-full animate-pulse bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 transition-all duration-300 ease-out"
                    style={{ width: `${displayProgress}%` }}
                  />
                </div>
              </>
            ) : null}

            {failed ? (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/40 p-4 text-center backdrop-blur-[2px]">
                <div className="flex flex-col items-center animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <h3 className="mb-4 text-[13px] font-medium text-white drop-shadow-md">{copy.failed}</h3>
                  {canReprompt ? <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onReprompt(job);
                    }}
                    className="group/retry flex cursor-pointer items-center gap-2 rounded-xl bg-neutral-300 px-5 py-2.5 text-[12px] font-bold text-neutral-950 shadow-xl transition-all hover:bg-cyan-500 hover:text-neutral-950 active:scale-95"
                  >
                    <RefreshCcw className="h-3.5 w-3.5 transition-transform duration-500 group-hover/retry:rotate-180" aria-hidden="true" />
                    {copy.retry}
                  </button> : null}
                </div>
              </div>
            ) : null}
          </div>

          {succeeded && playbackUrl ? (
            <div className="absolute right-3 top-3 z-30 flex -translate-y-1 items-center gap-2 opacity-0 transition-all duration-300 group-hover/video:translate-y-0 group-hover/video:opacity-100">
              <a
                href={videoDownloadUrl(job.id)}
                onClick={(event) => event.stopPropagation()}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-black/40 shadow-lg backdrop-blur-md transition-all hover:scale-110 hover:bg-black/60 active:scale-95"
                title={copy.download}
                aria-label={copy.download}
              >
                <Download className="h-3.5 w-3.5 text-white/90" aria-hidden="true" />
              </a>
            </div>
          ) : null}
        </div>
      </div>

      {!running && canReprompt ? (
        <div className="group/workflow flex items-center gap-3 px-6 pb-4 pt-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onReprompt(job)}
                aria-label={copy.reprompt}
                className="group/btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/[0.1] shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 hover:bg-white/[0.15] hover:shadow-lg active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5 text-neutral-400 transition-all duration-300 group-hover/btn:text-platform-cta" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              sideOffset={8}
              className="rounded-lg border border-white/10 bg-elevated px-3 py-1.5 text-neutral-400 shadow-xl"
            >
              <p className="text-[12px] font-medium">{copy.reprompt}</p>
            </TooltipContent>
          </Tooltip>
        </div>
      ) : null}

      <div className="flex gap-4 border-t border-neutral-700/30 px-6 pb-6 pt-3">
        {showSourceImage && inputImageUrl ? (
          <div className="flex-shrink-0">
            <button
              type="button"
              onClick={() => onOpenSource(inputImageUrl)}
              className="group/thumb relative cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-neutral-950 shadow-lg ring-1 ring-white/5 transition-all duration-300 active:scale-95"
              style={{ width: "52px", height: "52px" }}
              aria-label={copy.sourceAlt}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={inputImageUrl}
                alt={copy.sourceAlt}
                className="size-full object-cover transition-all duration-500 group-hover/thumb:scale-110 group-hover/thumb:brightness-110"
                onError={() => setSourceFailed(true)}
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover/thumb:opacity-100">
                <ZoomIn className="h-4 w-4 text-white drop-shadow-md" aria-hidden="true" />
              </div>
            </button>
          </div>
        ) : null}

        {showSourceVideo && inputVideoUrl ? (
          <div className="flex-shrink-0">
            <button type="button" onClick={() => onOpenSourceVideo(inputVideoUrl)}
              className="group/source relative size-[52px] cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-neutral-950 shadow-lg ring-1 ring-white/5 transition-all active:scale-95"
              aria-label={mediaCopy.sourceVideoTitle}>
              <video src={inputVideoUrl} muted playsInline preload="metadata" aria-hidden="true" className="size-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-[9px] font-semibold text-white">{copy.sourceAlt}</span>
            </button>
          </div>
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="group/prompt relative">
            <p
              ref={promptRef}
              className={cn("break-words pr-8 text-xs leading-relaxed text-neutral-400", !promptExpanded && "line-clamp-2")}
            >
              {prompt || copy.noPrompt}
            </p>
            {prompt ? (
              <button
                type="button"
                onClick={handleCopy}
                aria-label={copy.copyPrompt}
                className={cn(
                  "absolute right-0 top-0 cursor-pointer rounded-md p-1.5 text-neutral-400 opacity-0 transition-all duration-300 hover:bg-white/10 hover:text-white group-hover/prompt:opacity-100",
                  copied && "text-green-500 opacity-100",
                )}
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            ) : null}
            {promptClamped || promptExpanded ? (
              <button
                type="button"
                onClick={() => setPromptExpanded((value) => !value)}
                className="group/more mt-2 flex cursor-pointer items-center gap-1 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
              >
                {promptExpanded ? (
                  <>
                    {copy.showLess}{" "}
                    <ChevronUp className="h-3 w-3 transition-transform group-hover/more:-translate-y-0.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    {copy.showMore}{" "}
                    <ChevronDown className="h-3 w-3 transition-transform group-hover/more:translate-y-0.5" aria-hidden="true" />
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
