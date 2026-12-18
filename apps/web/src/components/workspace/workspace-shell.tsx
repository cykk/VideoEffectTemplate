"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type {
  HeaderDictionary,
  Locale,
  ToolsSidebarDictionary,
  WorkspaceNavDictionary,
} from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import { useLocale } from "@/hooks";
import { WorkspaceSidebarChrome } from "./workspace-sidebar-chrome";
import { WorkspaceStudioPanel } from "./studio/workspace-studio-panel";
import { useShowcaseVideos } from "@/hooks/use-showcase-videos";
import { buildWorkspacePath } from "@/lib/workspace/paths";

interface WorkspaceShellProps {
  children: React.ReactNode;
  locale: Locale;
  headerDictionary: HeaderDictionary;
  navDictionary: WorkspaceNavDictionary;
  sidebarDictionary: ToolsSidebarDictionary;
}

export function WorkspaceShell({
  children,
  locale,
  headerDictionary,
  navDictionary,
  sidebarDictionary,
}: WorkspaceShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const { dictionary: fullDictionary } = useLocale();
  const brand = fullDictionary.component.layout.header.brand.identity;
  /** Home：工作台 + 营销内容，由页面自行渲染两栏与营销板块，壳层仅提供滚动容器 */
  const isHomeLanding = pathname === buildWorkspacePath("/", locale);
  const isStudioRoute = !isHomeLanding
    && /\/(music-video|video-extend)(?:\/|$)/.test(pathname ?? "");
  const studioPageKey = pathname?.includes('/music-video') ? 'music-video' : 'video-extend';
  const showcaseItems = useShowcaseVideos("workspace", studioPageKey, isStudioRoute);

  return (
    <div className="workspace-theme flex h-[100dvh] flex-row overflow-hidden bg-workspace text-neutral-50">
      <div className="relative hidden h-full shrink-0 border-r border-studio-border/40 md:flex">
        <WorkspaceSidebarChrome
          locale={locale}
          dictionary={navDictionary}
          sidebarDictionary={sidebarDictionary}
          brandName={brand.primary_name}
          homeAriaLabel={brand.home_aria_label}
          mode="desktop"
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceHeader
          locale={locale}
          headerDictionary={headerDictionary}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          upgradeEntrySurface="workspace_product_top_bar_credits"
        />
        <main
          className={cn(
            // relative：让 sr-only 等 absolute 子元素以 main 为包含块，避免溢出到 document 造成底部空白滚动
            "relative min-h-0 flex-1 bg-workspace",
            isStudioRoute ? "overflow-hidden" : "overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent",
          )}
        >
          {isStudioRoute ? (
            <div className="grid h-full min-h-0 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[2fr_3fr] lg:overflow-hidden">
              <div className="flex min-h-[600px] flex-col overflow-hidden lg:min-h-0">{children}</div>
              <WorkspaceStudioPanel
                locale={locale}
                dictionary={fullDictionary.tools.workspace.studio}
                creationsDictionary={fullDictionary.tools.workspace.creations}
                cardDictionary={fullDictionary.tools.imageToVideo.interface.tasksPanel.card}
                templateVideos={showcaseItems.map((item, index) => ({
                  video: item.videoUrl,
                  poster: item.posterUrl ?? "",
                  label: fullDictionary.marketing.raindanceHome.showcase.items[index]?.alt
                    ?? fullDictionary.tools.workspace.studio.templates.videoAlt,
                }))}
              />
            </div>
          ) : children}
        </main>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className={cn(
            "w-[min(280px,100vw)] border-studio-border bg-sidebar p-0 text-neutral-50",
            "workspace-theme",
          )}
        >
          <SheetTitle className="sr-only">{navDictionary.home}</SheetTitle>
          <WorkspaceSidebarChrome
            locale={locale}
            dictionary={navDictionary}
            sidebarDictionary={sidebarDictionary}
            brandName={brand.primary_name}
            homeAriaLabel={brand.home_aria_label}
            className="w-full border-0 shadow-none"
            mode="mobile"
            onNavigate={() => setMobileNavOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
