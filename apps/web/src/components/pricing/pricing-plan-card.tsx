"use client";

import type { MouseEvent } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { cn } from "@markless/shared/src/lib/utils";
import { Button } from "@/components/ui/button";
import { PricingPriceDisplay } from "@/components/pricing/pricing-price-display";
import type {
  DisplayPlanId,
  PricingDisplayValues,
} from "@markless/shared/src/lib/pricing/display-plans";

interface PricingPlanCardProps {
  name: string;
  description: string;
  features: string[];
  pricing: PricingDisplayValues;
  freeNote?: string;
  ctaLabel: string;
  processingLabel?: string;
  popularLabel?: string;
  popular?: boolean;
  planTier: DisplayPlanId;
  isSelected?: boolean;
  onSelect?: () => void;
  isCurrentPlan?: boolean;
  isLoading?: boolean;
  onCtaClick?: () => void;
  onCtaNavigate?: () => void;
  ctaHref?: string;
  checkoutDisabled?: boolean;
  /** Tighter spacing for use inside dialogs. */
  compact?: boolean;
  className?: string;
}

function getTierCardSurfaceClass(planTier: DisplayPlanId, compact?: boolean): string {
  switch (planTier) {
    case "pro":
      return compact
        ? "border-primary/40 bg-card ring-1 ring-inset ring-primary/15"
        : "border-primary bg-primary/5";
    case "ultra":
      return compact ? "border-indigo-400/60 bg-card" : "border-indigo-400 bg-card";
    case "basic":
    case "free":
    default:
      return "border-border bg-card";
  }
}

function getTierCtaClass(planTier: DisplayPlanId): string {
  switch (planTier) {
    case "pro":
      return "bg-cta text-cta-foreground shadow-sm hover:bg-cta-hover";
    case "ultra":
      return "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90";
    case "basic":
      return "border border-primary/25 bg-primary/10 text-primary shadow-none hover:bg-primary/15";
    case "free":
    default:
      return "border border-border bg-card text-foreground shadow-none hover:bg-muted/40";
  }
}

export function PricingPlanCard({
  name,
  description,
  features = [],
  pricing,
  freeNote,
  ctaLabel,
  processingLabel,
  popularLabel,
  popular = false,
  planTier,
  isSelected = false,
  onSelect,
  isCurrentPlan = false,
  isLoading = false,
  onCtaClick,
  onCtaNavigate,
  ctaHref,
  checkoutDisabled = false,
  compact = false,
  className,
}: PricingPlanCardProps) {
  const isCtaDisabled = isLoading || isCurrentPlan || checkoutDisabled;
  const handleCtaClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onCtaClick?.();
  };

  const ctaClassName = cn(
    "h-11 w-full rounded-lg text-sm font-semibold transition-colors duration-200",
    isCurrentPlan &&
      "cursor-default border border-border bg-muted text-muted-foreground hover:border-border hover:bg-muted hover:text-muted-foreground",
    !isCurrentPlan &&
      !checkoutDisabled &&
      getTierCtaClass(planTier),
    checkoutDisabled &&
      "cursor-not-allowed border-border bg-muted text-muted-foreground/70 hover:border-border hover:bg-muted hover:text-muted-foreground/70"
  );

  const ctaButton = (
    <Button
      type="button"
      className={ctaClassName}
      onClick={handleCtaClick}
      disabled={isCtaDisabled}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          {processingLabel ?? ctaLabel}
        </>
      ) : (
        ctaLabel
      )}
    </Button>
  );

  return (
    <div
      className={cn("relative", compact ? "h-auto" : "h-full", popular && "mt-3")}
    >
      {popular && popularLabel ? (
        <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white bg-primary px-3.5 py-1 text-xs font-semibold text-white shadow-sm">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {popularLabel}
          </span>
        </div>
      ) : null}

      <div
        onClick={onSelect}
        className={cn(
          "relative flex cursor-pointer flex-col rounded-2xl border-2 shadow-sm",
          compact ? "h-auto" : "h-full",
          compact ? "p-5" : "p-6",
          " transition-[border-color,box-shadow] duration-300 ease-out hover:shadow-md",
          getTierCardSurfaceClass(planTier, compact),
          isSelected && "ring-2 ring-inset ring-primary/30",
          !isSelected && "hover:ring-1 hover:ring-inset hover:ring-primary/20",
          className
        )}
      >
        <div className={cn("text-center", compact ? "mb-3" : "mb-5")}>
          <h3 className={cn("font-bold text-foreground", compact ? "text-xl" : "text-2xl")}>
            {name}
          </h3>
          {description ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>

        <PricingPriceDisplay
          pricing={pricing}
          freeNote={freeNote}
          className={compact ? "mb-4 py-1" : "mb-5 py-2"}
        />

        <div className={compact ? "mb-4" : "mb-5"} onClick={(event) => event.stopPropagation()}>
          {ctaHref && !isCurrentPlan ? (
            <Button asChild className={ctaClassName}>
              <Link href={ctaHref} onClick={onCtaNavigate}>
                {ctaLabel}
              </Link>
            </Button>
          ) : (
            ctaButton
          )}
        </div>

        <ul
          className={cn(
            "text-left",
            compact ? "mt-1 space-y-2" : "mt-2 flex-1 space-y-3",
          )}
        >
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <Check
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className="text-sm leading-relaxed text-muted-foreground">
                {feature}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}