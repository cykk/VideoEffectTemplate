"use client";

import { useState } from "react";
import { Download, LoaderCircle, Trash2 } from "lucide-react";
import type { ImageToVideoTaskCardDictionary, WorkspaceCreationsDictionary, WorkspaceStudioDictionary } from "@markless/shared/src/i18n/types";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { videoDownloadUrl } from "@/lib/ai-jobs-client";
import type { WorkspaceJobRow } from "./workspace-job-types";

interface WorkspaceImageCreationModalProps {
  job: WorkspaceJobRow | null;
  imageUrl: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copy: ImageToVideoTaskCardDictionary;
  mediaCopy: WorkspaceStudioDictionary["tasks"]["media"];
  modelLabel: string | null;
  deleteCopy: WorkspaceCreationsDictionary["deleteConfirm"];
  onDelete: (job: WorkspaceJobRow) => void;
}

export function WorkspaceImageCreationModal({
  job, imageUrl, open, onOpenChange, copy, mediaCopy, modelLabel, deleteCopy, onDelete,
}: WorkspaceImageCreationModalProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  if (!job) return null;
  const options = job.input?.options;
  const ratio = typeof options?.aspectRatio === "string" ? options.aspectRatio : null;
  const resolution = typeof options?.resolution === "string" ? options.resolution : null;
  const specs = [
    ...(modelLabel ? [{ label: copy.modalModel, value: modelLabel }] : []),
    ...(ratio ? [{ label: copy.modalAspectRatio, value: ratio }] : []),
    ...(resolution ? [{ label: copy.modalResolution, value: resolution }] : []),
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-4 overflow-y-auto border-white/10 bg-neutral-900 p-5 text-neutral-50 sm:max-w-4xl">
        <DialogTitle className="text-lg font-semibold">{mediaCopy.imageModalTitle}</DialogTitle>
        <DialogDescription className="sr-only">{mediaCopy.imagePreviewTitle}</DialogDescription>
        <div className="flex max-h-[65vh] min-h-48 items-center justify-center overflow-hidden rounded-xl bg-black">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={mediaCopy.imagePreviewAlt} className="max-h-[65vh] max-w-full object-contain" />
          ) : <LoaderCircle className="size-8 animate-spin text-white/30" aria-hidden="true" />}
        </div>
        <div className="space-y-3">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-neutral-200">{copy.modalPrompt}</h3>
            <p className="break-words text-sm leading-relaxed text-neutral-400">{job.input?.prompt?.trim() || copy.noPrompt}</p>
          </div>
          {specs.length ? <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutral-400">
            {specs.map((item) => <div key={item.label} className="flex gap-1.5"><dt>{item.label}</dt><dd className="font-medium text-neutral-200">{item.value}</dd></div>)}
          </dl> : null}
          <button type="button" onClick={() => setDeleteOpen(true)} className="mr-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-400/20 px-4 text-sm font-semibold text-red-300 hover:bg-red-400/10">
            <Trash2 className="size-4" aria-hidden="true" />{deleteCopy.confirm}
          </button>
          <a href={videoDownloadUrl(job.id)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-cta px-4 text-sm font-semibold text-cta-foreground hover:bg-cta-hover">
            <Download className="size-4" aria-hidden="true" />{copy.download}
          </a>
        </div>
      </DialogContent>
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
    </Dialog>
  );
}
