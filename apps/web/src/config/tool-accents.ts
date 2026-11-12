/**
 * 工具点缀色（Layer C）：仅用于 Home 卡片渐变、侧栏图标等，不改变面板壳层与全站 Generate CTA。
 *
 * 规则：
 * 1. 点缀色必须避开系统交互色的色相带：Indigo（链接 / 选中）与 Cyan（Generate / 行动），
 *    即不得使用 cyan / sky / blue / indigo / violet / teal 作为点缀。
 * 2. 避开状态语义：不使用纯 red 作为普通工具点缀（dark 聚类除外，其本身表达“惊悚”语义）。
 * 3. Tailwind 只能扫描完整字面量类名，因此渐变 class 必须写成完整字符串，禁止运行时拼接。
 */

export type ToolAccentCluster = "romance" | "performance" | "creative" | "dark" | "sports" | "static";

export type ToolAccentDef = {
  slug: string;
  cluster: ToolAccentCluster;
  /** Home 卡片背景渐变（完整 class，含 bg-gradient-to-br） */
  cardGradientClass: string;
  /** 侧栏 / 卡片图标 tint */
  iconClass: string;
};

const romance: Omit<ToolAccentDef, "slug"> = {
  cluster: "romance",
  cardGradientClass: "bg-gradient-to-br from-rose-400/30 to-pink-500/20",
  iconClass: "text-rose-400",
};

const performance: Omit<ToolAccentDef, "slug"> = {
  cluster: "performance",
  cardGradientClass: "bg-gradient-to-br from-purple-500/30 to-fuchsia-500/20",
  iconClass: "text-purple-400",
};

const creative: Omit<ToolAccentDef, "slug"> = {
  cluster: "creative",
  cardGradientClass: "bg-gradient-to-br from-emerald-400/30 to-lime-400/20",
  iconClass: "text-emerald-400",
};

const darkThrill: Omit<ToolAccentDef, "slug"> = {
  cluster: "dark",
  cardGradientClass: "bg-gradient-to-br from-stone-500/30 to-red-600/20",
  iconClass: "text-red-500",
};

const sports: Omit<ToolAccentDef, "slug"> = {
  cluster: "sports",
  cardGradientClass: "bg-gradient-to-br from-orange-500/30 to-yellow-400/20",
  iconClass: "text-orange-400",
};

const staticAlbum: Omit<ToolAccentDef, "slug"> = {
  cluster: "static",
  cardGradientClass: "bg-gradient-to-br from-pink-300/30 to-orange-300/20",
  iconClass: "text-pink-300",
};

const petAccent: Omit<ToolAccentDef, "slug"> = {
  cluster: "romance",
  cardGradientClass: "bg-gradient-to-br from-rose-400/30 to-amber-400/20",
  iconClass: "text-amber-400",
};

/** 已上线或规划中的工具 slug → 点缀定义 */
export const TOOL_ACCENTS: Record<string, ToolAccentDef> = {
  raindance: { slug: "raindance", ...performance },
  "image-to-video": { slug: "image-to-video", ...creative },
  dance: { slug: "dance", ...performance },
  singing: { slug: "singing", ...performance },
  rap: { slug: "rap", ...performance },
  "music-video": { slug: "music-video", ...performance },
  couple: { slug: "couple", ...romance },
  wedding: { slug: "wedding", ...romance },
  hug: { slug: "hug", ...romance },
  kissing: { slug: "kissing", ...romance },
  pet: { slug: "pet", ...petAccent },
  zombie: { slug: "zombie", ...darkThrill },
  horror: { slug: "horror", ...darkThrill },
  "sports-video": { slug: "sports-video", ...sports },
  "album-cover": { slug: "album-cover", ...staticAlbum },
};

export function getToolAccent(slug: string): ToolAccentDef | null {
  return TOOL_ACCENTS[slug] ?? null;
}

/** 未配置点缀色的工具：使用中性渐变，避免与系统交互色混淆 */
const FALLBACK_CARD_GRADIENT = "bg-gradient-to-br from-neutral-500/30 to-neutral-700/20";

/** Home 卡片背景渐变 class（含 bg-gradient-to-br） */
export function toolCardGradientClass(slug: string): string {
  return getToolAccent(slug)?.cardGradientClass ?? FALLBACK_CARD_GRADIENT;
}
