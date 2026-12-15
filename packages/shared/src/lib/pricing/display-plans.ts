import {
  creditPackages,
  getMonthlyEquivalentPrice,
  getProductById,
  subscriptionPlans,
  type CreditPackage,
  type SubscriptionProduct,
} from "@markless/shared/src/lib/products/config";
import type { PricingPeriod } from "@markless/shared/src/lib/pricing/i18n-config";
import enDictionary from "@markless/shared/src/i18n/locales/en.json";

export type DisplayPlanId = "free" | "basic" | "pro" | "ultra";

export interface DisplayPlanTierMapping {
  id: DisplayPlanId;
  tierId?: "tier1" | "tier2" | "tier3" | "tier4" | "tier5" | "tier6";
  popular?: boolean;
}

export const DISPLAY_PLAN_TIERS: DisplayPlanTierMapping[] = [
  { id: "free" },
  { id: "basic", tierId: "tier4" },
  { id: "pro", tierId: "tier5", popular: true },
  { id: "ultra", tierId: "tier6" },
];

export const ONE_TIME_DISPLAY_TIERS: DisplayPlanTierMapping[] = [
  { id: "basic", tierId: "tier4" },
  { id: "pro", tierId: "tier5" },
];

const DISPLAY_PLAN_RANK: Record<DisplayPlanId, number> = {
  free: 0,
  basic: 1,
  pro: 2,
  ultra: 3,
};

export function getDisplayPlanIdFromSubscriptionPlanId(
  planId: string | null | undefined
): DisplayPlanId {
  if (!planId) return "free";
  if (planId.startsWith("tier4:")) return "basic";
  if (planId.startsWith("tier5:")) return "pro";
  if (planId.startsWith("tier6:")) return "ultra";
  return "free";
}

export function isLowerDisplayPlan(
  planId: DisplayPlanId,
  currentPlanId: DisplayPlanId
): boolean {
  return DISPLAY_PLAN_RANK[planId] < DISPLAY_PLAN_RANK[currentPlanId];
}

const ONE_TIME_PRODUCT_BY_TIER: Partial<Record<string, string>> = {
  tier4: "credit_pack_500",
  tier5: "credit_pack_2000",
};

export interface PricingDisplayValues {
  amount: number;
  periodSuffix: string;
  originalAmount?: number;
  billingNote?: string;
  unavailable?: boolean;
}

export function formatUsdPrice(amount: number): string {
  if (Number.isInteger(amount)) {
    return `$${amount}`;
  }

  const rounded = Math.round(amount * 10) / 10;
  if (Number.isInteger(rounded)) {
    return `$${rounded}`;
  }

  return `$${amount.toFixed(2).replace(/\.?0+$/, "")}`;
}

function getTierPlans(tierId: string): {
  monthly: SubscriptionProduct;
  yearly: SubscriptionProduct;
} | null {
  const monthly = subscriptionPlans.find(
    (plan) => plan.id === `${tierId}:monthly` && plan.isActive
  );
  const yearly = subscriptionPlans.find(
    (plan) => plan.id === `${tierId}:yearly` && plan.isActive
  );

  if (!monthly || !yearly) {
    return null;
  }

  return { monthly, yearly };
}

function getOneTimePackage(tierId: string): CreditPackage | null {
  const productId = ONE_TIME_PRODUCT_BY_TIER[tierId];
  if (!productId) {
    return null;
  }

  const product = creditPackages.find(
    (pack) => pack.id === productId && pack.isActive
  );

  return product ?? null;
}

export function getCheckoutProductId(
  tierId: string,
  period: PricingPeriod
): string | null {
  if (period === "monthly") {
    return `${tierId}:monthly`;
  }

  if (period === "one-time") {
    return ONE_TIME_PRODUCT_BY_TIER[tierId] ?? null;
  }

  return `${tierId}:yearly`;
}

export function getRepresentativeAnnualDiscountPercent(): number {
  const plans = getTierPlans("tier5");
  if (!plans) {
    return 40;
  }

  const monthlyAnnualized = plans.monthly.price * 12;
  const savings = monthlyAnnualized - plans.yearly.price;
  return Math.max(0, Math.round((savings / monthlyAnnualized) * 100));
}

export function getDisplayPricingValues(
  tierId: string,
  period: PricingPeriod,
  labels: {
    perMonth: string;
    perYear: string;
    billedYearly: string;
    billedOneTimeYearly: string;
    oneTimeUnavailable: string;
  }
): PricingDisplayValues | null {
  const plans = getTierPlans(tierId);
  if (!plans) {
    return null;
  }

  const { monthly, yearly } = plans;
  const monthlyEquivalent = getMonthlyEquivalentPrice(yearly);

  if (period === "monthly") {
    return {
      amount: monthly.price,
      periodSuffix: labels.perMonth,
    };
  }

  if (period === "one-time") {
    const oneTimePackage = getOneTimePackage(tierId);
    if (!oneTimePackage) {
      return {
        amount: 0,
        periodSuffix: "",
        billingNote: labels.oneTimeUnavailable,
        unavailable: true,
      };
    }

    return {
      amount: oneTimePackage.price,
      periodSuffix: "",
      billingNote: labels.billedOneTimeYearly,
    };
  }

  return {
    amount: monthlyEquivalent,
    periodSuffix: labels.perMonth,
    originalAmount: monthly.price,
    billingNote: labels.billedYearly.replace(
      "{yearlyTotal}",
      formatUsdPrice(yearly.price)
    ),
  };
}

export function getPlanFeatures(tierId: string): string[] {
  const plans = getTierPlans(tierId);
  return plans?.monthly.features ?? [];
}

export function getSubscriptionMonthlyCredits(
  tierId: string,
  period: PricingPeriod
): number | null {
  const productId = getCheckoutProductId(tierId, period);
  if (!productId || period === "one-time") {
    return null;
  }

  const product = getProductById(productId);
  if (!product || product.type !== "subscription") {
    return null;
  }

  return product.interval === "year"
    ? Math.floor(product.creditsPerPeriod / 12)
    : product.creditsPerPeriod;
}

export function resolveSubscriptionPlanFeatures(
  features: string[],
  monthlyCredits: number | null
): string[] {
  if (monthlyCredits === null) {
    return features;
  }

  return features.map((feature, index) => {
    if (index !== 0 || monthlyCredits === null) {
      return feature;
    }

    if (feature.includes("{credits}")) {
      return feature.replace(/\{credits\}/g, String(monthlyCredits));
    }

    return enDictionary.app.billing.catalog.feature.monthlyCredits.replace(
      "{credits}",
      String(monthlyCredits)
    );
  });
}
