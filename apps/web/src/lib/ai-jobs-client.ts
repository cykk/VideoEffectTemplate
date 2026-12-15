import { apiFetch, buildClientApiUrl } from "@markless/shared/src/lib/http/client";

export function videoDownloadUrl(jobId: string): string {
  return buildClientApiUrl(`/api/ai/jobs/${encodeURIComponent(jobId)}/asset?download=1`);
}

export async function fetchPlaybackUrl(id: string): Promise<string | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}/asset?format=json`, { cache: "no-store" });
    if (!response.ok) return null;
    const payload = await response.json();
    return typeof payload?.url === "string" ? payload.url : null;
  } catch {
    return null;
  }
}
