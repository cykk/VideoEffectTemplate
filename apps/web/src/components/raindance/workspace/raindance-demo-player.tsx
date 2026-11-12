"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";

interface RaindanceDemoPlayerProps {
  videoUrl: string;
  posterUrl?: string;
  ariaLabel: string;
}

export function RaindanceDemoPlayer({ videoUrl, posterUrl, ariaLabel }: RaindanceDemoPlayerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [videoKey, setVideoKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    setVideoKey((value) => value + 1);
  }, [videoUrl]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-4 sm:px-6 lg:px-8">
      <div
        className={cn(
          "relative w-full max-w-md overflow-hidden rounded-2xl border border-white/5 bg-neutral-900 transition-all duration-700",
          isLoading ? "scale-[0.98] opacity-50" : "scale-100 opacity-100",
        )}
      >
        {isLoading ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-900/80 backdrop-blur-sm">
            <Loader2 className="h-10 w-10 animate-spin text-platform-cta" aria-hidden="true" />
          </div>
        ) : null}
        <video
          key={videoKey}
          className="aspect-[9/16] w-full bg-black object-contain"
          src={videoUrl}
          poster={posterUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={ariaLabel}
          onLoadedData={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
}
