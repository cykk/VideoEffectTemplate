"use client";

import Link from "next/link";
import { CloudRain, ImagePlay } from "lucide-react";
import type { Locale, WorkspaceHomeDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { getToolAccent, toolCardGradientClass } from "@/config/tool-accents";

interface WorkspaceToolsGridProps {
  locale: Locale;
  dictionary: WorkspaceHomeDictionary;
}

export function WorkspaceToolsGrid({ locale, dictionary }: WorkspaceToolsGridProps) {
  const cards = [
    {
      slug: "raindance" as const,
      href: buildWorkspacePath("/raindance", locale),
      tool: dictionary.tools.raindance,
      icon: CloudRain,
    },
    {
      slug: "image-to-video" as const,
      href: buildWorkspacePath("/image-to-video", locale),
      tool: dictionary.tools.imageToVideo,
      icon: ImagePlay,
    },
  ];

  return (
    <ToolsGridLayout>
      {cards.map(({ slug, href, tool, icon: Icon }) => {
        const accent = getToolAccent(slug);
        return (
          <Link
            key={slug}
            href={href}
            className={cn(
              "group relative h-40 overflow-hidden rounded-xl border border-white/10 transition-all hover:scale-[1.02] hover:border-white/20",
              toolCardGradientClass(slug),
            )}
          >
            <div className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/15" />
            <div className="relative flex h-full flex-col justify-between p-4">
              <h3 className="text-lg font-bold leading-tight text-white">{tool.title}</h3>
              <p className="text-sm text-neutral-300">{tool.description}</p>
              <div className="flex size-8 items-center justify-center rounded-full bg-white/10 backdrop-blur-md">
                <Icon className={cn("size-4", accent?.iconClass ?? "text-platform-link")} aria-hidden="true" />
              </div>
            </div>
          </Link>
        );
      })}
    </ToolsGridLayout>
  );
}

function ToolsGridLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mb-8 mt-4 w-full max-w-[1400px] px-4 sm:px-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-3xl">{children}</div>
    </div>
  );
}
