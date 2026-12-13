export const STUDIO_JOB_CREATED_EVENT = "workspace:studio-job-created";

export function notifyStudioJobCreated(jobId: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(STUDIO_JOB_CREATED_EVENT, { detail: { jobId } }));
}
