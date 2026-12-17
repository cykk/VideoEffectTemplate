import { NextRequest, NextResponse } from "next/server"
import { getEnv } from "@markless/shared/src/lib/config/env"
import {
  reconcileCreemCreditBalances,
  retryFailedCreemCreditSyncJobs,
} from "@markless/server/src/lib/payments/creem/credit-sync"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const secret = getEnv("CRON_SECRET")
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => ({})) as { action?: string }
    const result = body.action === "reconcile"
      ? await reconcileCreemCreditBalances()
      : await retryFailedCreemCreditSyncJobs()
    return NextResponse.json({ success: true, result, ranAt: new Date().toISOString() })
  } catch (error) {
    console.error("[Creem credit sync] Manual retry failed", error)
    return NextResponse.json({ error: "Credit synchronization failed" }, { status: 500 })
  }
}
