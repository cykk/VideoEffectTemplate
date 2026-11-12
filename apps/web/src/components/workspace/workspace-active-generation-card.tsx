"use client";

import { Download, LoaderCircle, RefreshCw } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";

type GeneratorProgressCopy = {
  title: string;
  description: string;
  tip: string;
};

type GeneratorResultCopy = {
  title: string;
  videoLabel: string;
  save: string;
  download: string;
  saving: string;
  iosHint: string;
};

type GeneratorCtaCopy = {
  makeAnother: string;
};

interface WorkspaceActiveGenerationCardProps {
  phase: "submitting" | "running" | "done" | "failed";
  progressCopy: GeneratorProgressCopy;
  resultCopy: GeneratorResultCopy;
  failedTitle?: string;
  failedDescription?: string;
  ctaCopy: GeneratorCtaCopy;
  videoUrl: string | null;
  videoClassName?: string;
  saving: boolean;
  notice: string | null;
  isIos: boolean;
  onSave: () => void;
  onMakeAnother: () => void;
}

export function WorkspaceActiveGenerationCard({
  phase,
  progressCopy,
  resultCopy,
  failedTitle,
  failedDescription,
  ctaCopy,
  videoUrl,
  videoClassName = "aspect-video w-full max-w-md rounded-xl bg-black object-contain",
  saving,
  notice,
  isIos,
  onSave,
  onMakeAnother,
}: WorkspaceActiveGenerationCardProps) {
  if (phase === "submitting" || phase === "running") {
    return (
      <div className="space-y-3 rounded-2xl border border-neutral-700 bg-elevated p-4">
        <div className="flex items-center gap-2">
          <LoaderCircle className="size-4 animate-spin text-platform-cta" aria-hidden="true" />
          <p className="text-base font-semibold text-neutral-50">{progressCopy.title}</p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-neutral-800" role="presentation">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-platform-cta" />
        </div>
        <p className="text-sm text-neutral-400">{progressCopy.description}</p>
        <p className="text-xs text-neutral-400">{progressCopy.tip}</p>
      </div>
    );
  }

  if (phase === "done" && videoUrl) {
    return (
      <div className="space-y-3 rounded-2xl border border-neutral-700 bg-elevated p-4">
        <h4 className="text-base font-semibold text-neutral-50">{resultCopy.title}</h4>
        <video
          src={videoUrl}
          controls
          playsInline
          loop
          preload="metadata"
          className={videoClassName}
          aria-label={resultCopy.videoLabel}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-platform-cta px-4 text-sm font-semibold text-platform-cta-foreground hover:bg-platform-cta-hover disabled:opacity-60"
          >
            {saving ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            {saving ? resultCopy.saving : isIos ? resultCopy.save : resultCopy.download}
          </button>
          <button
            type="button"
            onClick={onMakeAnother}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-neutral-600 px-4 text-sm font-medium text-neutral-200 hover:bg-neutral-800"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {ctaCopy.makeAnother}
          </button>
        </div>
        {isIos ? <p className="text-xs text-neutral-400">{resultCopy.iosHint}</p> : null}
        {notice ? <p className="text-xs text-amber-400">{notice}</p> : null}
      </div>
    );
  }

  if (phase === "failed" && (failedTitle || failedDescription)) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-4">
        {failedTitle ? <p className="text-sm font-semibold text-red-200">{failedTitle}</p> : null}
        {failedDescription ? (
          <p className={cn("text-sm text-red-300/90", failedTitle && "mt-1")}>{failedDescription}</p>
        ) : null}
      </div>
    );
  }

  return null;
}
