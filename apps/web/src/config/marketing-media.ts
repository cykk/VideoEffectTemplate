/**
 * 营销落地页公网视频/封面静态编排（URL 通常来自 Admin > Marketing Media 复制）。
 * 不包含 Showcase API 动态数据，也不负责上传与存储生命周期。
 */

export type MarketingMediaSlot = {
  videoUrl: string;
  posterUrl: string;
};

export const MARKETING_MEDIA = {
  videoExtendHome: {
    /** 首页右侧 Examples 区单条演示视频 */
    workspaceFeaturedDemo: {
      videoUrl: "https://assets.reeloop.app/public/marketing-media/a825a5bf-f5f9-4acd-b0a9-88b0950082e0/video.mp4",
      posterUrl: "https://assets.reeloop.app/public/marketing-media/a825a5bf-f5f9-4acd-b0a9-88b0950082e0/poster.webp",
    },
    /**
     * Key Features 区块视频槽位，下标与 `landing.keyFeatures.items` 顺序一致：
     * 0 Continue from the Final Frame
     * 1 Carry Motion into the Continuation
     * 2 Guide the Next Moment with a Prompt
     * 3 Generate Audio with Supported Models
     */
    keyFeatureSlots: [
      {
        videoUrl: "https://assets.reeloop.app/public/marketing-media/343e5c7b-0a23-4e56-9d9d-ade03d2f415a/video.mp4",
        posterUrl: "https://assets.reeloop.app/public/marketing-media/343e5c7b-0a23-4e56-9d9d-ade03d2f415a/poster.webp",
      },
      {
        videoUrl: "https://assets.reeloop.app/public/marketing-media/dab0a4f7-b327-437f-b475-53340fea207c/video.mp4",
        posterUrl: "https://assets.reeloop.app/public/marketing-media/dab0a4f7-b327-437f-b475-53340fea207c/poster.webp",
      },
      {
        videoUrl: "https://assets.reeloop.app/public/marketing-media/fea9a1c2-66ea-4cf9-bfcf-e77f72cd9947/video.mp4",
        posterUrl: "https://assets.reeloop.app/public/marketing-media/fea9a1c2-66ea-4cf9-bfcf-e77f72cd9947/poster.webp",
      },
      {
        videoUrl: "https://assets.reeloop.app/public/marketing-media/7c1908bc-b2a3-4002-b20f-2fd7040bfb79/video.mp4",
        posterUrl: "https://assets.reeloop.app/public/marketing-media/7c1908bc-b2a3-4002-b20f-2fd7040bfb79/poster.webp",
      },
    ] satisfies MarketingMediaSlot[],
  },
} as const;