import { randomUUID } from "node:crypto";
import { waffoRequest } from "./client";

export type WaffoPromptVerdict = {
  action: "allow" | "review" | "block";
  reasonCode: string;
  requestId: string;
};

export class WaffoPromptSafetyError extends Error {
  constructor(readonly reason: "blocked" | "review" | "unavailable", readonly requestId?: string) {
    super(reason === "blocked"
      ? "app.ai.jobs.error.moderationDenied"
      : reason === "review"
        ? "app.ai.jobs.error.moderationReview"
        : "app.ai.jobs.error.moderationUnavailable");
    this.name = "WaffoPromptSafetyError";
  }
}

export async function screenPromptWithWaffo(prompt: string): Promise<WaffoPromptVerdict> {
  try {
    const verdict = await waffoRequest<WaffoPromptVerdict>("/v1/actions/verification/scan-prompt", {
      prompt,
      locale: "en",
      semantic: "enforce",
    }, undefined, {
      idempotencyKey: `waffo-prompt-sift-${randomUUID()}`,
    });
    if (verdict.action === "allow" && verdict.requestId) return verdict;
    if (verdict.action === "block") throw new WaffoPromptSafetyError("blocked", verdict.requestId);
    throw new WaffoPromptSafetyError("review", verdict.requestId);
  } catch (error) {
    if (error instanceof WaffoPromptSafetyError) throw error;
    throw new WaffoPromptSafetyError("unavailable");
  }
}
