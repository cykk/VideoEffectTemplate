import type { LucideIcon } from "lucide-react";
import {
  Clapperboard,
  CloudRain,
  CreditCard,
  Heart,
  Home,
  ImagePlay,
  LayoutGrid,
  Music2,
  Sparkles,
  Video,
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
};

export type WorkspaceNavGroupConfig = {
  type: "group";
  id: string;
  labelKey: keyof import("@markless/shared/src/i18n/types").WorkspaceNavDictionary["groups"];
  icon: LucideIcon;
  badge?: WorkspaceNavBadge;
  defaultPath?: string;
  children: WorkspaceNavChildConfig[];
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
    defaultPath: "/raindance",
    children: [
      { id: "raindance", labelKey: "raindance", icon: CloudRain, path: "/raindance", badge: "new" },
      { id: "image-to-video", labelKey: "imageToVideo", icon: ImagePlay, path: "/image-to-video", badge: "new" },
      { id: "dance-video", labelKey: "danceVideo", icon: Video, placeholder: true },
      { id: "romantic-clips", labelKey: "romanticClips", icon: Heart, placeholder: true },
      { id: "couple-moments", labelKey: "coupleMoments", icon: Sparkles, placeholder: true },
      { id: "music-clip", labelKey: "musicClip", icon: Music2, placeholder: true },
    ],
  },
  {
    type: "group",
    id: "all-tools",
    labelKey: "allTools",
    icon: LayoutGrid,
    badge: "dot",
    children: [
      { id: "raindance-all", labelKey: "raindance", icon: CloudRain, path: "/raindance" },
      { id: "image-to-video-all", labelKey: "imageToVideo", icon: ImagePlay, path: "/image-to-video" },
      { id: "dance-video-all", labelKey: "danceVideo", icon: Video, placeholder: true },
    ],
  },
  { type: "link", id: "creations", labelKey: "myCreations", icon: LayoutGrid, path: "/creations" },
  { type: "link", id: "pricing", labelKey: "pricing", icon: CreditCard, path: "/pricing" },
];
