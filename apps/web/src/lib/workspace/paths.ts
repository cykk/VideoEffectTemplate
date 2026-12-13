import type { Locale } from "@markless/shared/src/i18n/types";

/** 工作台路由：默认 locale 不加前缀。 */
export function buildWorkspacePath(path: string, locale: Locale): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (locale === "en") return normalized === "/" ? "/" : normalized;
  if (normalized === "/") return `/${locale}`;
  return `/${locale}${normalized}`;
}

export function normalizeWorkspacePath(pathname: string, locale: Locale): string {
  let path = pathname;
  if (locale !== "en") {
    const prefix = `/${locale}`;
    if (path === prefix) return "/";
    if (path.startsWith(`${prefix}/`)) path = path.slice(prefix.length);
  }
  return path !== "/" && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** @deprecated 整条 workspace 壳已统一 .workspace-theme；保留供个别样式分支使用 */
export function isWorkspaceDarkToolRoute(pathname: string, locale: Locale): boolean {
  const current = normalizeWorkspacePath(pathname, locale);
  return (
    current === "/" ||
    current === "/creations" ||
    current.startsWith("/creations/") ||
    current === "/raindance" ||
    current.startsWith("/raindance/") ||
    current === "/image-to-video" ||
    current.startsWith("/image-to-video/") ||
    current === "/music-video" ||
    current.startsWith("/music-video/") ||
    current === "/video-extend" ||
    current.startsWith("/video-extend/")
  );
}
