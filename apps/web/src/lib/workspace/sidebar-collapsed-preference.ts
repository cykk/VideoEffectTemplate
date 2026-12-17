/**
 * 与桌面工作台侧栏折叠态持久化一致：localStorage + Cookie。
 * 折叠态只在客户端读取（不再由服务端读 Cookie，以免整条工作台路由变成动态渲染）；
 * 首帧由 `<head>` 内联脚本把状态写到 `<html data-workspace-sidebar>`，配合 globals.css 避免闪动。
 */
export const WORKSPACE_SIDEBAR_COLLAPSED_STORAGE_KEY = "workspace-sidebar-collapsed";
export const WORKSPACE_SIDEBAR_COLLAPSED_COOKIE = "workspace-sidebar-collapsed";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** html 上的状态属性名（dataset.workspaceSidebar → data-workspace-sidebar） */
export const WORKSPACE_SIDEBAR_HTML_ATTRIBUTE = "workspaceSidebar";

/** 供 root layout `<head>` 内联执行：在首帧绘制前把折叠态写到 <html> */
export const WORKSPACE_SIDEBAR_BOOT_SCRIPT =
  `try{var m=document.cookie.match(/(?:^|; )${WORKSPACE_SIDEBAR_COLLAPSED_COOKIE}=([^;]*)/);` +
  `var c=m?(m[1]==="1"||m[1]==="true"):localStorage.getItem("${WORKSPACE_SIDEBAR_COLLAPSED_STORAGE_KEY}")==="true";` +
  `if(c)document.documentElement.dataset.${WORKSPACE_SIDEBAR_HTML_ATTRIBUTE}="collapsed"}catch(e){}`;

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

export function readSidebarCollapsedFromCookie(): boolean | null {
  if (typeof document === "undefined") return null;
  const prefix = `${WORKSPACE_SIDEBAR_COLLAPSED_COOKIE}=`;
  const part = document.cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith(prefix));
  return part === undefined ? null : parseSidebarCollapsedCookie(part.slice(prefix.length));
}

/** 同步 <html> 状态属性，使首帧 CSS 与 React 状态一致 */
export function syncSidebarCollapsedAttribute(collapsed: boolean): void {
  if (typeof document === "undefined") return;
  if (collapsed) document.documentElement.dataset[WORKSPACE_SIDEBAR_HTML_ATTRIBUTE] = "collapsed";
  else delete document.documentElement.dataset[WORKSPACE_SIDEBAR_HTML_ATTRIBUTE];
}

export function hasSidebarCollapsedCookie(): boolean {
  if (typeof document === "undefined") return false;
  const prefix = `${WORKSPACE_SIDEBAR_COLLAPSED_COOKIE}=`;
  return document.cookie.split(";").some((part) => part.trim().startsWith(prefix));
}

export function persistWorkspaceSidebarCollapsed(collapsed: boolean): void {
  syncSidebarCollapsedAttribute(collapsed);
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