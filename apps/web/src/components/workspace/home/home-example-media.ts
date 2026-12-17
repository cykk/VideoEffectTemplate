/**
 * 首页案例的前后对比素材，按 examples.items 的顺序一一对应。
 * 没有素材（空字符串）时，案例卡片只显示文字，不渲染视频框。
 * 上线前请把真实的原片 / 延长后视频 URL 与封面填到这里。
 */
export type HomeExampleMedia = {
  before: string;
  after: string;
  poster?: string;
};

export const HOME_EXAMPLE_MEDIA: HomeExampleMedia[] = [
  { before: "", after: "" },
  { before: "", after: "" },
  { before: "", after: "" },
  { before: "", after: "" },
];
