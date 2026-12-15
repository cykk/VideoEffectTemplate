"use client";

import { useId } from "react";
import { cn } from "@markless/shared/src/lib/utils";
import type { PricingPeriod } from "@markless/shared/src/lib/pricing/i18n-config";

interface BillingToggleProps {
  period: PricingPeriod;
  onPeriodChange: (period: PricingPeriod) => void;
  annualDiscountPercent: number;
  labels: {
    oneTime: string;
    monthly: string;
    annual: string;
    annualSaveBadge: string;
    sectionLabel?: string;
    hint?: string;
  };
  className?: string;
}

const PERIODS: PricingPeriod[] = ["one-time", "monthly", "yearly"];

const PERIOD_TAB_ID: Record<PricingPeriod, string> = {
  "one-time": "one-time",
  monthly: "monthly",
  yearly: "yearly",
};

export function BillingToggle({
  period,
  onPeriodChange,
  annualDiscountPercent,
  labels,
  className,
}: BillingToggleProps) {
  const sectionId = useId();
  const annualSaveLabel = labels.annualSaveBadge.replace(
    "{percent}",
    String(annualDiscountPercent)
  );

  const getPeriodLabel = (value: PricingPeriod) => {
    if (value === "one-time") return labels.oneTime;
    if (value === "monthly") return labels.monthly;
    return labels.annual;
  };

  return (
    <div className={cn("mx-auto w-full max-w-xl space-y-2", className)}>
      {labels.sectionLabel ? (
        <p
          id={sectionId}
          className="text-center text-sm font-medium text-foreground"
        >
          {labels.sectionLabel}
        </p>
      ) : null}
      {labels.hint ? (
        <p className="text-center text-sm text-muted-foreground">{labels.hint}</p>
      ) : null}

      <div
        role="tablist"
        aria-label={labels.sectionLabel ?? "Billing period"}
        aria-labelledby={labels.sectionLabel ? sectionId : undefined}
        className="flex w-full items-stretch rounded-full border border-border bg-muted/80 p-1 shadow-sm"
      >
        {PERIODS.map((value) => {
          const isSelected = period === value;
          const isAnnual = value === "yearly";
          const tabId = `${sectionId}-${PERIOD_TAB_ID[value]}`;

          return (
            <button
              key={value}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onPeriodChange(value)}
              className={cn(
                "relative flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-full px-2 py-2.5 text-base font-medium transition-colors sm:flex-row sm:gap-1.5 sm:px-4",
                "min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                isSelected
                  ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              )}
            >
              <span className="text-center leading-tight">{getPeriodLabel(value)}</span>
              {isAnnual ? (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold leading-none",
                    isSelected
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  )}
                >
                  {annualSaveLabel}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}