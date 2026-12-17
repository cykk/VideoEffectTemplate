"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Crown, Sparkles } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";
import type { Locale } from "@markless/shared/src/i18n/types";
import { SUBSCRIPTION_STATUS } from "@markless/shared/src/constants/subscription";
import { CreditsPageClient } from "@/components/settings/credits-page-client";
import { SubscriptionPageClient } from "@/components/settings/subscription-page-client";
import { BillingHistory } from "@/components/settings/billing-history";
import { SettingsSection } from "@/components/settings/settings-section";
import { CreditsRechargeButton } from "@/components/settings/credits-recharge-button";
import { SubscriptionUpgradeButton } from "@/components/settings/subscription-upgrade-button";
import { useLocale } from "@/hooks/use-locale";
import { useApiResource } from "@/hooks/use-api-resource";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { formatAppDate, formatAppNumber } from "@/lib/formatters";
import { formatSubscriptionDisplayLabel } from "@/lib/format-subscription-display-label";

type CreditsHistoryData = {
  balance: { total: number; plan: number; pack: number; bonus: number };
};

type SubscriptionDetailData = {
  subscription: {
    planId: string;
    planName: string;
    status: string;
    interval: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: number;
  } | null;
};

const BILLING_PANEL_IDS = ["subscription", "credits", "billing-history"] as const;
type BillingPanelId = (typeof BILLING_PANEL_IDS)[number];

function parseBillingPanelFromHash(hash: string): BillingPanelId | null {
  const id = hash.replace(/^#/, "");
  return BILLING_PANEL_IDS.includes(id as BillingPanelId)
    ? (id as BillingPanelId)
    : null;
}

export function BillingPageContent({ locale }: { locale: Locale }) {
  const { dictionary } = useLocale();
  const pageDict = dictionary.pages.membership.page;
  const subscriptionDict = dictionary.pages.membership.subscriptionPage;
  const billingDict = dictionary.pages.membership.billingHistory;
  const { data: bootstrap } = useUserBootstrap();
  const { data: creditsData } = useApiResource<CreditsHistoryData>("/api/user/credits/history");
  const { data: subscriptionData } =
    useApiResource<SubscriptionDetailData>("/api/user/subscription/detail");

  const [activePanel, setActivePanel] = useState<BillingPanelId>(() => {
    if (typeof window === "undefined") {
      return "subscription";
    }
    return parseBillingPanelFromHash(window.location.hash) ?? "subscription";
  });

  const totalCredits =
    creditsData?.balance.total ?? bootstrap?.credits ?? 0;
  const subscription = subscriptionData?.subscription ?? null;
  const hasActiveSubscription =
    subscription?.status === SUBSCRIPTION_STATUS.ACTIVE;
  const planLabel =
    subscription && hasActiveSubscription
      ? (formatSubscriptionDisplayLabel(locale, {
          planId: subscription.planId,
          interval: subscription.interval,
          fallbackPlanName: subscription.planName,
        }) ?? pageDict.summary.freePlan)
      : pageDict.summary.freePlan;
  const periodEnd = subscription?.currentPeriodEnd
    ? formatAppDate(subscription.currentPeriodEnd, locale)
    : null;

  const tabItems = useMemo(
    () =>
      [
        {
          id: "subscription" as const,
          label: pageDict.billingNav.subscription,
          tabId: "billing-tab-subscription",
          panelId: "billing-panel-subscription",
        },
        {
          id: "credits" as const,
          label: pageDict.billingNav.credits,
          tabId: "billing-tab-credits",
          panelId: "billing-panel-credits",
        },
        {
          id: "billing-history" as const,
          label: pageDict.billingNav.paymentHistory,
          tabId: "billing-tab-billing-history",
          panelId: "billing-panel-billing-history",
        },
      ] as const,
    [
      pageDict.billingNav.credits,
      pageDict.billingNav.paymentHistory,
      pageDict.billingNav.subscription,
    ],
  );

  const selectPanel = useCallback((panel: BillingPanelId) => {
    setActivePanel(panel);
    if (typeof window === "undefined") return;
    const url = `${window.location.pathname}${window.location.search}#${panel}`;
    window.history.replaceState(null, "", url);
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const panel = parseBillingPanelFromHash(window.location.hash);
      if (panel) {
        setActivePanel(panel);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const activeTabMeta = tabItems.find((item) => item.id === activePanel)!;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="mb-2 text-2xl font-bold text-foreground">
          {pageDict.header.title}
        </h1>
        <p className="text-base text-muted-foreground">{pageDict.header.subtitle}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard
          icon={Sparkles}
          label={pageDict.overviewCards.credits.label}
          value={formatAppNumber(totalCredits, locale)}
          action={<CreditsRechargeButton locale={locale} />}
        />
        <SummaryCard
          icon={Crown}
          label={pageDict.overviewCards.plan.label}
          value={planLabel}
          action={
            hasActiveSubscription ? (
              <SubscriptionUpgradeButton locale={locale} />
            ) : (
              <button
                type="button"
                onClick={() => selectPanel("subscription")}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {pageDict.overviewCards.plan.button}
              </button>
            )
          }
        />
        {periodEnd && hasActiveSubscription ? (
          <SummaryCard
            icon={Calendar}
            label={pageDict.summary.nextBilling}
            value={periodEnd}
            muted
          />
        ) : null}
      </div>

      <div className="space-y-4">
        <div
          role="tablist"
          aria-label={pageDict.billingNav.ariaLabel}
          className="sticky top-16 z-10 -mx-1 flex gap-1 overflow-x-auto border-b border-studio-border bg-studio-black/95 px-1 backdrop-blur-sm"
        >
          {tabItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={item.tabId}
              aria-selected={activePanel === item.id}
              aria-controls={item.panelId}
              tabIndex={activePanel === item.id ? 0 : -1}
              onClick={() => selectPanel(item.id)}
              className={cn(
                "shrink-0 cursor-pointer border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                activePanel === item.id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={activeTabMeta.panelId}
          aria-labelledby={activeTabMeta.tabId}
        >
          {activePanel === "subscription" ? (
            <SettingsSection
              id="subscription"
              title={subscriptionDict.header.title}
              hideTitle
            >
              <SubscriptionPageClient locale={locale} embedded />
            </SettingsSection>
          ) : null}

          {activePanel === "credits" ? (
            <SettingsSection
              id="credits"
              title={pageDict.creditsTab.title}
              hideTitle
            >
              <CreditsPageClient locale={locale} embedded />
            </SettingsSection>
          ) : null}

          {activePanel === "billing-history" ? (
            <SettingsSection
              id="billing-history"
              title={billingDict.title}
              hideTitle
            >
              <BillingHistory dict={billingDict} locale={locale} embedded />
            </SettingsSection>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  action,
  muted,
}: {
  icon: typeof Sparkles;
  label: string;
  value: string;
  action?: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-muted p-2">
          <Icon className="size-5 text-foreground/80" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p
            className={cn(
              "mt-1 truncate font-semibold text-foreground",
              muted ? "text-base" : "text-2xl tabular-nums",
            )}
          >
            {value}
          </p>
        </div>
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}