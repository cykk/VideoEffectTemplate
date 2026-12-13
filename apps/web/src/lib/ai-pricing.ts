export type AiPricingValue = string | number | boolean;
export type AiPricingRule = {
  when: Record<string, AiPricingValue>;
  credits: number;
};

export function resolveDisplayedCredits(
  defaultCredits: number | null | undefined,
  pricingRules: AiPricingRule[] | null | undefined,
  options: Record<string, AiPricingValue>,
): number | null {
  if (!pricingRules?.length) return defaultCredits ?? null;
  const match = pricingRules
    .filter((rule) => Object.entries(rule.when).every(([key, value]) => options[key] === value))
    .sort((left, right) => Object.keys(right.when).length - Object.keys(left.when).length)[0];
  if (!match) return null;
  const specificity = Object.keys(match.when).length;
  if (pricingRules.some((rule) => rule !== match && Object.keys(rule.when).length === specificity
    && Object.entries(rule.when).every(([key, value]) => options[key] === value))) return null;
  return match.credits;
}
