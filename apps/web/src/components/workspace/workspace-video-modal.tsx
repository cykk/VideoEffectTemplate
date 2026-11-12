"use client";

import { useEffect, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import type { ImageToVideoTaskCardDictionary } from "@markless/shared/src/i18n/types";
import { fetchPlaybackUrl, videoDownloadUrl } from "@/components/home/raindance/lib/raindance-api";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { WorkspaceJobRow } from "./workspace-job-types";

interface WorkspaceVideoModalProps {
  job: WorkspaceJobRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copy: ImageToVideoTaskCardDictionary;
  modelLabel: string | null;
}

/** 任务详情播放弹窗：视频、提示词与基础参数、下载。 */
export function WorkspaceVideoModal({ job, open, onOpenChange, copy, modelLabel }: WorkspaceVideoModalProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !job) {
      setUrl(null);
      return;
    }
    let active = true;
    void fetchPlaybackUrl(job.id).then((value) => {
      if (active) setUrl(value);
    });
    return () => {
      active = false;
    };
  }, [open, job]);

  if (!job) return null;
  const options = job.input?.options;
  const duration = typeof options?.duration !== "undefined" ? `${options.duration}s` : null;
  const ratio = typeof options?.aspect_ratio === "string" ? options.aspect_ratio : null;
  const specs: Array<{ label: string; value: string }> = [];
  if (modelLabel) specs.push({ label: copy.modalModel, value: modelLabel });
  if (duration) specs.push({ label: copy.modalDuration, value: duration });
  if (ratio) specs.push({ label: copy.modalAspectRatio, value: ratio });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-4 overflow-y-auto border-white/10 bg-neutral-900 p-5 text-neutral-50 sm:max-w-3xl">
        <DialogTitle className="text-lg font-semibold text-neutral-50">{copy.modalTitle}</DialogTitle>
        <DialogDescription className="sr-only">{copy.modalTitle}</DialogDescription>
        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-xl bg-black">
          {url ? (
            <video src={url} controls autoPlay playsInline loop className="max-h-[60vh] w-full object-contain" aria-label={copy.previewAlt} />
          ) : (
            <LoaderCircle className="size-8 animate-spin text-white/30" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-3">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-neutral-200">{copy.modalPrompt}</h3>
            <p className="break-words text-sm leading-relaxed text-neutral-400">{job.input?.prompt?.trim() || copy.noPrompt}</p>
          </div>
          {specs.length > 0 ? (
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutral-400">
              {specs.map((item) => (
                <div key={item.label} className="flex gap-1.5">
                  <dt>{item.label}</dt>
                  <dd className="font-medium text-neutral-200">{item.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <a
            href={videoDownloadUrl(job.id)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-cta px-4 text-sm font-semibold text-cta-foreground transition-colors hover:bg-cta-hover"
          >
            <Download className="size-4" aria-hidden="true" />
            {copy.download}
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
