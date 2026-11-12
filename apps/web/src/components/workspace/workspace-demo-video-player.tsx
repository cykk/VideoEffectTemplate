"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";

interface WorkspaceDemoVideoPlayerProps {
  videoUrl: string;
  posterUrl?: string;
  label: string;
}

/** 未登录时右侧面板的自动播放演示视频（规格取自 zeovid `demo-video-player.tsx`）。 */
export function WorkspaceDemoVideoPlayer({ videoUrl, posterUrl, label }: WorkspaceDemoVideoPlayerProps) {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
  }, [videoUrl]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-4 sm:px-6 lg:px-8">
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl border border-white/5 bg-neutral-900 transition-all duration-700",
          isLoading ? "scale-[0.98] opacity-50" : "scale-100 opacity-100",
        )}
      >
        {isLoading ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-900/80 backdrop-blur-sm">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-400" aria-hidden="true" />
          </div>
        ) : null}
        <video
          key={videoUrl}
          className={cn(
            "h-auto max-h-[70vh] w-full object-contain transition-all duration-700",
            isLoading ? "scale-105 opacity-0" : "scale-100 opacity-100",
          )}
          src={videoUrl}
          poster={posterUrl}
          autoPlay
          muted
          loop
          playsInline
          aria-label={label}
          onPlay={() => setIsLoading(false)}
          onLoadedData={() => setIsLoading(false)}
          onError={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
}
