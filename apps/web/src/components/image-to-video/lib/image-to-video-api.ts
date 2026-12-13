import { apiFetch, buildClientApiUrl } from "@markless/shared/src/lib/http/client";
import { notifyStudioJobCreated } from "@/components/workspace/studio/studio-events";
import type { AiPricingRule, AiPricingValue } from "@/lib/ai-pricing";
import type { ModelFamily } from "@/config/ai-models";

export const IMAGE_TO_VIDEO_FEATURE_KEY = "image-to-video";

export type ImageToVideoConfig = {
  available: boolean;
  models: ModelFamily[];
  defaultVariant: string | null;
  variants: Array<{ slug: string; credits: number; pricingRules?: AiPricingRule[] | null; optionValues?: Record<string, AiPricingValue[]> }>;
  baseCredits: number | null;
  pricingRules?: AiPricingRule[] | null;
  optionValues?: Record<string, AiPricingValue[]>;
};

export type ImageToVideoJob = {
  id: string;
  status: string;
  credits: number;
  errorCode?: string | null;
  output?: { kind?: string } | null;
};

export type SubmitResult =
  | { ok: true; job: ImageToVideoJob }
  | { ok: false; reason: "auth" | "credits" | "invalid" | "unavailable" | "network" };

const TERMINAL = ["succeeded", "failed", "canceled"];

export function isTerminalStatus(status: string): boolean {
  return TERMINAL.includes(status);
}

export async function fetchImageToVideoConfig(): Promise<ImageToVideoConfig> {
  try {
    const response = await apiFetch("/api/ai/image-to-video/config", { cache: "no-store" });
    const payload = await response.json();
    return {
      available: Boolean(payload?.available),
      models: (payload?.models as ModelFamily[]) ?? [],
      defaultVariant: typeof payload?.defaultVariant === "string" ? payload.defaultVariant : null,
      variants: (payload?.variants as ImageToVideoConfig["variants"]) ?? [],
      baseCredits: typeof payload?.baseCredits === "number" ? payload.baseCredits : null,
    };
  } catch {
    return { available: false, models: [], defaultVariant: null, variants: [], baseCredits: null };
  }
}

export {
  uploadPhoto,
  UploadError,
  photoPreviewUrl,
  videoDownloadUrl,
  fetchPlaybackUrl,
} from "@/components/home/raindance/lib/raindance-api";

export async function submitImageToVideoJob(
  requestKey: string,
  prompt: string,
  imageToken: string,
  variantSlug: string,
  options: Record<string, string | number | boolean>,
): Promise<SubmitResult> {
  try {
    const response = await apiFetch("/api/ai/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestKey,
        featureKey: IMAGE_TO_VIDEO_FEATURE_KEY,
        prompt,
        images: [imageToken],
        variantSlug,
        options,
      }),
    });
    const payload = await response.json().catch(() => null);
    if (payload?.job) {
      const job = payload.job as ImageToVideoJob;
      notifyStudioJobCreated(job.id);
      return { ok: true, job };
    }
    if (response.status === 401) return { ok: false, reason: "auth" };
    if (response.status === 402) return { ok: false, reason: "credits" };
    if (response.status === 400) return { ok: false, reason: "invalid" };
    return { ok: false, reason: "unavailable" };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function fetchImageToVideoJob(id: string): Promise<ImageToVideoJob | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) return null;
    const payload = await response.json();
    return (payload?.job as ImageToVideoJob) ?? null;
  } catch {
    return null;
  }
}

/** 任务输入图（302 到短时效地址）；超过临时区保留期后 404。 */
export function jobInputImageUrl(jobId: string): string {
  return buildClientApiUrl(`/api/ai/jobs/${encodeURIComponent(jobId)}/input`);
}

/** 为任务的原图重新签发上传令牌，供「再次生成」复用；原图已被清理时返回 null。 */
export async function fetchJobInputToken(jobId: string): Promise<string | null> {
  try {
    const response = await apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}/input?format=token`, { cache: "no-store" });
    if (!response.ok) return null;
    const payload = await response.json();
    return typeof payload?.token === "string" ? payload.token : null;
  } catch {
    return null;
  }
}
