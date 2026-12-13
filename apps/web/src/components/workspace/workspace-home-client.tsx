"use client";

import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { VideoExtensionWorkspace } from "@/components/video-extend/video-extension-workspace";

interface WorkspaceHomeClientProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary;
}

export function WorkspaceHomeClient({ locale, dictionary }: WorkspaceHomeClientProps) {
  return <VideoExtensionWorkspace locale={locale} dictionary={dictionary} />;
}
