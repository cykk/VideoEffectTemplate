import { getDictionary } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import {
  getDisplayPlanIdFromSubscriptionPlanId,
  type DisplayPlanId,
} from "@markless/shared/src/lib/pricing/display-plans";

const TIER_PLAN_IDS: DisplayPlanId[] = ["basic", "pro", "ultra"];

export function formatSubscriptionDisplayLabel(
  locale: Locale,
  input: {
    planId?: string | null;
    interval?: string | null;
    fallbackPlanName?: string | null;
  },
): string | null {
  if (!input.planId && !input.fallbackPlanName) {
    return null;
  }

  const dictionary = getDictionary(locale);
  const displayId = getDisplayPlanIdFromSubscriptionPlanId(input.planId);
  const plans = dictionary.pages.pricing.subscriptionGrid.plans;
  const billingInterval = dictionary.pages.membership.subscriptionPage.details.billingInterval;

  let tierName: string;
  if (TIER_PLAN_IDS.includes(displayId)) {
    tierName = plans[displayId].name;
  } else if (input.fallbackPlanName) {
    tierName = input.fallbackPlanName;
  } else {
    tierName = input.planId ?? "";
  }

  const intervalKey = input.interval === "year" ? "year" : "month";
  return `${tierName} · ${billingInterval[intervalKey]}`;
}