import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { errorResponse, successResponse, unauthorizedResponse } from "@markless/shared/src/lib/api/response";
import { auth } from "@markless/server/src/lib/auth/server";
import { db } from "@markless/server/src/lib/db";
import { creditTransactions } from "@markless/server/src/lib/db/schema/credits";
import { getUserCreditBalance } from "@markless/server/src/lib/credits/balance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return unauthorizedResponse();
    }

    const [credits, history] = await Promise.all([
      getUserCreditBalance(session.user.id),
      db.query.creditTransactions.findMany({
        where: eq(creditTransactions.userId, session.user.id),
        orderBy: [desc(creditTransactions.createdAt)],
        limit: 10,
      }),
    ]);

    return successResponse({
      balance: {
        total: credits.totalBalance,
        plan: credits.subscriptionCredits,
        pack: credits.purchasedCredits,
        bonus: credits.bonusCredits,
      },
      history: history.map((item) => ({
        id: item.id,
        type: item.type,
        amount: item.amount,
        date: new Date(item.createdAt).toISOString(),
        description: item.description || item.type,
      })),
    });
  } catch (error) {
    console.error("[API] Failed to fetch credit history:", error);
    return errorResponse("INTERNAL_ERROR", "Failed to fetch credit history", 500);
  }
}
