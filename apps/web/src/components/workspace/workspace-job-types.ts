export type WorkspaceJobRow = {
  id: string;
  featureKey: string;
  status: string;
  createdAt: string;
  mediaType?: "image" | "video" | null;
  modelLabel?: string | null;
  isFavorited?: boolean;
  previewUrl?: string | null;
  sourceImageUrl?: string | null;
  sourceVideoUrl?: string | null;
  deletedAt?: string | null;
  output?: { kind?: string; contentType?: string } | null;
  /** 服务端保存的提交参数（prompt / variantSlug / options），用于任务卡展示与「再次生成」。 */
  input?: {
    prompt?: string;
    variantSlug?: string;
    options?: Record<string, string | number | boolean>;
    imageKeys?: string[];
    videoKey?: string;
    audioKey?: string;
    sourceMetadata?: { durationSeconds?: number; width?: number; height?: number };
  } | null;
};

export const WORKSPACE_VIDEO_FEATURE_KEYS = ["raindance", "image-to-video", "music-video", "video-extend"] as const;

export type WorkspaceVideoFeatureKey = (typeof WORKSPACE_VIDEO_FEATURE_KEYS)[number];

export function isWorkspaceVideoFeatureKey(value: string): value is WorkspaceVideoFeatureKey {
  return (WORKSPACE_VIDEO_FEATURE_KEYS as readonly string[]).includes(value);
}

export function isTerminalJobStatus(status: string): boolean {
  return status === "succeeded" || status === "failed" || status === "canceled";
}
