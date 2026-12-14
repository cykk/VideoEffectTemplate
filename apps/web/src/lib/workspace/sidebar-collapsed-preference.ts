/** 与桌面工作台侧栏折叠态持久化一致：localStorage + Cookie（供 SSR 读取） */
export const WORKSPACE_SIDEBAR_COLLAPSED_STORAGE_KEY = "workspace-sidebar-collapsed";
export const WORKSPACE_SIDEBAR_COLLAPSED_COOKIE = "workspace-sidebar-collapsed";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function parseSidebarCollapsedCookie(cookieValue: string | undefined): boolean {
  return cookieValue === "1" || cookieValue === "true";
}

export function readSidebarCollapsedFromLocalStorage(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(WORKSPACE_SIDEBAR_COLLAPSED_STORAGE_KEY);
    if (saved === null) return null;
    return saved === "true";
  } catch {
    return null;
  }
}

export function hasSidebarCollapsedCookie(): boolean {
  if (typeof document === "undefined") return false;
  const prefix = `${WORKSPACE_SIDEBAR_COLLAPSED_COOKIE}=`;
  return document.cookie.split(";").some((part) => part.trim().startsWith(prefix));
}

export function persistWorkspaceSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(WORKSPACE_SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // 隐私模式等场景下忽略
  }
  try {
    const value = collapsed ? "1" : "0";
    document.cookie = `${WORKSPACE_SIDEBAR_COLLAPSED_COOKIE}=${value}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  } catch {
    // 忽略
  }
}