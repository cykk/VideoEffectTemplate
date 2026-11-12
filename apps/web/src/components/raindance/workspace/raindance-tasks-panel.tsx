"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import type {
  RaindanceHomeDictionary,
  RaindanceWorkspaceInterfaceDictionary,
  WorkspaceCreationsDictionary,
} from "@markless/shared/src/i18n/types";
import { getWorkspaceDemoMedia } from "@/components/home/raindance/showcase-config";
import { WorkspaceActiveGenerationCard } from "@/components/workspace/workspace-active-generation-card";
import { WorkspaceTaskCard } from "@/components/workspace/workspace-task-card";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import { RaindanceDemoPlayer } from "./raindance-demo-player";
import type { RaindanceGeneratorController } from "./use-raindance-generator";

interface RaindanceTasksPanelProps {
  iface: RaindanceWorkspaceInterfaceDictionary;
  creationsDictionary: WorkspaceCreationsDictionary;
  generatorCopy: RaindanceHomeDictionary["generator"];
  controller: RaindanceGeneratorController;
}

export function RaindanceTasksPanel({
  iface,
  creationsDictionary,
  generatorCopy,
  controller,
}: RaindanceTasksPanelProps) {
  const { authenticated, isFetched, phase, job, videoUrl, saving, notice, isIos, handleSave, resetForAnother } =
    controller;
  const [jobs, setJobs] = useState<WorkspaceJobRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshJobs = useCallback(async () => {
    if (!authenticated) {
      setJobs([]);
      return;
    }
    setLoading(true);
    try {
      const response = await apiFetch("/api/ai/jobs");
      const payload = await response.json();
      const list = (payload?.jobs as WorkspaceJobRow[] | undefined) ?? [];
      setJobs(list.filter((item) => item.featureKey === "raindance"));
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

  useEffect(() => {
    if (phase === "done" && job) {
      void refreshJobs();
    }
  }, [phase, job, refreshJobs]);

  const statusLabel = (status: string) => {
    if (status === "succeeded") return creationsDictionary.status.succeeded;
    if (status === "failed" || status === "canceled") return creationsDictionary.status.failed;
    return creationsDictionary.status.running;
  };

  const demo = getWorkspaceDemoMedia();
  const showActive =
    phase === "submitting" || phase === "running" || phase === "done" || phase === "failed" || Boolean(job);
  const history = jobs.filter((row) => row.id !== job?.id).slice(0, 12);

  const activePhase =
    phase === "submitting" || phase === "running" || phase === "done" || phase === "failed" ? phase : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 shrink-0 pr-4">
        <h2 className="text-lg font-semibold text-neutral-50">{iface.tasksPanel.title}</h2>
      </div>

      <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-4">
        {!authenticated ? (
          <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center">
            {demo ? (
              <RaindanceDemoPlayer
                videoUrl={demo.video}
                posterUrl={demo.poster}
                ariaLabel={generatorCopy.result.videoLabel}
              />
            ) : (
              <p className="max-w-sm px-4 text-center text-sm text-neutral-400">{iface.tasksPanel.demoEmpty}</p>
            )}
            <p className="mt-6 max-w-sm px-4 text-center text-xs text-neutral-400">{iface.tasksPanel.signInHint}</p>
          </div>
        ) : (
          <div className="space-y-6 pb-4">
            {showActive && activePhase ? (
              <section aria-live="polite">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
                  {iface.tasksPanel.active}
                </h3>
                <WorkspaceActiveGenerationCard
                  phase={activePhase}
                  progressCopy={generatorCopy.progress}
                  resultCopy={generatorCopy.result}
                  failedTitle={generatorCopy.failed.title}
                  failedDescription={generatorCopy.failed.description}
                  ctaCopy={generatorCopy.cta}
                  videoUrl={videoUrl}
                  saving={saving}
                  notice={notice}
                  isIos={isIos}
                  onSave={() => void handleSave()}
                  onMakeAnother={resetForAnother}
                  videoClassName="aspect-[9/16] w-full max-w-md rounded-2xl bg-black object-contain"
                />
              </section>
            ) : demo ? (
              <RaindanceDemoPlayer
                videoUrl={demo.video}
                posterUrl={demo.poster}
                ariaLabel={generatorCopy.result.videoLabel}
              />
            ) : null}

            <section>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
                {iface.tasksPanel.history}
              </h3>
              {loading ? (
                <p className="flex items-center gap-2 text-sm text-neutral-400">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                </p>
              ) : history.length === 0 ? (
                <p className="text-sm text-neutral-400">{iface.tasksPanel.emptyHistory}</p>
              ) : (
                <ul className="space-y-2">
                  {history.map((row) => (
                    <li key={row.id}>
                      <WorkspaceTaskCard
                        job={row}
                        featureLabel={creationsDictionary.featureLabels.raindance}
                        statusLabel={statusLabel(row.status)}
                        downloadLabel={creationsDictionary.actions.download}
                        highlighted={row.id === job?.id}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
