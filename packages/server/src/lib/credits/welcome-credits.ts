import { CreditService } from "@markless/server/src/lib/credits/service";
import { resolveCheckoutProvider } from "@markless/server/src/lib/payments/routing";
import {
  getWelcomeCreditsAmount,
  isWelcomeCreditsEnabled,
} from "@markless/shared/src/lib/credits/welcome-credits-config";

export async function grantWelcomeCredits(userId: string) {
  if (!userId || !isWelcomeCreditsEnabled()) {
    return null;
  }

  const amount = getWelcomeCreditsAmount();

  const account = await CreditService.getUserCreditAccount(userId);
  const provider = account?.paymentProvider ?? resolveCheckoutProvider('one_time');
  return CreditService.grantCredits({
    userId,
    amount,
    source: "bonus",
    type: "bonus",
    description: `Welcome bonus credits (${amount})`,
    metadata: {
      provider,
      reason: "signup_welcome",
      category: "welcome_bonus",
      amount,
    },
    idempotencyKey: `welcome-credits:${userId}:v1`,
  });
}
