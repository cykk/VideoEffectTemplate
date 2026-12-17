"use client";

import { cn } from "@markless/shared/src/lib/utils";
import { useLocale } from "@/hooks/use-locale";

export type PlanType = 'subscription' | 'credits';

interface PlanTypeToggleProps {
  planType: PlanType;
  onPlanTypeChange: (type: PlanType) => void;
  className?: string;
}

export function PlanTypeToggle({
  planType,
  onPlanTypeChange,
  className
}: PlanTypeToggleProps) {
  const { dictionary } = useLocale();
  const dict = dictionary?.pages?.pricing?.planTypeToggle;
  
  return (
    <div className={cn("flex justify-center", className)}>
      <div
        className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1"
        role="tablist"
        aria-label={dict?.subscriptionPlans}
      >
        <button
          type="button"
          role="tab"
          aria-selected={planType === "subscription"}
          onClick={() => onPlanTypeChange("subscription")}
          className={cn(
            "rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 sm:px-6 sm:py-2.5",
            planType === "subscription"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {dict?.subscriptionPlans ?? ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={planType === "credits"}
          onClick={() => onPlanTypeChange("credits")}
          className={cn(
            "rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 sm:px-6 sm:py-2.5",
            planType === "credits"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {dict?.creditPacks ?? ""}
        </button>
      </div>
    </div>
  );
}
