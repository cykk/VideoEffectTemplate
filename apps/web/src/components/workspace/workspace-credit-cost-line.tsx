import { Zap } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";

interface WorkspaceCreditCostLineProps {
  costLabel: string;
  creditsLabel: string;
  amount: number | null;
  className?: string;
}

/** 与 Zeovid 生成底栏一致的积分消耗展示 */
export function WorkspaceCreditCostLine({
  costLabel,
  creditsLabel,
  amount,
  className,
}: WorkspaceCreditCostLineProps) {
  if (amount === null) return null;

  return (
    <div className={cn("flex items-center gap-2 text-sm text-neutral-300", className)}>
      <Zap
        className="h-4 w-4 fill-cyan-500/10 text-cyan-500 dark:fill-cyan-400/10 dark:text-cyan-400"
        aria-hidden="true"
      />
      <span>
        {costLabel}:{" "}
        <span className="font-semibold">
          {amount} {creditsLabel}
        </span>
      </span>
    </div>
  );
}