"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { Button } from "@/components/ui/button";

type ReviewJob = {
  id: string;
  userId: string;
  status: string;
  predictionId: string | null;
  errorCode: string | null;
  errorDetail: string | null;
  createdAt: string;
};

type RefundJob = {
  id: string;
  userId: string;
  credits: number;
  refundStatus: "pending" | "failed";
  refundAttempts: number;
  refundError: string | null;
  errorCode: string | null;
  errorDetail: string | null;
  updatedAt: string;
};

export function AiJobsAdminPage() {
  const [jobs, setJobs] = useState<ReviewJob[]>([]);
  const [refunds, setRefunds] = useState<RefundJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await apiFetch("/api/admin/ai-jobs");
      if (!response.ok) throw new Error("Could not load AI jobs");
      const data = await response.json();
      setJobs(data.jobs);
      setRefunds(data.refunds ?? []);
    } catch { toast.error("Could not load AI jobs"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function confirmNoPrediction(job: ReviewJob) {
    const note = evidence[job.id]?.trim() || "";
    if (note.length < 20 || job.predictionId) return;
    setBusyId(job.id);
    try {
      const response = await apiFetch("/api/admin/ai-jobs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm-no-prediction", id: job.id,
          evidence: note, confirmation: "NO_REMOTE_PREDICTION" }),
      });
      if (!response.ok) throw new Error("Could not settle the job");
      toast.success("Job settled and eligible credits released");
      await refresh();
    } catch { toast.error("Could not settle the job. Refresh its status and review the remote record."); }
    finally { setBusyId(null); }
  }

  async function retryRefund(job: RefundJob) {
    setBusyId(job.id);
    try {
      const response = await apiFetch("/api/admin/ai-jobs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry-refund", id: job.id }),
      });
      if (!response.ok) throw new Error("Could not retry the refund");
      const data = await response.json();
      if (data.refundStatus === "done") toast.success("Refund completed");
      else toast.error("Refund still failing. Check the error shown on the job.");
      await refresh();
    } catch { toast.error("Could not retry the refund. It may be in progress; refresh and try again."); }
    finally { setBusyId(null); }
  }

  return <div className="space-y-6">
    <header className="flex items-center justify-between gap-4">
      <div><h1 className="text-2xl font-semibold text-neutral-50">AI jobs requiring review</h1>
        <p className="mt-1 text-sm text-neutral-300">Check Replicate before releasing any reserved credits.</p></div>
      <Button type="button" variant="outline" onClick={() => void refresh()} title="Refresh jobs">
        <RefreshCw className="size-4" /><span className="sr-only">Refresh jobs</span>
      </Button>
    </header>
    {loading ? <p className="text-sm text-neutral-300">Loading jobs...</p> : <>
      {refunds.length > 0 ? <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-50">Refunds not completed</h2>
        <div className="divide-y border-y border-studio-border">
          {refunds.map(job => <div key={job.id} className="space-y-2 py-4">
            <div className="flex items-start gap-3"><AlertTriangle className="mt-1 size-4 text-red-400" />
              <div className="min-w-0 text-sm"><p className="font-mono font-medium text-neutral-50">{job.id}</p>
                <p className="break-all text-neutral-300">User: {job.userId} · {job.credits} credits</p>
                <p className="text-neutral-300">
                  {job.refundStatus === "failed" ? "Retries exhausted" : "Retrying automatically"} · attempts: {job.refundAttempts}
                </p>
                {job.errorCode ? <p className="text-neutral-300">Failure: {job.errorCode}{job.errorDetail ? ` · ${job.errorDetail}` : ""}</p> : null}
                {job.refundError ? <p className="break-all text-red-300">Refund error: {job.refundError}</p> : null}
              </div>
            </div>
            <div className="pl-7">
              <Button type="button" variant="outline" disabled={busyId === job.id} onClick={() => void retryRefund(job)}>
                Retry refund now
              </Button>
            </div>
          </div>)}
        </div>
      </section> : null}
      {jobs.length === 0 ? <p className="text-sm text-neutral-300">No jobs require review.</p> :
      <div className="divide-y border-y border-studio-border">
        {jobs.map(job => <section key={job.id} className="space-y-3 py-5">
          <div className="flex items-start gap-3"><AlertTriangle className="mt-1 size-4 text-amber-400" />
            <div className="min-w-0 text-sm"><p className="font-mono font-medium text-neutral-50">{job.id}</p>
              <p className="break-all text-neutral-300">User: {job.userId}</p>
              <p className="text-neutral-300">{job.status} · {new Date(job.createdAt).toLocaleString()}</p>
              {job.predictionId ? <p className="break-all text-neutral-300">Prediction: {job.predictionId}</p> : null}
              {job.errorCode ? <p className="text-neutral-300">Reason: {job.errorCode}</p> : null}
              {job.errorDetail ? <p className="break-all text-neutral-300">Detail: {job.errorDetail}</p> : null}
            </div>
          </div>
          {!job.predictionId ? <div className="max-w-xl space-y-2 pl-7">
            <label htmlFor={`evidence-${job.id}`} className="block text-sm font-medium">Evidence that no remote prediction exists</label>
            <textarea id={`evidence-${job.id}`} maxLength={1000} value={evidence[job.id] || ""}
              onChange={event => setEvidence(current => ({ ...current, [job.id]: event.target.value }))}
              className="min-h-20 w-full rounded border border-studio-border p-2 text-sm" />
            <Button type="button" disabled={busyId === job.id || (evidence[job.id]?.trim().length || 0) < 20}
              onClick={() => void confirmNoPrediction(job)}>Confirm no prediction and release credits</Button>
          </div> : null}
        </section>)}
      </div>}
    </>}
  </div>;
}
