"use client";

import { Download, LoaderCircle } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";
import { videoDownloadUrl } from "@/components/home/raindance/lib/raindance-api";
import type { WorkspaceJobRow } from "./workspace-job-types";
import { isTerminalJobStatus } from "./workspace-job-types";

interface WorkspaceTaskCardProps {
  job: WorkspaceJobRow;
  featureLabel: string;
  statusLabel: string;
  downloadLabel: string;
  highlighted?: boolean;
}

export function WorkspaceTaskCard({
  job,
  featureLabel,
  statusLabel,
  downloadLabel,
  highlighted = false,
}: WorkspaceTaskCardProps) {
  const running = !isTerminalJobStatus(job.status);
  const succeeded = job.status === "succeeded";
  const failed = job.status === "failed" || job.status === "canceled";

  return (
    <article
      className={cn(
        "rounded-2xl border border-neutral-700/80 bg-elevated p-3.5 shadow-sm transition-colors",
        highlighted && "border-platform-cta/45 ring-1 ring-platform-cta/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-100">{featureLabel}</p>
          <time className="mt-0.5 block text-xs text-neutral-400" dateTime={job.createdAt}>
            {new Date(job.createdAt).toLocaleString()}
          </time>
          <span
            className={cn(
              "mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
              succeeded && "bg-emerald-500/10 text-emerald-400",
              failed && "bg-red-500/10 text-red-400",
              running && "bg-platform-cta/10 text-platform-cta",
            )}
          >
            {running ? <LoaderCircle className="size-3 animate-spin" aria-hidden="true" /> : null}
            {statusLabel}
          </span>
        </div>
        {succeeded && job.output?.kind === "asset" ? (
          <a
            href={videoDownloadUrl(job.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-neutral-600 bg-studio-dark px-3 py-2 text-xs font-semibold text-platform-link transition-colors hover:border-platform-link/40 hover:text-platform-link-strong"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {downloadLabel}
          </a>
        ) : null}
      </div>
    </article>
  );
}
