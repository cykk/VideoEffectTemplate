"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Download, Heart, LoaderCircle, MoreVertical, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ImageToVideoTaskCardDictionary, Locale, WorkspaceCreationsDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { fetchPlaybackUrl, videoDownloadUrl } from "@/lib/ai-jobs-client";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { WorkspaceJobRow } from "./workspace-job-types";
import { isTerminalJobStatus } from "./workspace-job-types";

const PREVIEW_DELAY_MS = 500;

interface WorkspaceCreationCardProps {
  job: WorkspaceJobRow;
  mediaType: "image" | "video";
  locale: Locale;
  featureLabel: string;
  statusLabel: string;
  cardCopy: ImageToVideoTaskCardDictionary;
  creationsCopy: WorkspaceCreationsDictionary;
  mediaCopy: WorkspaceStudioDictionary["tasks"]["media"];
  selectionMode: boolean;
  selected: boolean;
  canReprompt: boolean;
  onSelect: () => void;
  onOpen: (job: WorkspaceJobRow, url: string) => void;
  onFavorite: (job: WorkspaceJobRow, favorite: boolean) => void;
  onDelete: (job: WorkspaceJobRow) => void;
  onReprompt: (job: WorkspaceJobRow) => void;
  onOpenSourceImage: (url: string) => void;
  onOpenSourceVideo: (url: string) => void;
}

function formatCreatedAt(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    .format(new Date(value));
}

export function WorkspaceCreationCard({
  job, mediaType, locale, featureLabel, statusLabel, cardCopy, creationsCopy, mediaCopy,
  selectionMode, selected, canReprompt, onSelect, onOpen, onFavorite, onDelete, onReprompt,
  onOpenSourceImage, onOpenSourceVideo,
}: WorkspaceCreationCardProps) {
  const isRunning = !isTerminalJobStatus(job.status);
  const isSucceeded = job.status === "succeeded" && job.output?.kind === "asset";
  const isFailed = job.status === "failed" || job.status === "canceled";
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [sourceImageFailed, setSourceImageFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [progress, setProgress] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const prompt = job.input?.prompt?.trim() ?? "";
  const sourceImageUrl = job.sourceImageUrl ?? null;
  const sourceVideoUrl = job.sourceVideoUrl ?? null;
  const modelLabel = job.modelLabel ?? job.input?.variantSlug?.split("/").at(-1)?.replace(/[-_]+/g, " ") ?? null;

  useEffect(() => {
    if (!isSucceeded) {
      setMediaUrl(null);
      return;
    }
    if (job.previewUrl) {
      setMediaUrl(job.previewUrl);
      return;
    }
    let active = true;
    void fetchPlaybackUrl(job.id).then((url) => { if (active) setMediaUrl(url); });
    return () => { active = false; };
  }, [isSucceeded, job.id, job.previewUrl]);

  useEffect(() => {
    if (!isRunning) return;
    const createdAt = new Date(job.createdAt).getTime();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - createdAt) / 1000)));
      setProgress((current) => Math.min(current + (current < 65 ? 1.2 : 0.25), 95));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, job.createdAt]);

  useEffect(() => {
    if (hovered && mediaType === "video" && isSucceeded && mediaUrl) {
      const timer = window.setTimeout(() => { void videoRef.current?.play().catch(() => undefined); }, PREVIEW_DELAY_MS);
      return () => window.clearTimeout(timer);
    }
    videoRef.current?.pause();
  }, [hovered, isSucceeded, mediaType, mediaUrl]);

  async function copyPrompt() {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      toast.success(cardCopy.copied, { duration: 2000 });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(cardCopy.copyFailed);
    }
  }

  const activateCard = () => {
    if (selectionMode) {
      onSelect();
    } else if (isSucceeded && mediaUrl) {
      onOpen(job, mediaUrl);
    }
  };

  return (
    <article
      className={cn(
        "group relative mb-5 overflow-hidden rounded-2xl border border-white/[0.06] bg-neutral-900 shadow-xl transition-all duration-300",
        selectionMode && "cursor-pointer hover:scale-[0.985] active:scale-[0.97]",
        selected && "border-indigo-400/70 ring-2 ring-indigo-400/25",
      )}
      role={selectionMode || isSucceeded ? "button" : undefined}
      tabIndex={selectionMode || isSucceeded ? 0 : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={activateCard}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if ((selectionMode || isSucceeded) && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          activateCard();
        }
      }}
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-white/[0.06] px-4 py-3">
        {selectionMode ? (
          <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-indigo-500 bg-indigo-500" : "border-white/40 bg-black/30")} aria-hidden="true">
            {selected ? <Check className="size-3.5 text-white" /> : null}
          </span>
        ) : null}
        <span className="truncate text-sm font-bold text-white">{cardCopy.brandName}</span>
        <span className="text-neutral-700" aria-hidden="true">|</span>
        <span className="truncate rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[11px] text-neutral-400">{featureLabel}</span>
        {modelLabel ? <span className="hidden max-w-28 truncate rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[11px] text-neutral-400 sm:inline">{modelLabel}</span> : null}
        <time className="ml-auto shrink-0 text-[11px] text-neutral-500" dateTime={job.createdAt}>{formatCreatedAt(job.createdAt, locale)}</time>
      </header>

      <div className="relative cursor-pointer overflow-hidden bg-neutral-950" onClick={(event) => { event.stopPropagation(); activateCard(); }}>
        {isSucceeded && mediaUrl ? (
          mediaType === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl} alt={creationsCopy.imagePreviewAlt} loading="lazy" className="block h-auto w-full object-contain" />
          ) : (
            <video ref={videoRef} src={mediaUrl} muted loop playsInline preload="metadata" aria-label={cardCopy.previewAlt}
              className="block aspect-video w-full bg-neutral-950 object-contain" />
          )
        ) : mediaType === "video" && sourceVideoUrl && !sourceImageFailed ? (
          <video src={sourceVideoUrl} muted playsInline preload="metadata" aria-label={cardCopy.sourceAlt}
            className="block aspect-video w-full bg-neutral-950 object-contain" />
        ) : mediaType === "image" && sourceImageUrl && !sourceImageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sourceImageUrl} alt={cardCopy.sourceAlt} loading="lazy" onError={() => setSourceImageFailed(true)} className="block h-auto w-full object-contain" />
        ) : (
          <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950">
            {isRunning ? <LoaderCircle className="size-8 animate-spin text-indigo-400" aria-hidden="true" /> : null}
          </div>
        )}

        {!isRunning && !isFailed && isSucceeded ? (
          <div className="absolute inset-x-0 top-0 flex translate-y-[-4px] items-center justify-end gap-2 bg-gradient-to-b from-black/60 to-transparent p-3 opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100">
            {!selectionMode ? <>
              <a href={videoDownloadUrl(job.id)} onClick={(event) => event.stopPropagation()} aria-label={creationsCopy.download}
                className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-white/90 backdrop-blur hover:bg-black/70">
                <Download className="size-3.5" aria-hidden="true" />
              </a>
              <button type="button" onClick={(event) => { event.stopPropagation(); onFavorite(job, !job.isFavorited); }}
                aria-label={job.isFavorited ? creationsCopy.removeFromFavorites : creationsCopy.addToFavorites}
                className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-white/90 backdrop-blur hover:bg-black/70">
                <Heart className={cn("size-3.5", job.isFavorited && "fill-rose-500 text-rose-500")} aria-hidden="true" />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" onClick={(event) => event.stopPropagation()} aria-label={creationsCopy.delete}
                    className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-white/90 backdrop-blur hover:bg-black/70">
                    <MoreVertical className="size-3.5" aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="border-white/10 bg-neutral-900 text-neutral-200">
                  <DropdownMenuItem className="cursor-pointer text-red-300 focus:text-red-200" onSelect={() => setDeleteOpen(true)}>
                    <Trash2 className="mr-2 size-3.5" aria-hidden="true" />{creationsCopy.delete}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </> : null}
          </div>
        ) : null}

        {isRunning ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 p-4 text-center backdrop-blur-[2px]">
            <LoaderCircle className="mb-2 size-7 animate-spin text-indigo-400" aria-hidden="true" />
            <p className="text-xs font-semibold text-white">{statusLabel}</p>
            <p className="mt-1 font-mono text-[11px] text-white/60">{cardCopy.elapsed.replace("{seconds}", String(elapsedSeconds))}</p>
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div className="h-full bg-indigo-500 transition-[width]" style={{ width: `${progress}%` }} /></div>
          </div>
        ) : null}

        {isFailed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-red-950/70 via-neutral-950/60 to-indigo-950/70 p-4 text-center backdrop-blur-sm">
            <p className="mb-3 text-sm font-semibold text-white">{cardCopy.failed}</p>
            {canReprompt ? <button type="button" onClick={(event) => { event.stopPropagation(); onReprompt(job); }}
              className="inline-flex items-center gap-2 rounded-xl bg-neutral-200 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-white">
              <RefreshCw className="size-3.5" aria-hidden="true" />{cardCopy.retry}
            </button> : null}
          </div>
        ) : null}

        {!selectionMode && isSucceeded && canReprompt ? (
          <button type="button" onClick={(event) => { event.stopPropagation(); onReprompt(job); }}
            className="absolute bottom-3 left-3 translate-y-2 rounded-lg bg-platform-cta px-3 py-1.5 text-[11px] font-bold text-platform-cta-foreground opacity-0 shadow-lg transition-all hover:bg-platform-cta-hover group-hover:translate-y-0 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5"><Pencil className="size-3" aria-hidden="true" />{mediaType === "video" ? creationsCopy.createSimilarVideo : creationsCopy.createSimilarImage}</span>
          </button>
        ) : null}
      </div>

      {!selectionMode ? (
        <footer className="border-t border-white/[0.06] px-4 py-3">
          <div className="group/prompt relative">
            <p className={cn("break-words pr-8 text-xs leading-relaxed text-neutral-400", !promptExpanded && "line-clamp-2")}>
              {prompt || cardCopy.noPrompt}
            </p>
            {prompt ? <button type="button" onClick={(event) => { event.stopPropagation(); void copyPrompt(); }} aria-label={cardCopy.copyPrompt}
              className={cn("absolute right-0 top-0 rounded p-1 text-neutral-500 opacity-0 transition hover:bg-white/10 hover:text-white group-hover/prompt:opacity-100", copied && "text-emerald-400 opacity-100")}>
              {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            </button> : null}
            {prompt.length > 140 || promptExpanded ? <button type="button" onClick={(event) => { event.stopPropagation(); setPromptExpanded((value) => !value); }}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-200">
              {promptExpanded ? cardCopy.showLess : cardCopy.showMore}
              {promptExpanded ? <ChevronUp className="size-3" aria-hidden="true" /> : <ChevronDown className="size-3" aria-hidden="true" />}
            </button> : null}
          </div>
          {sourceImageUrl ? <button type="button" onClick={(event) => { event.stopPropagation(); onOpenSourceImage(sourceImageUrl); }}
            className="mt-3 flex items-center gap-2 text-[11px] text-neutral-500 hover:text-neutral-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sourceImageUrl} alt="" aria-hidden="true" loading="lazy" className="size-9 rounded-md border border-white/10 object-cover" />{cardCopy.sourceAlt}
          </button> : null}
          {sourceVideoUrl ? <button type="button" onClick={(event) => { event.stopPropagation(); onOpenSourceVideo(sourceVideoUrl); }}
            className="mt-3 flex items-center gap-2 text-[11px] text-neutral-500 hover:text-neutral-200">
            <video src={sourceVideoUrl} muted playsInline preload="metadata" aria-hidden="true" className="size-9 rounded-md border border-white/10 object-cover" />{mediaCopy.sourceVideoTitle}
          </button> : null}
        </footer>
      ) : null}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="border-white/10 bg-neutral-900 text-neutral-100">
          <AlertDialogHeader>
            <AlertDialogTitle>{creationsCopy.deleteConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription className="text-neutral-400">{creationsCopy.deleteConfirm.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{creationsCopy.deleteConfirm.cancel}</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 text-white hover:bg-red-500" onClick={() => onDelete(job)}>
              {creationsCopy.deleteConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
