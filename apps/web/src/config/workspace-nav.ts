import type { LucideIcon } from "lucide-react";
import {
  Accessibility,
  Clapperboard,
  CreditCard,
  Home,
  LayoutGrid,
  UserRound,
} from "lucide-react";

export type WorkspaceNavBadge = "new" | "hot" | "dot";

export type WorkspaceNavChildConfig = {
  id: string;
  labelKey: keyof import("@markless/shared/src/i18n/types").WorkspaceNavDictionary["children"];
  icon: LucideIcon;
  path?: string;
  badge?: "new";
  placeholder?: boolean;
};

export type WorkspaceNavLinkConfig = {
  type: "link";
  id: string;
  labelKey: "home" | "myCreations" | "pricing";
  icon: LucideIcon;
  path: string;
  badge?: WorkspaceNavBadge;
  /** 为 true 时不在侧栏展示（配置保留，便于恢复） */
  hidden?: boolean;
};

export type WorkspaceNavGroupConfig = {
  type: "group";
  id: string;
  labelKey: keyof import("@markless/shared/src/i18n/types").WorkspaceNavDictionary["groups"];
  icon: LucideIcon;
  badge?: WorkspaceNavBadge;
  defaultPath?: string;
  children: WorkspaceNavChildConfig[];
  /** 为 true 时不在侧栏展示（配置保留，便于恢复） */
  hidden?: boolean;
};

export type WorkspaceNavConfig = WorkspaceNavLinkConfig | WorkspaceNavGroupConfig;

export const WORKSPACE_NAV: WorkspaceNavConfig[] = [
  { type: "link", id: "home", labelKey: "home", icon: Home, path: "/" },
  {
    type: "group",
    id: "ai-video",
    labelKey: "aiVideo",
    icon: Clapperboard,
    badge: "dot",
    hidden: true,
    children: [
      { id: "ai-head-swap", labelKey: "aiHeadSwap", icon: UserRound, placeholder: true },
      { id: "ai-body-swap", labelKey: "aiBodySwap", icon: Accessibility, placeholder: true },
    ],
  },
  { type: "link", id: "creations", labelKey: "myCreations", icon: LayoutGrid, path: "/creations" },
  { type: "link", id: "pricing", labelKey: "pricing", icon: CreditCard, path: "/pricing" },
];

export function visibleWorkspaceNavItems(): WorkspaceNavConfig[] {
  return WORKSPACE_NAV.filter(item => !item.hidden);
}
