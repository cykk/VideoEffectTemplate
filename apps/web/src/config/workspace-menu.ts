import { locales } from "@markless/shared/src/i18n/types";

/** 工作台壳层内的路由（用于判断是否使用 WorkspaceHeader 而非全站 Header/Footer） */
const WORKSPACE_PATH_PATTERNS = [
  /^\/$/,
  /^\/video-extend\/?$/,
  /^\/music-video\/?$/,
  /^\/creations\/?$/,
  /^\/pricing\/?$/,
];

export function isWorkspaceRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const normalized =
    pathname !== "/" && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const localePattern = new RegExp(`^/(${locales.join("|")})(/|$)`);
  const withoutLocale = normalized.replace(localePattern, (_, __, slash: string) => slash || "/");
  return WORKSPACE_PATH_PATTERNS.some((pattern) => pattern.test(withoutLocale));
}
