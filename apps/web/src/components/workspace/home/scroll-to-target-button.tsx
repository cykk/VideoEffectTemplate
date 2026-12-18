"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@markless/shared/src/lib/utils";

interface ScrollToTargetButtonProps {
  label: string;
  targetId: string;
  className?: string;
}

/**
 * 营销落地页中段 CTA 按钮（与底部 LandingFinalCta 实心 Cyan 药丸按钮样式保持一致），
 * 点击后平滑滚回顶部工作台。
 */
export function ScrollToTargetButton({
  label,
  targetId,
  className,
}: ScrollToTargetButtonProps) {
  const handleClick = () => {
    document.getElementById(targetId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <Button
      type="button"
      variant="default"
      size="lg"
      onClick={handleClick}
      className={cn(
        "h-12 rounded-full px-8 text-base font-semibold text-cta-foreground shadow-sm transition-all hover:shadow-md hover:scale-[1.02] active:scale-[0.98] sm:h-14 sm:px-10 sm:text-lg",
        className,
      )}
    >
      {label}
    </Button>
  );
}
