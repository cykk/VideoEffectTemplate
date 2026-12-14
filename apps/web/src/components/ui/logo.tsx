import * as React from "react";
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";
import { cn } from "@markless/shared/src/lib/utils";

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  showText?: boolean;
}

interface BrandWordmarkProps {
  brandName: string;
  supportLabel?: string;
  variant?: "dark" | "light";
  textSize?: "sm" | "md";
  className?: string;
  hideOnMobile?: boolean;
}

/** Reeloop mark built from two linked loops. */
export function LogoMark(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M17.9 9.2A7.1 7.1 0 0 0 5.5 8.1M5.5 8.1V4.8M5.5 8.1h3.4M10.1 18.8a7.1 7.1 0 0 0 12.4 1.1m0 0v3.3m0-3.3h-3.4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 10.1h6.2a3.7 3.7 0 0 1 0 7.4H12a3.7 3.7 0 0 1 0-7.4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 字标：dark 变体使用暖色品牌渐变（Indigo → 洋红 → 粉），light 变体用于深色底的实色 */
export function BrandWordmark({
  brandName,
  supportLabel,
  variant = "dark",
  textSize = "md",
  className,
  hideOnMobile = false,
}: BrandWordmarkProps) {
  const wordmarkColor =
    variant === "light" ? "text-neutral-100" : "text-brand-warm";

  return (
    <span
      translate="no"
      className={cn(
        "notranslate font-semibold tracking-normal",
        textSize === "sm" ? "text-xl" : "text-2xl",
        hideOnMobile && "hidden sm:inline",
        wordmarkColor,
        className
      )}
    >
      {brandName}
      {supportLabel}
    </span>
  );
}

export function LogoWordmark({ className = "", variant = "dark" }: { className?: string; variant?: "dark" | "light" }) {
  return (
    <BrandWordmark
      brandName={BRAND_CONFIG.primaryName}
      supportLabel={BRAND_CONFIG.wordmarkSuffix}
      variant={variant}
      textSize="sm"
      className={cn("text-xl font-bold tracking-tight", className)}
    />
  );
}

export function Logo({ className = "", showText = true, ...props }: LogoProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <LogoMark className="flex-shrink-0 text-primary" {...props} />
      {showText ? <LogoWordmark /> : null}
    </div>
  );
}
