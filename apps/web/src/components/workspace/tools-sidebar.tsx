"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Locale, ToolsSidebarDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { WORKSPACE_MENU } from "@/config/workspace-menu";
import { getToolAccent } from "@/config/tool-accents";
import { buildWorkspacePath } from "@/lib/workspace/paths";

interface ToolsSidebarProps {
  locale: Locale;
  dictionary: ToolsSidebarDictionary;
  onNavigate?: () => void;
  className?: string;
}

function normalizePath(pathname: string, locale: Locale): string {
  let path = pathname;
  if (locale !== "en") {
    const prefix = `/${locale}`;
    if (path === prefix) return "/";
    if (path.startsWith(`${prefix}/`)) path = path.slice(prefix.length);
  }
  return path !== "/" && path.endsWith("/") ? path.slice(0, -1) : path;
}

function itemLabel(dictionary: ToolsSidebarDictionary, key: (typeof WORKSPACE_MENU)[number]["i18nKey"]): string {
  if (key === "home") return dictionary.home;
  if (key === "myCreations") return dictionary.myCreations;
  if (key === "pricing") return dictionary.items.pricing;
  if (key === "musicVideo") return dictionary.items.musicVideo;
  if (key === "videoExtend") return dictionary.items.videoExtend;
  return dictionary.items.raindance;
}

export function ToolsSidebar({ locale, dictionary, onNavigate, className }: ToolsSidebarProps) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const current = normalizePath(pathname, locale);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("workspace-sidebar-expanded");
    if (saved !== null) setExpanded(saved === "true");
  }, []);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (mounted) localStorage.setItem("workspace-sidebar-expanded", String(next));
  };

  const isActive = (path: string) => {
    const hrefPath = path === "/" ? "/" : path;
    if (hrefPath === "/") return current === "/";
    return current === hrefPath || current.startsWith(`${hrefPath}/`);
  };

  return (
    <aside
      className={cn(
        "h-full overflow-y-auto overflow-x-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-300",
        expanded ? "w-56" : "w-16",
        className,
      )}
    >
      <nav className="relative flex min-h-full flex-col px-3 pb-3 pt-2 sm:pt-3">
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "flex cursor-pointer items-center rounded-xl px-3 py-2.5 text-muted-foreground transition-all hover:bg-platform-link-strong/10 hover:text-platform-link",
            expanded ? "justify-start" : "justify-center",
          )}
          aria-label={expanded ? dictionary.collapse : dictionary.expand}
        >
          {expanded ? <ChevronLeft className="size-5" aria-hidden="true" /> : <ChevronRight className="size-5" aria-hidden="true" />}
        </button>

        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-2 px-2">
            <span className="size-1.5 shrink-0 rounded-full bg-neutral-600" aria-hidden="true" />
            {expanded ? (
              <span className="overflow-hidden whitespace-nowrap text-xs font-semibold text-muted-foreground">
                {dictionary.categories.aiVideo}
              </span>
            ) : null}
          </div>
          {WORKSPACE_MENU.map((item) => {
            const Icon = item.icon;
            const href = buildWorkspacePath(item.path, locale);
            const active = isActive(item.path);
            const label = itemLabel(dictionary, item.i18nKey);
            const accent = item.accentSlug ? getToolAccent(item.accentSlug) : null;
            return (
              <Link
                key={item.id}
                href={href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all",
                  active
                    ? "bg-platform-link-strong/10 text-platform-link shadow-sm"
                    : "text-muted-foreground hover:bg-platform-link-strong/10 hover:text-platform-link",
                  !expanded && "justify-center",
                )}
                aria-label={label}
                {...(!expanded && mounted ? { title: label } : {})}
              >
                <Icon
                  className={cn(
                    "size-5 shrink-0",
                    active && accent ? accent.iconClass : active ? "text-platform-link" : "text-neutral-400",
                  )}
                  aria-hidden="true"
                />
                {expanded ? <span className="overflow-hidden whitespace-nowrap text-sm font-medium">{label}</span> : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
