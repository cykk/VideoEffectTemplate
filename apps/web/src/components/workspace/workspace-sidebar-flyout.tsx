"use client";

import { createPortal } from "react-dom";
import Link from "next/link";
import { X, type LucideIcon } from "lucide-react";
import type { Locale, WorkspaceNavDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import type { WorkspaceNavChildConfig, WorkspaceNavGroupConfig } from "@/config/workspace-nav";
import { buildWorkspacePath } from "@/lib/workspace/paths";

interface WorkspaceSidebarFlyoutProps {
  open: boolean;
  anchor: { top: number; left: number } | null;
  group: WorkspaceNavGroupConfig;
  groupLabel: string;
  locale: Locale;
  dictionary: WorkspaceNavDictionary;
  onClose: () => void;
  onPlaceholder: () => void;
  childLabel: (key: WorkspaceNavChildConfig["labelKey"]) => string;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

export function WorkspaceSidebarFlyout({
  open,
  anchor,
  group,
  groupLabel,
  locale,
  dictionary,
  onClose,
  onPlaceholder,
  childLabel,
  onPointerEnter,
  onPointerLeave,
}: WorkspaceSidebarFlyoutProps) {
  const GroupIcon = group.icon;

  if (!open || !anchor || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed z-[200] w-[min(400px,calc(100vw-280px))] animate-in fade-in-0 slide-in-from-left-2 duration-200"
      style={{ top: anchor.top, left: anchor.left }}
      role="dialog"
      aria-label={groupLabel}
      onMouseDown={(event) => event.stopPropagation()}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
    >
      <div className="overflow-hidden rounded-2xl border border-studio-border bg-studio-card shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-3 border-b border-studio-border/80 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
              <GroupIcon className="size-5" aria-hidden="true" />
            </span>
            <span className="truncate text-base font-semibold text-neutral-50">{groupLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-indigo-500/10 hover:text-indigo-400"
            aria-label={dictionary.flyout.close}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="grid grid-cols-1 gap-0.5 p-3 sm:grid-cols-2">
          {group.children.map((child) => (
            <FlyoutChildRow
              key={child.id}
              child={child}
              label={childLabel(child.labelKey)}
              locale={locale}
              dictionary={dictionary}
              onPlaceholder={onPlaceholder}
            />
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

function FlyoutChildRow({
  child,
  label,
  locale,
  dictionary,
  onPlaceholder,
}: {
  child: WorkspaceNavChildConfig;
  label: string;
  locale: Locale;
  dictionary: WorkspaceNavDictionary;
  onPlaceholder: () => void;
}) {
  const Icon = child.icon;
  const content = (
    <>
      <Icon className="size-4 shrink-0 text-neutral-400" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100 transition-colors group-hover/child:text-indigo-400">{label}</span>
      {child.badge === "new" ? (
        <span className="shrink-0 rounded-md bg-pink-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pink-400">
          {dictionary.badges.new}
        </span>
      ) : null}
    </>
  );

  const rowClass =
    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 group/child text-left transition-colors hover:bg-indigo-500/10";

  if (child.placeholder || !child.path) {
    return (
      <li>
        <button type="button" className={cn(rowClass, "cursor-pointer text-neutral-400")} onClick={onPlaceholder}>
          {content}
        </button>
      </li>
    );
  }

  return (
    <li>
      <Link href={buildWorkspacePath(child.path, locale)} className={cn(rowClass, "cursor-pointer")}>
        {content}
      </Link>
    </li>
  );
}
