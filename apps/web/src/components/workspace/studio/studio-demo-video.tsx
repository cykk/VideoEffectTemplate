"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface StudioDemoVideoSegmentLabels {
  original: string;
  extended: string;
  extendedCaption: string;
}

interface StudioDemoVideoProps {
  video: string;
  poster: string;
  label: string;
  segmentLabels: StudioDemoVideoSegmentLabels;
}

type DemoPhase = "original" | "extended";

function resolvePhase(currentTime: number, duration: number): DemoPhase {
  if (!Number.isFinite(duration) || duration <= 0) return "original";
  return currentTime < duration / 2 ? "original" : "extended";
}

/**
 * 首屏演示视频：静默循环自动播放，滚出视口时暂停；
 * 用户开启「减少动态效果」时不自动播放，改为显示原生控件。
 * 展示 Original / Extended 分段条，并按播放进度切换左上角阶段角标。
 */
export function StudioDemoVideo({ video, poster, label, segmentLabels }: StudioDemoVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [phase, setPhase] = useState<DemoPhase>("original");
  const [progress, setProgress] = useState(0);

  const syncFromVideo = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    const { currentTime, duration } = element;
    setPhase(resolvePhase(currentTime, duration));
    if (Number.isFinite(duration) && duration > 0) {
      setProgress(Math.min(1, Math.max(0, currentTime / duration)));
    } else {
      setProgress(0);
    }
  }, []);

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

  const phaseLabel = phase === "original" ? segmentLabels.original : segmentLabels.extended;

  return (
    <div className="overflow-hidden rounded-xl border border-white/5 bg-elevated">
      <div className="relative aspect-video bg-neutral-950">
        <video
          ref={ref}
          className="aspect-video h-full w-full object-contain"
          src={video}
          poster={poster}
          muted
          loop
          playsInline
          autoPlay={!reducedMotion}
          controls={reducedMotion}
          preload="metadata"
          aria-label={label}
          onLoadedMetadata={syncFromVideo}
          onTimeUpdate={syncFromVideo}
          onSeeked={syncFromVideo}
        />
        <span
          className="absolute left-3 top-3 rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-white"
          aria-live="polite"
        >
          {phaseLabel}
        </span>
      </div>

      <div className="px-3 pb-3 pt-2">
        <div className="relative w-full" role="presentation" aria-hidden="true">
          <div className="flex h-1 w-full overflow-hidden rounded-full">
            <span className="h-full w-1/2 bg-neutral-500" />
            <span className="h-full w-1/2 bg-primary" />
          </div>
          <span
            className="pointer-events-none absolute top-1/2 h-2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_3px_rgba(0,0,0,0.4)]"
            style={{ left: `${progress * 100}%` }}
          />
        </div>
        <div className="relative mt-2 h-4 text-xs">
          <span className="text-neutral-400">{segmentLabels.original}</span>
          <span className="absolute left-1/2 font-medium text-primary">
            {segmentLabels.extendedCaption}
          </span>
        </div>
      </div>
    </div>
  );
}