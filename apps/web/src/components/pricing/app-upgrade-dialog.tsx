"use client";

import { useCallback, useEffect, useState } from "react";
import { getDisplayPlanIdFromSubscriptionPlanId } from "@markless/shared/src/lib/pricing/display-plans";
import type { PricingPeriod } from "@markless/shared/src/lib/pricing/i18n-config";
import { cn } from "@markless/shared/src/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppUpgradeDialogHeader } from "@/components/pricing/app-upgrade-dialog-header";
import { PricingSubscriptionGrid } from "@/components/pricing/pricing-subscription-grid";
import {
  SubscriptionUpgradeSuccessModal,
  type SubscriptionUpgradeSuccessSummary,
} from "@/components/pricing/subscription-upgrade-success-modal";
import { AuthModal } from "@/components/tools/auth-modal";
import { useAuthAction } from "@/hooks/use-auth-action";
import { useAuthenticatedUserCredits } from "@/hooks/use-authenticated-user-credits";
import { useLocale } from "@/hooks/use-locale";

/** @deprecated 仅用于打开弹窗时默认选中的计费周期（One-Time / Monthly / Yearly） */
export type AppUpgradeDialogTab = "subscription" | "creditPacks";

const EMBEDDED_BILLING_TOGGLE_CLASS = "mb-4";
const EMBEDDED_GRID_CLASS =
  "w-full max-w-none grid-cols-1 items-start gap-x-4 gap-y-5 md:grid-cols-3";

function resolveInitialPeriod(
  defaultTab: AppUpgradeDialogTab | undefined,
  defaultSubscriptionPeriod: PricingPeriod | undefined,
  bootstrapInterval: string | undefined,
): PricingPeriod | undefined {
  if (defaultTab === "creditPacks") {
    return "one-time";
  }
  if (defaultSubscriptionPeriod) {
    return defaultSubscriptionPeriod;
  }
  if (bootstrapInterval === "month") {
    return "monthly";
  }
  if (bootstrapInterval === "year") {
    return "yearly";
  }
  return undefined;
}

interface AppUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entrySurface?: string;
  /** 打开时默认计费周期：`creditPacks` → One-Time，否则 Monthly/Yearly 由订阅或 `defaultSubscriptionPeriod` 决定 */
  defaultTab?: AppUpgradeDialogTab;
  defaultSubscriptionPeriod?: PricingPeriod;
}

export function AppUpgradeDialog({
  open,
  onOpenChange,
  entrySurface = "app_upgrade_dialog",
  defaultTab,
  defaultSubscriptionPeriod,
}: AppUpgradeDialogProps) {
  const { dictionary } = useLocale();
  const dialogDict = dictionary.pages.pricing.appUpgradeDialog;
  const { bootstrap, bootstrapLoading, creditsData, isAuthenticated } =
    useAuthenticatedUserCredits();
  const { showAuthModal, authMode, openSignUp, closeAuth, setAuthMode } = useAuthAction();
  const [upgradeSuccess, setUpgradeSuccess] =
    useState<SubscriptionUpgradeSuccessSummary | null>(null);
  const [gridSessionKey, setGridSessionKey] = useState(0);

  const subscriptionPlanId = bootstrap?.subscription?.planId ?? null;
  const initialPeriod = resolveInitialPeriod(
    defaultTab,
    defaultSubscriptionPeriod,
    bootstrap?.subscription?.interval,
  );
  const currentPlanId = subscriptionPlanId
    ? getDisplayPlanIdFromSubscriptionPlanId(subscriptionPlanId)
    : undefined;

  useEffect(() => {
    if (!open) return;
    setGridSessionKey((key) => key + 1);
  }, [defaultTab, defaultSubscriptionPeriod, open]);

  useEffect(() => {
    if (!bootstrapLoading && bootstrap?.authenticated && showAuthModal) {
      closeAuth(false);
    }
  }, [bootstrap?.authenticated, bootstrapLoading, closeAuth, showAuthModal]);

  const handleRequestAuth = useCallback(
    (intent: Parameters<typeof openSignUp>[0], redirectTo?: string | null) => {
      openSignUp(intent, redirectTo);
    },
    [openSignUp]
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton
          overlayClassName="z-[10000] bg-black/50 backdrop-blur-sm"
          className={cn(
            "z-[10001] flex max-h-[85vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-4xl",
            "[&>[data-slot=dialog-close]]:top-4 [&>[data-slot=dialog-close]]:right-4",
            "[&>[data-slot=dialog-close]]:z-20 [&>[data-slot=dialog-close]]:rounded-lg [&>[data-slot=dialog-close]]:p-2",
          )}
        >
          <DialogTitle className="sr-only">{dialogDict.title}</DialogTitle>
          <DialogDescription className="sr-only">
            {dialogDict.title}
          </DialogDescription>

          <AppUpgradeDialogHeader dictionary={dialogDict} />

          <div className="min-h-0 flex-1 overflow-y-auto bg-muted/15 px-5 pb-6 pt-5 sm:px-6 sm:pb-7">
            <PricingSubscriptionGrid
              key={gridSessionKey}
              dictionary={dictionary.pages.pricing.subscriptionGrid}
              entrySurface={entrySurface}
              currentPlanId={currentPlanId}
              embedded
              includeFreePlan={false}
              onRequestAuth={handleRequestAuth}
              onUpgradeComplete={() => onOpenChange(false)}
              onManageSubscription={() => onOpenChange(false)}
              onUpgradeSuccess={setUpgradeSuccess}
              isAuthenticated={isAuthenticated}
              isBootstrapLoading={bootstrapLoading}
              subscriptionPlanId={subscriptionPlanId}
              initialPeriod={initialPeriod}
              currentCredits={creditsData?.credits ?? null}
              showInlineAuthModal={false}
              billingToggleClassName={EMBEDDED_BILLING_TOGGLE_CLASS}
              gridClassName={EMBEDDED_GRID_CLASS}
            />
          </div>
        </DialogContent>
      </Dialog>

      <AuthModal
        open={showAuthModal}
        onOpenChange={closeAuth}
        mode={authMode}
        onModeChange={setAuthMode}
        dictionary={dictionary.tools?.authModal}
      />

      {upgradeSuccess ? (
        <SubscriptionUpgradeSuccessModal
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setUpgradeSuccess(null);
            }
          }}
          planName={upgradeSuccess.planName}
          interval={upgradeSuccess.interval}
          totalCredits={upgradeSuccess.totalCredits}
          grantedCredits={upgradeSuccess.grantedCredits}
          carriedOverCredits={upgradeSuccess.carriedOverCredits}
        />
      ) : null}
    </>
  );
}