export const PAYMENT_PROVIDER_REGISTRY = {
  creem: { status: "active" },
  waffo: { status: "active" },
  paypal: { status: "planned" },
} as const;

export type CheckoutProvider = {
  [Provider in keyof typeof PAYMENT_PROVIDER_REGISTRY]:
    typeof PAYMENT_PROVIDER_REGISTRY[Provider]["status"] extends "active" ? Provider : never;
}[keyof typeof PAYMENT_PROVIDER_REGISTRY];

export function isActivePaymentProvider(value: string): value is CheckoutProvider {
  return value in PAYMENT_PROVIDER_REGISTRY
    && PAYMENT_PROVIDER_REGISTRY[value as keyof typeof PAYMENT_PROVIDER_REGISTRY].status === "active";
}
