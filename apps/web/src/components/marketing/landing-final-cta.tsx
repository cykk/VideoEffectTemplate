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
  /** 默认略暗 Cyan 底 + Indigo 描边，与顶栏实心 Sign up 区分 */
  buttonClassName?: string;
}

/** cta 色阶半透明（cyan-500），primary 描边区分顶栏实心 Sign up；须带 dark: */
const landingFinalCtaButtonClassName =
  "h-12 rounded-full border border-primary/55 bg-cyan-500/45 px-8 text-base font-semibold text-white shadow-[inset_0_0_16px_rgb(99_102_241_/_0.1),0_0_20px_rgb(6_182_212_/_0.16)] hover:border-primary/70 hover:bg-cyan-500/55 hover:text-white hover:shadow-[inset_0_0_20px_rgb(99_102_241_/_0.12),0_0_24px_rgb(6_182_212_/_0.22)] dark:border-primary/55 dark:bg-cyan-500/45 dark:hover:border-primary/70 dark:hover:bg-cyan-500/55 dark:hover:text-white sm:h-14 sm:px-10 sm:text-lg";

/**
 * 营销页底部收尾 CTA（结构对齐 mp3totextio LandingFinalCTA；深色工作台皮肤）。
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
        "mx-auto max-w-4xl rounded-3xl border border-white/5 bg-panel px-6 py-10 text-center shadow-md sm:px-10 lg:px-12 lg:py-12",
        className,
      )}
    >
      <div className="mx-auto max-w-2xl space-y-6">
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
          variant="ghost"
          size="lg"
          onClick={scrollToTarget}
          className={cn(landingFinalCtaButtonClassName, buttonClassName)}
        >
          {buttonText}
        </Button>
      </div>
    </div>
  );
}