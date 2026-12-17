import { locales } from "@markless/shared/src/i18n/types";
import { isWorkspaceRoute } from "@/config/workspace-menu";

const localePattern = new RegExp(`^/(${locales.join("|")})($|/)`);

export type SiteChromeHeaderMode = "marketing" | "none";

export type SiteChromeConfig = {
  header: SiteChromeHeaderMode;
  showFooter: boolean;
};

function stripLocale(pathname: string): string {
  return pathname.replace(localePattern, "/");
}

function isSettingsRoute(cleanPath: string): boolean {
  return cleanPath.startsWith("/settings");
}

function isAuthRoute(pathname: string): boolean {
  return pathname.includes("/login") || pathname.includes("/signup");
}

/**
 * 全站壳层策略：全局 MarketingHeader / Footer 是否渲染。
 * Workspace、Settings 等产品区在各自 Shell 内嵌 WorkspaceHeader。
 */
export function resolveSiteChrome(pathname: string | null): SiteChromeConfig {
  if (!pathname) {
    return { header: "marketing", showFooter: true };
  }

  const cleanPath = stripLocale(pathname);
  const embeddedProductShell =
    isWorkspaceRoute(pathname) || isSettingsRoute(cleanPath);
  const hideGlobalHeader = cleanPath.startsWith("/admin") || embeddedProductShell;

  const hideFooter =
    isAuthRoute(pathname) ||
    isSettingsRoute(cleanPath) ||
    cleanPath.startsWith("/profile") ||
    cleanPath.startsWith("/admin") ||
    isWorkspaceRoute(pathname);

  return {
    header: hideGlobalHeader ? "none" : "marketing",
    showFooter: !hideFooter,
  };
}
