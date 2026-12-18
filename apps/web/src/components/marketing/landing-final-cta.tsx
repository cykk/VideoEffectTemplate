"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@markless/shared/src/lib/utils";

export interface LandingFinalCtaProps {
  title: string;
  subtitle: string;
  buttonText: string;
  /** 点击按钮后滚动到的元素 id（不含 #） */
  scrollTargetId: string;
  /** 供外层 section `aria-labelledby` 使用 */
  headingId?: string;
  className?: string;
  /** 覆盖默认按钮样式（默认实心 Cyan，对齐设计 token） */
  buttonClassName?: string;
}

/**
 * 营销页底部收尾 CTA（结构对齐 mp3totextio；实心 Cyan + 明确 hover，深色工作台皮肤）。
 */
export function LandingFinalCta({
  title,
  subtitle,
  buttonText,
  scrollTargetId,
  headingId = "landing-final-cta",
  className,
  buttonClassName,
}: LandingFinalCtaProps) {
  const scrollToTarget = () => {
    document.getElementById(scrollTargetId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <div
      className={cn(
        "relative mx-auto max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-panel px-6 py-10 text-center shadow-xl shadow-black/30 sm:px-10 lg:px-12 lg:py-14",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 -top-24 h-56 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.22),rgba(6,182,212,0.08)_45%,transparent_75%)]"
        aria-hidden="true"
      />
      <div className="relative z-10 mx-auto max-w-2xl space-y-6">
        <div className="space-y-3">
          <h2
            id={headingId}
            className="text-2xl font-bold tracking-tight text-neutral-50 sm:text-3xl"
          >
            {title}
          </h2>
          <p className="mx-auto max-w-xl text-base leading-7 text-neutral-400 sm:text-lg">
            {subtitle}
          </p>
        </div>

        <Button
          type="button"
          variant="default"
          size="lg"
          onClick={scrollToTarget}
          className={cn(
            "h-12 rounded-full px-8 text-base font-semibold text-cta-foreground shadow-sm transition-all hover:shadow-md hover:scale-[1.02] active:scale-[0.98] sm:h-14 sm:px-10 sm:text-lg",
            buttonClassName,
          )}
        >
          {buttonText}
        </Button>
      </div>
    </div>
  );
}