import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@markless/server/src/lib/db";
import { userAttributions } from "@markless/server/src/lib/db/schema";
import { requireAdminSession } from "@markless/server/src/lib/admin/require-admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await requireAdminSession(request.headers);
  if (!admin) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Admin access required" } }, { status: 401 });
  try {
    const params = new URL(request.url).searchParams;
    const daysValue = Number(params.get("days") ?? "30");
    const days = Number.isInteger(daysValue) ? Math.min(365, Math.max(1, daysValue)) : 30;
    const since = new Date(Date.now() - days * 86400_000);
    const filter = gte(userAttributions.registeredAt, since);
    const [registered] = await db.select({ total: count() }).from(userAttributions).where(filter);
    const [attributed] = await db.select({ total: count() }).from(userAttributions).where(and(filter, eq(userAttributions.status, "attributed")));
    const [pending] = await db.select({ total: count() }).from(userAttributions).where(and(filter, eq(userAttributions.status, "pending")));
    const firstSources = await db.select({ source: sql<string>`coalesce(${userAttributions.firstUtmSource}, ${userAttributions.firstSourceHost}, 'unknown')`, medium: sql<string>`coalesce(${userAttributions.firstMedium}, ${userAttributions.firstUtmMedium}, 'unknown')`, total: count() })
      .from(userAttributions).where(and(filter, eq(userAttributions.status, "attributed")))
      .groupBy(sql`1`, sql`2`).orderBy(desc(count())).limit(25);
    const lastSources = await db.select({ source: sql<string>`coalesce(${userAttributions.lastSource}, 'unknown')`, medium: sql<string>`coalesce(${userAttributions.lastMedium}, 'unknown')`, total: count() })
      .from(userAttributions).where(and(filter, eq(userAttributions.status, "attributed")))
      .groupBy(sql`1`, sql`2`).orderBy(desc(count())).limit(25);
    const signupMethods = await db.select({ method: userAttributions.signupMethod, total: count() }).from(userAttributions)
      .where(filter).groupBy(userAttributions.signupMethod).orderBy(desc(count()));
    const devices = await db.select({ device: userAttributions.registrationDevice, total: count() }).from(userAttributions)
      .where(filter).groupBy(userAttributions.registrationDevice).orderBy(desc(count()));
    const total = Number(registered?.total ?? 0);
    const attributedTotal = Number(attributed?.total ?? 0);
    return NextResponse.json({ success: true, data: {
      days, registered: total, attributed: attributedTotal, pending: Number(pending?.total ?? 0),
      unattributed: Math.max(0, total - attributedTotal - Number(pending?.total ?? 0)),
      coveragePercent: total ? Math.round((attributedTotal / total) * 1000) / 10 : 0,
      firstSources, lastSources, signupMethods, devices,
    } });
  } catch (error) {
    console.error("[Admin Attribution] Report failed", error);
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to load attribution report" } }, { status: 500 });
  }
}
