"use client";

import { useEffect, useRef, useState } from "react";

interface StudioDemoVideoProps {
  video: string;
  poster: string;
  label: string;
}

/**
 * 首屏演示视频：静默循环自动播放，滚出视口时暂停；
 * 用户开启「减少动态效果」时不自动播放，改为显示原生控件。
 */
export function StudioDemoVideo({ video, poster, label }: StudioDemoVideoProps) {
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
    <div className="overflow-hidden rounded-xl border border-white/5 bg-elevated">
      <video
        ref={ref}
        className="aspect-video w-full bg-neutral-950 object-contain"
        src={video}
        poster={poster}
        muted
        loop
        playsInline
        autoPlay={!reducedMotion}
        controls={reducedMotion}
        preload="metadata"
        aria-label={label}
      />
    </div>
  );
}
