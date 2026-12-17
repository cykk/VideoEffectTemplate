"use client";

import type { AppUpgradeDialogDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";

interface AppUpgradeDialogHeaderProps {
  dictionary: AppUpgradeDialogDictionary;
  className?: string;
}

export function AppUpgradeDialogHeader({
  dictionary,
  className,
}: AppUpgradeDialogHeaderProps) {
  return (
    <header
      className={cn(
        "shrink-0 border-b border-border bg-gradient-to-b from-primary/8 to-card px-6 pb-4 pt-6 sm:px-8 sm:pb-5 sm:pt-7",
        className,
      )}
    >
      <h2 className="pr-10 text-center text-xl font-bold tracking-tight text-foreground sm:pr-12 sm:text-2xl">
        {dictionary.title}
      </h2>
    </header>
  );
}