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
