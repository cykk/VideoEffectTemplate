"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import type { Locale, ToolsSidebarDictionary, WorkspaceNavDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { LogoMark } from "@/components/ui/logo";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  visibleWorkspaceNavItems,
  type WorkspaceNavBadge,
  type WorkspaceNavConfig,
  type WorkspaceNavGroupConfig,
} from "@/config/workspace-nav";
import { buildWorkspacePath, normalizeWorkspacePath } from "@/lib/workspace/paths";
import {
  hasSidebarCollapsedCookie,
  persistWorkspaceSidebarCollapsed,
  readSidebarCollapsedFromCookie,
  readSidebarCollapsedFromLocalStorage,
} from "@/lib/workspace/sidebar-collapsed-preference";
import { WorkspaceSidebarFlyout } from "./workspace-sidebar-flyout";
import { WorkspaceSidebarToggleIcon } from "./workspace-sidebar-toggle-icon";

const HOVER_DELAY_MS = 150;

/** 与 Zeovid tools-sidebar 一致的选中/默认态 */
const sidebarNavItemActiveClass = "bg-indigo-500/10 text-indigo-400 shadow-sm";
const sidebarNavItemIdleClass =
  "text-neutral-400 hover:bg-indigo-500/10 hover:text-indigo-400 hover:shadow-sm";
const sidebarNavIconActiveClass = "text-indigo-400";
const sidebarNavIconIdleClass = "text-neutral-500";

function sidebarNavIconClass(active: boolean, sizeClass = "size-5") {
  return cn(sizeClass, "shrink-0", active ? sidebarNavIconActiveClass : sidebarNavIconIdleClass);
}

/** 与 Home 等侧栏菜单项相同的尺寸与排版（无默认/hover 背景） */
function sidebarNavItemLayoutClass(collapsed: boolean) {
  return cn(
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
    collapsed && "justify-center px-2",
  );
}

interface WorkspaceSidebarChromeProps {
  locale: Locale;
  dictionary: WorkspaceNavDictionary;
  sidebarDictionary?: ToolsSidebarDictionary;
  brandName: string;
  homeAriaLabel: string;
  onNavigate?: () => void;
  mode?: "desktop" | "mobile";
  className?: string;
}

export function WorkspaceSidebarChrome({
  locale,
  dictionary,
  sidebarDictionary,
  brandName,
  homeAriaLabel,
  onNavigate,
  mode = "desktop",
  className,
}: WorkspaceSidebarChromeProps) {
  const pathname = usePathname();
  const current = normalizeWorkspacePath(pathname, locale);
  // 服务端与首帧一律按展开渲染；真实折叠态由 <head> 脚本 + globals.css 首帧还原，hydrate 后在 layoutEffect 同步
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarPrefsReady, setSidebarPrefsReady] = useState(mode === "mobile");
  const [flyoutGroupId, setFlyoutGroupId] = useState<string | null>(null);
  const [flyoutAnchor, setFlyoutAnchor] = useState<{ top: number; left: number } | null>(null);
  const [flyoutPinnedClosed, setFlyoutPinnedClosed] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pointerInFlyoutRef = useRef(false);

  const labelForLink = (key: "home" | "myCreations" | "pricing") => dictionary[key];
  const labelForGroup = (key: WorkspaceNavGroupConfig["labelKey"]) => dictionary.groups[key];
  const labelForChild = (key: WorkspaceNavGroupConfig["children"][number]["labelKey"]) => dictionary.children[key];

  const isPathActive = (path: string) => {
    if (path === "/") return current === "/";
    return current === path || current.startsWith(`${path}/`);
  };

  const sidebarNavItems = visibleWorkspaceNavItems();

  const activeGroup = sidebarNavItems.find((item) =>
    item.type === "group" && (
      item.children.some((child) => child.path && isPathActive(child.path)) ||
      (item.defaultPath ? isPathActive(item.defaultPath) : false)
    ),
  );
  const groupActive = (group: WorkspaceNavGroupConfig) => activeGroup?.id === group.id;

  const scheduleFlyout = (groupId: string, element: HTMLElement) => {
    if (mode === "mobile") return;
    if (flyoutPinnedClosed) setFlyoutPinnedClosed(false);
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    clearCloseTimer();
    hoverTimerRef.current = setTimeout(() => {
      const rect = element.getBoundingClientRect();
      setFlyoutGroupId(groupId);
      setFlyoutAnchor({ top: Math.max(8, rect.top - 4), left: rect.right + 4 });
    }, HOVER_DELAY_MS);
  };

  const clearFlyoutTimer = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const dismissFlyout = useCallback(() => {
    clearFlyoutTimer();
    clearCloseTimer();
    setFlyoutGroupId(null);
    setFlyoutAnchor(null);
  }, []);

  const closeFlyout = useCallback(() => {
    dismissFlyout();
    setFlyoutPinnedClosed(true);
  }, [dismissFlyout]);

  const scheduleFlyoutClose = () => {
    if (flyoutPinnedClosed) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      dismissFlyout();
    }, 220);
  };

  const keepFlyoutOpen = () => {
    pointerInFlyoutRef.current = true;
    clearCloseTimer();
    setFlyoutPinnedClosed(false);
  };

  const leaveFlyout = () => {
    pointerInFlyoutRef.current = false;
    scheduleFlyoutClose();
  };

  const handlePlaceholder = () => {
    toast.message(dictionary.comingSoon);
    onNavigate?.();
  };

  useEffect(() => {
    return () => clearFlyoutTimer();
  }, []);

  // 读取持久化的折叠态（优先 Cookie，其次 localStorage 迁移）；同步前禁用宽度过渡以免闪动
  useLayoutEffect(() => {
    if (mode !== "desktop") return;
    const stored = readSidebarCollapsedFromCookie() ?? readSidebarCollapsedFromLocalStorage();
    if (stored === true) setCollapsed(true);
    if (stored !== null && !hasSidebarCollapsedCookie()) persistWorkspaceSidebarCollapsed(stored);
    setSidebarPrefsReady(true);
  }, [mode]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    dismissFlyout();
    if (mode === "desktop") persistWorkspaceSidebarCollapsed(next);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFlyout();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeFlyout]);

  const activeFlyoutGroup = sidebarNavItems.find(
    (item): item is WorkspaceNavGroupConfig => item.type === "group" && item.id === flyoutGroupId,
  );

  const homeHref = buildWorkspacePath("/", locale);

  return (
    <>
      <aside
        data-workspace-sidebar={mode}
        className={cn(
          "flex h-full shrink-0 flex-col bg-sidebar pt-2",
          sidebarPrefsReady ? "transition-[width] duration-300" : "transition-none",
          collapsed ? "w-[72px]" : "w-[248px]",
          className,
        )}
        onMouseLeave={() => {
          clearFlyoutTimer();
          if (!pointerInFlyoutRef.current) scheduleFlyoutClose();
        }}
      >
        {mode === "desktop" ? (
          <div
            data-sidebar-header
            className={cn(
              "flex shrink-0 items-center gap-1",
              collapsed ? "justify-center px-2 pb-1" : "h-16 px-3",
            )}
          >
            {!collapsed ? (
              <Link
                href={homeHref}
                onClick={onNavigate}
                data-sidebar-collapsible
                className="flex min-w-0 flex-1 items-center gap-2"
                aria-label={homeAriaLabel}
              >
                <LogoMark className="size-8 shrink-0 text-indigo-400" />
                <span className="truncate text-lg font-bold text-neutral-50" translate="no">
                  {brandName}
                </span>
              </Link>
            ) : null}
            <button
              type="button"
              className={cn(
                "flex shrink-0 cursor-pointer items-center justify-center rounded-xl text-sm font-medium transition-colors",
                "px-3 py-2.5 text-neutral-400 hover:text-indigo-400",
                collapsed && "px-2",
              )}
              onClick={toggleCollapsed}
              title={
                collapsed ? (sidebarDictionary?.expand ?? "Expand sidebar") : (sidebarDictionary?.collapse ?? "Collapse sidebar")
              }
              aria-label={
                collapsed ? (sidebarDictionary?.expand ?? "Expand sidebar") : (sidebarDictionary?.collapse ?? "Collapse sidebar")
              }
            >
              <WorkspaceSidebarToggleIcon collapsed={collapsed} />
            </button>
          </div>
        ) : (
          <div className="flex h-16 shrink-0 items-center px-3 py-3">
            <Link
              href={homeHref}
              onClick={onNavigate}
              className="flex min-w-0 flex-1 items-center gap-2"
              aria-label={homeAriaLabel}
            >
              <LogoMark className="size-8 shrink-0 text-indigo-400" />
              <span className="truncate text-lg font-bold text-neutral-50" translate="no">
                {brandName}
              </span>
            </Link>
          </div>
        )}

        {mode === "mobile" ? (
          <MobileNav
            locale={locale}
            dictionary={dictionary}
            current={current}
            onNavigate={onNavigate}
            labelForLink={labelForLink}
            labelForGroup={labelForGroup}
            labelForChild={labelForChild}
            onPlaceholder={handlePlaceholder}
          />
        ) : (
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-2 pb-3 pt-3">
            {sidebarNavItems.map((item) => (
              <NavRow
                key={item.id}
                item={item}
                locale={locale}
                collapsed={collapsed}
                dictionary={dictionary}
                labelForLink={labelForLink}
                labelForGroup={labelForGroup}
                isPathActive={isPathActive}
                groupActive={groupActive}
                rowRefs={rowRefs}
                onNavigate={onNavigate}
                onPlaceholder={handlePlaceholder}
                onGroupHover={(groupId, el) => {
                  scheduleFlyout(groupId, el);
                }}
                onGroupLeave={scheduleFlyoutClose}
                onLinkHover={dismissFlyout}
              />
            ))}
          </nav>
        )}
      </aside>

      {mode === "desktop" && activeFlyoutGroup && flyoutAnchor ? (
        <WorkspaceSidebarFlyout
          open={Boolean(flyoutGroupId && flyoutAnchor)}
          anchor={flyoutAnchor}
          group={activeFlyoutGroup}
          groupLabel={labelForGroup(activeFlyoutGroup.labelKey)}
          locale={locale}
          dictionary={dictionary}
          onClose={closeFlyout}
          onPlaceholder={handlePlaceholder}
          childLabel={labelForChild}
          onPointerEnter={keepFlyoutOpen}
          onPointerLeave={leaveFlyout}
        />
      ) : null}
    </>
  );
}

function NavBadge({ badge, dictionary }: { badge: WorkspaceNavBadge; dictionary: WorkspaceNavDictionary }) {
  if (badge === "dot") {
    return <span className="size-1.5 shrink-0 rounded-full bg-neutral-600" aria-hidden="true" />;
  }
  if (badge === "new") {
    return (
      <span className="bg-brand-warm rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white">
        {dictionary.badges.new}
      </span>
    );
  }
  return (
    <span className="rounded-md bg-chrome-badge-hot/15 px-1.5 py-0.5 text-[10px] font-bold text-chrome-badge-hot">
      {dictionary.badges.hot}
    </span>
  );
}

function NavRow({
  item,
  locale,
  collapsed,
  dictionary,
  labelForLink,
  labelForGroup,
  isPathActive,
  groupActive,
  rowRefs,
  onNavigate,
  onPlaceholder,
  onGroupHover,
  onGroupLeave,
  onLinkHover,
}: {
  item: WorkspaceNavConfig;
  locale: Locale;
  collapsed: boolean;
  dictionary: WorkspaceNavDictionary;
  labelForLink: (key: "home" | "myCreations" | "pricing") => string;
  labelForGroup: (key: WorkspaceNavGroupConfig["labelKey"]) => string;
  isPathActive: (path: string) => boolean;
  groupActive: (group: WorkspaceNavGroupConfig) => boolean;
  rowRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  onNavigate?: () => void;
  onPlaceholder: () => void;
  onGroupHover: (groupId: string, el: HTMLElement) => void;
  onGroupLeave: () => void;
  onLinkHover: () => void;
}) {
  if (item.type === "link") {
    const Icon = item.icon;
    const active = isPathActive(item.path);
    const label = labelForLink(item.labelKey);
    return (
      <Link
        href={buildWorkspacePath(item.path, locale)}
        onClick={onNavigate}
        onMouseEnter={onLinkHover}
        title={collapsed ? label : undefined}
        data-sidebar-item
        className={cn(
          sidebarNavItemLayoutClass(collapsed),
          active ? sidebarNavItemActiveClass : sidebarNavItemIdleClass,
        )}
      >
        <Icon className={sidebarNavIconClass(active)} aria-hidden="true" />
        {!collapsed ? <span data-sidebar-collapsible className="flex-1 truncate">{label}</span> : null}
        {!collapsed && item.badge ? (
          <span data-sidebar-collapsible className="contents"><NavBadge badge={item.badge} dictionary={dictionary} /></span>
        ) : null}
      </Link>
    );
  }

  const Icon = item.icon;
  const active = groupActive(item);
  const label = labelForGroup(item.labelKey);
  const defaultHref = item.defaultPath ? buildWorkspacePath(item.defaultPath, locale) : null;

  return (
    <div
      ref={(el) => {
        rowRefs.current[item.id] = el;
      }}
      onMouseEnter={() => {
        const el = rowRefs.current[item.id];
        if (el) onGroupHover(item.id, el);
      }}
      onMouseLeave={onGroupLeave}
      className={cn(
        "group/row flex cursor-pointer items-center gap-1 rounded-xl transition-all",
        active ? sidebarNavItemActiveClass : "hover:bg-indigo-500/10 hover:shadow-sm",
      )}
    >
      {defaultHref ? (
        <Link
          href={defaultHref}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          data-sidebar-item
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
            active ? "text-indigo-400" : "text-neutral-400 group-hover/row:text-indigo-400",
            collapsed && "justify-center px-2",
          )}
        >
          <Icon className={sidebarNavIconClass(active)} aria-hidden="true" />
          {!collapsed ? <span data-sidebar-collapsible className="flex-1 truncate text-left">{label}</span> : null}
        </Link>
      ) : (
        <span
          data-sidebar-item
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm font-medium transition-all",
            active ? "text-indigo-400" : "text-neutral-400",
            collapsed && "justify-center px-2",
          )}
        >
          <Icon className={sidebarNavIconClass(active)} aria-hidden="true" />
          {!collapsed ? <span data-sidebar-collapsible className="flex-1 truncate">{label}</span> : null}
        </span>
      )}
      {!collapsed ? (
        <div data-sidebar-collapsible className="contents">
          {item.badge ? (
            <span className="pr-1">
              <NavBadge badge={item.badge} dictionary={dictionary} />
            </span>
          ) : null}
          <span
            className={cn(
              "flex pr-2 transition-colors",
              active ? "text-indigo-400" : "text-neutral-400 group-hover/row:text-indigo-400",
            )}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      ) : null}
    </div>
  );
}

function MobileNav({
  locale,
  dictionary,
  current,
  onNavigate,
  labelForLink,
  labelForGroup,
  labelForChild,
  onPlaceholder,
}: {
  locale: Locale;
  dictionary: WorkspaceNavDictionary;
  current: string;
  onNavigate?: () => void;
  labelForLink: (key: "home" | "myCreations" | "pricing") => string;
  labelForGroup: (key: WorkspaceNavGroupConfig["labelKey"]) => string;
  labelForChild: (key: WorkspaceNavGroupConfig["children"][number]["labelKey"]) => string;
  onPlaceholder: () => void;
}) {
  const isPathActive = (path: string) => {
    if (path === "/") return current === "/";
    return current === path || current.startsWith(`${path}/`);
  };

  const linkItems = visibleWorkspaceNavItems().filter((item) => item.type === "link");
  const groupItems = visibleWorkspaceNavItems().filter((item) => item.type === "group");

  return (
    <div className="flex-1 overflow-y-auto px-2 pb-3 pt-3">
      <div className="space-y-1">
        {linkItems.map((item) => {
          if (item.type !== "link") return null;
          const Icon = item.icon;
          const label = labelForLink(item.labelKey);
          const active = isPathActive(item.path);
          return (
            <Link
              key={item.id}
              href={buildWorkspacePath(item.path, locale)}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active ? sidebarNavItemActiveClass : sidebarNavItemIdleClass,
              )}
            >
              <Icon className={sidebarNavIconClass(active)} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
      <Accordion type="multiple" className="mt-2">
        {groupItems.map((group) => {
          if (group.type !== "group") return null;
          const Icon = group.icon;
          return (
            <AccordionItem key={group.id} value={group.id} className="border-studio-border/50">
              <AccordionTrigger className="rounded-xl px-3 py-2 text-sm font-medium text-neutral-400 transition-all hover:bg-indigo-500/10 hover:text-indigo-400 hover:shadow-sm hover:no-underline">
                <span className="flex items-center gap-3">
                  <Icon className={sidebarNavIconClass(false)} aria-hidden="true" />
                  {labelForGroup(group.labelKey)}
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-0.5 pb-2 pl-2">
                {group.children.map((child) => {
                  const ChildIcon = child.icon;
                  const label = labelForChild(child.labelKey);
                  if (child.placeholder || !child.path) {
                    return (
                      <button
                        key={child.id}
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-400 hover:bg-indigo-500/10 hover:text-indigo-400"
                        onClick={onPlaceholder}
                      >
                        <ChildIcon className="size-4 text-neutral-400" aria-hidden="true" />
                        {label}
                      </button>
                    );
                  }
                  return (
                    <Link
                      key={child.id}
                      href={buildWorkspacePath(child.path, locale)}
                      onClick={onNavigate}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-200 hover:bg-indigo-500/10 hover:text-indigo-400"
                    >
                      <ChildIcon className="size-4 text-neutral-400" aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
