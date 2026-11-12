const DRAFT_KEY = "image-to-video-draft";

export type ImageToVideoDraft = {
  imageToken: string | null;
  prompt: string;
  variantSlug: string | null;
  durationLabel: string | null;
  aspectRatio: string | null;
  requestKey: string | null;
  jobId: string | null;
};

const emptyDraft = (): ImageToVideoDraft => ({
  imageToken: null,
  prompt: "",
  variantSlug: null,
  durationLabel: null,
  aspectRatio: null,
  requestKey: null,
  jobId: null,
});

export function readImageToVideoDraft(): ImageToVideoDraft {
  if (typeof window === "undefined") return emptyDraft();
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return emptyDraft();
    const parsed = JSON.parse(raw) as Partial<ImageToVideoDraft>;
    return {
      imageToken: typeof parsed.imageToken === "string" ? parsed.imageToken : null,
      prompt: typeof parsed.prompt === "string" ? parsed.prompt : "",
      variantSlug: typeof parsed.variantSlug === "string" ? parsed.variantSlug : null,
      durationLabel: typeof parsed.durationLabel === "string" ? parsed.durationLabel : null,
      aspectRatio: typeof parsed.aspectRatio === "string" ? parsed.aspectRatio : null,
      requestKey: typeof parsed.requestKey === "string" ? parsed.requestKey : null,
      jobId: typeof parsed.jobId === "string" ? parsed.jobId : null,
    };
  } catch {
    return emptyDraft();
  }
}

export function writeImageToVideoDraft(draft: ImageToVideoDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* quota */
  }
}

export function buildImageToVideoResumePath(imageToken: string | null, basePath = "/image-to-video"): string {
  if (!imageToken) return basePath;
  const params = new URLSearchParams({ t: imageToken });
  return `${basePath}?${params.toString()}`;
}
