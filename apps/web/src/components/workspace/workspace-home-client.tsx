"use client";

import { Fragment, type ReactNode } from "react";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { Footer } from "@/components/layout/footer";
import { VideoExtensionWorkspace } from "@/components/video-extend/video-extension-workspace";
import { WorkspaceStudioPanel } from "@/components/workspace/studio/workspace-studio-panel";
import { useLocale } from "@/hooks";
import { useShowcaseVideos } from "@/hooks/use-showcase-videos";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { MARKETING_MEDIA } from "@/config/marketing-media";

interface WorkspaceHomeClientProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary;
  /**
   * landing：工作台 + 营销内容同屏结构（仅 `/`）；
   * embedded：仅工作台表单，由 WorkspaceShell 提供两栏布局（如 `/video-extend`）。
   */
  variant?: "landing" | "embedded";
  /** 首屏下方的营销内容（服务端渲染后传入） */
  landing?: ReactNode;
  startAnchorId?: string;
}

export const HOME_START_ANCHOR_ID = "home-start";

export function WorkspaceHomeClient({
  locale,
  dictionary,
  variant = "embedded",
  landing,
  startAnchorId = HOME_START_ANCHOR_ID,
}: WorkspaceHomeClientProps) {
  const { dictionary: fullDictionary } = useLocale();
  const showcaseItems = useShowcaseVideos("workspace", "home", variant === "landing");
  const { data: user } = useUserBootstrap();
  // 营销文案仅面向未登录访客；服务端 HTML 始终包含（Googlebot 为未登录态），登录用户在客户端拿到身份后隐藏
  const showLanding = !user?.authenticated;

  if (variant === "embedded") {
    return <VideoExtensionWorkspace locale={locale} dictionary={dictionary} />;
  }

  const studioDictionary = fullDictionary.tools.workspace.studio;

  return (
    <>
      {/* 首屏：桌面端固定为视口高度，内部面板各自滚动；移动端自然流式排列（表单 → 示例） */}
      <div
        id={startAnchorId}
        className="grid grid-cols-1 gap-4 p-4 lg:h-[calc(100dvh-65px)] lg:grid-cols-[2fr_3fr] lg:overflow-hidden"
      >
        <div className="flex min-h-[600px] flex-col overflow-hidden lg:min-h-0">
          <VideoExtensionWorkspace locale={locale} dictionary={dictionary} />
        </div>

        <WorkspaceStudioPanel
          heading={dictionary.title}
          headingAlign="center"
          locale={locale}
          dictionary={studioDictionary}
          creationsDictionary={fullDictionary.tools.workspace.creations}
          cardDictionary={fullDictionary.tools.imageToVideo.interface.tasksPanel.card}
          templateVideos={variant === "landing"
            ? [{
                video: MARKETING_MEDIA.videoExtendHome.workspaceFeaturedDemo.videoUrl,
                poster: MARKETING_MEDIA.videoExtendHome.workspaceFeaturedDemo.posterUrl,
                label: studioDictionary.templates.videoAlt,
              }]
            : showcaseItems.map((item, index) => ({
                video: item.videoUrl,
                poster: item.posterUrl ?? "",
                label: fullDictionary.marketing.raindanceHome.showcase.items[index]?.alt
                  ?? studioDictionary.templates.videoAlt,
              }))}
        />
      </div>

      {/* landing 来自服务端的 RSC 元素，流式渲染时可能以 Lazy 形式到达；
          用带 key 的 Fragment 包一层，避免它作为兄弟节点被误报 "unique key" 警告 */}
      {showLanding ? <Fragment key="home-landing">{landing}</Fragment> : null}

      {/* 登录后与其它工作台页面一致，不显示 Footer；法律与客服入口在头像菜单中 */}
      {showLanding ? (
        <Footer
          dictionary={fullDictionary.footer}
          brandDictionary={fullDictionary.component.layout.footer}
          currentLocale={locale}
        />
      ) : null}
    </>
  );
}
