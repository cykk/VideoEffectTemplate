export const ULTRA_YEARLY_REVENUE_USD = 540
export const ULTRA_YEARLY_CREDITS = 24_000
export const VIDEO_EXTENSION_TARGET_GROSS_MARGIN = 0.65

export const ULTRA_REVENUE_PER_CREDIT_USD = ULTRA_YEARLY_REVENUE_USD / ULTRA_YEARLY_CREDITS
export const MODEL_COST_BUDGET_PER_CREDIT_USD =
  ULTRA_REVENUE_PER_CREDIT_USD * (1 - VIDEO_EXTENSION_TARGET_GROSS_MARGIN)

export function creditsForProviderCost(providerCostUsd: number): number {
  if (!Number.isFinite(providerCostUsd) || providerCostUsd < 0) {
    throw new Error("Provider cost must be a finite non-negative amount")
  }
  if (providerCostUsd === 0) return 0
  return Math.ceil(providerCostUsd / MODEL_COST_BUDGET_PER_CREDIT_USD)
}
