"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Zap } from "lucide-react";
import { getDictionary } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { AppUpgradeDialog } from "@/components/pricing/app-upgrade-dialog";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { useUserCredits } from "@/hooks/use-user-credits";

interface CreditDisplayProps {
  /** 首屏积分（通常来自 bootstrap） */
  credits?: number;
  locale: Locale;
  mode?: "marketing" | "app";
  /** 由父级接管升级弹窗时传入（如工作台 Header） */
  onRequestPricing?: () => void;
  upgradeEntrySurface?: string;
}

function isCreditsManagementPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.includes("/settings/credits") || pathname.includes("/settings/billing");
}

export function CreditDisplay({
  credits: initialCredits = 0,
  locale,
  mode = "app",
  onRequestPricing,
  upgradeEntrySurface = "header_credit_badge",
}: CreditDisplayProps) {
  const dictionary = getDictionary(locale);
  const pathname = usePathname();
  const { data: bootstrap } = useUserBootstrap();
  const canSeedCreditsFromBootstrap =
    bootstrap?.authenticated === true && bootstrap.creditsBreakdown !== null;
  const { data: creditsData } = useUserCredits({
    enabled: bootstrap?.authenticated ?? false,
    initialData: canSeedCreditsFromBootstrap
      ? {
          credits: bootstrap.credits,
          creditsBreakdown: bootstrap.creditsBreakdown,
        }
      : initialCredits > 0
        ? { credits: initialCredits, creditsBreakdown: null }
        : null,
  });

  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const credits = creditsData?.credits ?? initialCredits;
  const pricingDisabled = mode !== "app" || isCreditsManagementPath(pathname);
  const title = dictionary.pages.membership.page.header.manageCreditsTitle;

  const openPricing = () => {
    if (pricingDisabled) return;
    if (onRequestPricing) {
      onRequestPricing();
      return;
    }
    setIsPricingModalOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={openPricing}
        className={cn(
          "group flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-all duration-300",
          pricingDisabled ? "cursor-default" : "cursor-pointer",
          "text-neutral-600 dark:text-neutral-300",
        )}
        title={pricingDisabled ? undefined : title}
      >
        <Zap
          className={cn(
            "h-4 w-4 transition-all",
            !pricingDisabled && "group-hover:scale-110",
            "text-cyan-500 fill-cyan-500/10 dark:text-cyan-400 dark:fill-cyan-400/10",
          )}
          aria-hidden="true"
        />
        <span
          className={cn(
            "text-sm font-semibold tabular-nums transition-colors",
            "text-cyan-600 dark:text-cyan-400",
            !pricingDisabled && "group-hover:text-cyan-500 dark:group-hover:text-cyan-300",
          )}
        >
          {credits.toLocaleString(locale)}
        </span>
      </button>

      {!pricingDisabled && !onRequestPricing ? (
        <AppUpgradeDialog
          open={isPricingModalOpen}
          onOpenChange={setIsPricingModalOpen}
          entrySurface={upgradeEntrySurface}
        />
      ) : null}
    </>
  );
}