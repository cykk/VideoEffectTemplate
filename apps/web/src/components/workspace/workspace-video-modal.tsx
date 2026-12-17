"use client";

import { useEffect, useState } from "react";
import { Download, LoaderCircle, Trash2 } from "lucide-react";
import type { ImageToVideoTaskCardDictionary, WorkspaceCreationsDictionary } from "@markless/shared/src/i18n/types";
import { fetchPlaybackUrl, videoDownloadUrl } from "@/lib/ai-jobs-client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { WorkspaceJobRow } from "./workspace-job-types";

interface WorkspaceVideoModalProps {
  job: WorkspaceJobRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copy: ImageToVideoTaskCardDictionary;
  modelLabel: string | null;
  directVideoUrl?: string | null;
  title?: string;
  deleteCopy?: WorkspaceCreationsDictionary["deleteConfirm"];
  onDelete?: (job: WorkspaceJobRow) => void;
}

/** 任务详情播放弹窗：视频、提示词与基础参数、下载。 */
export function WorkspaceVideoModal({ job, open, onOpenChange, copy, modelLabel, directVideoUrl, title, deleteCopy, onDelete }: WorkspaceVideoModalProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!open || (!job && !directVideoUrl)) {
      setUrl(null);
      return;
    }
    if (directVideoUrl) {
      setUrl(directVideoUrl);
      return;
    }
    let active = true;
    void fetchPlaybackUrl(job!.id).then((value) => {
      if (active) setUrl(value);
    });
    return () => {
      active = false;
    };
  }, [open, job, directVideoUrl]);

  if (!job && !directVideoUrl) return null;
  const options = job?.input?.options;
  const durationValue = options?.extensionSeconds ?? options?.duration;
  const duration = typeof durationValue !== "undefined" ? `${durationValue}s` : null;
  const ratioValue = options?.aspectRatio ?? options?.aspect_ratio;
  const ratio = typeof ratioValue === "string" ? ratioValue : null;
  const resolution = typeof options?.resolution === "string" ? options.resolution : null;
  const specs: Array<{ label: string; value: string }> = [];
  if (modelLabel) specs.push({ label: copy.modalModel, value: modelLabel });
  if (duration) specs.push({ label: copy.modalDuration, value: duration });
  if (ratio) specs.push({ label: copy.modalAspectRatio, value: ratio });
  if (resolution) specs.push({ label: copy.modalResolution, value: resolution });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-4 overflow-y-auto border-white/10 bg-neutral-900 p-5 text-neutral-50 sm:max-w-3xl">
        <DialogTitle className="text-lg font-semibold text-neutral-50">{title ?? copy.modalTitle}</DialogTitle>
        <DialogDescription className="sr-only">{title ?? copy.modalTitle}</DialogDescription>
        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-xl bg-black">
          {url ? (
            <video src={url} controls autoPlay playsInline loop className="max-h-[60vh] w-full object-contain" aria-label={directVideoUrl ? copy.sourceAlt : copy.previewAlt} />
          ) : (
            <LoaderCircle className="size-8 animate-spin text-white/30" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-3">
          {job ? <div>
            <h3 className="mb-1 text-sm font-semibold text-neutral-200">{copy.modalPrompt}</h3>
            <p className="break-words text-sm leading-relaxed text-neutral-400">{job.input?.prompt?.trim() || copy.noPrompt}</p>
          </div> : null}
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
          {job && onDelete && deleteCopy ? <button type="button" onClick={() => setDeleteOpen(true)}
            className="mr-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-400/20 px-4 text-sm font-semibold text-red-300 transition-colors hover:bg-red-400/10">
            <Trash2 className="size-4" aria-hidden="true" />{deleteCopy.confirm}
          </button> : null}
          {job ? <a
            href={videoDownloadUrl(job.id)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-cta px-4 text-sm font-semibold text-cta-foreground transition-colors hover:bg-cta-hover"
          >
            <Download className="size-4" aria-hidden="true" />
            {copy.download}
          </a> : null}
        </div>
      </DialogContent>
      {job && onDelete && deleteCopy ? (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent className="border-white/10 bg-neutral-900 text-neutral-100">
            <AlertDialogHeader>
              <AlertDialogTitle>{deleteCopy.title}</AlertDialogTitle>
              <AlertDialogDescription className="text-neutral-400">{deleteCopy.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{deleteCopy.cancel}</AlertDialogCancel>
              <AlertDialogAction className="bg-red-600 text-white hover:bg-red-500" onClick={() => onDelete(job)}>{deleteCopy.confirm}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </Dialog>
  );
}
