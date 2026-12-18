"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@markless/shared/src/lib/utils";

interface MarketingLoopVideoProps {
  src: string;
  poster?: string;
  /** 无障碍标签，对应 landing keyFeatures item 的 videoAlt */
  label: string;
  className?: string;
}

/**
 * 营销落地页循环演示视频：行为与首屏 StudioDemoVideo 一致（静音循环、视口内自动播放）；
 * 不包含 Original/Extended 分段条。
 */
export function MarketingLoopVideo({ src, poster, label, className }: MarketingLoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          void element.play().catch(() => undefined);
        } else {
          element.pause();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <video
      ref={ref}
      className={cn("size-full object-cover", className)}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      autoPlay={!reducedMotion}
      controls={reducedMotion}
      preload="metadata"
      aria-label={label}
    />
  );
}