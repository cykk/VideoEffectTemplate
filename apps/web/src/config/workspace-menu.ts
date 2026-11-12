import { CloudRain, Home, LayoutGrid, type LucideIcon } from "lucide-react";
import { locales } from "@markless/shared/src/i18n/types";

export type WorkspaceMenuItem = {
  id: string;
  path: string;
  icon: LucideIcon;
  i18nKey: "home" | "raindance" | "myCreations";
  /** 工具点缀色 slug，见 config/tool-accents.ts */
  accentSlug?: string;
};

export const WORKSPACE_MENU: WorkspaceMenuItem[] = [
  { id: "home", path: "/", icon: Home, i18nKey: "home" },
  { id: "raindance", path: "/raindance", icon: CloudRain, i18nKey: "raindance", accentSlug: "raindance" },
  { id: "my-creations", path: "/creations", icon: LayoutGrid, i18nKey: "myCreations" },
];

const WORKSPACE_PATH_PATTERNS = [
  /^\/$/,
  /^\/raindance\/?$/,
  /^\/image-to-video\/?$/,
  /^\/creations\/?$/,
];

export function isWorkspaceRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const normalized =
    pathname !== "/" && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const localePattern = new RegExp(`^/(${locales.join("|")})(/|$)`);
  const withoutLocale = normalized.replace(localePattern, (_, __, slash: string) => slash || "/");
  return WORKSPACE_PATH_PATTERNS.some((pattern) => pattern.test(withoutLocale));
}
