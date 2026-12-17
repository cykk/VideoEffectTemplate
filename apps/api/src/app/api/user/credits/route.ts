import { NextRequest } from "next/server";
import { errorResponse, successResponse, unauthorizedResponse } from "@markless/shared/src/lib/api/response";
import { auth } from "@markless/server/src/lib/auth/server";
import { getUserCreditBalance } from "@markless/server/src/lib/credits/balance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session?.user) {
      return unauthorizedResponse();
    }

    const userId = session.user.id;

    // 获取最新积分余额
    const credit = await getUserCreditBalance(userId);

    return successResponse({
      credits: credit.totalBalance,
      creditsBreakdown: {
        totalBalance: credit.totalBalance,
        subscriptionCredits: credit.subscriptionCredits,
        purchasedCredits: credit.purchasedCredits,
        bonusCredits: credit.bonusCredits,
      },
    });
  } catch (error) {
    console.error("[API] Failed to fetch user credits:", error);
    return errorResponse("INTERNAL_ERROR", "Failed to fetch credits", 500);
  }
}
