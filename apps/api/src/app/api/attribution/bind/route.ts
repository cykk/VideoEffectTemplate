import { NextRequest, NextResponse } from "next/server";
import { auth } from "@markless/server/src/lib/auth/server";
import { bindFirstTouch, FIRST_TOUCH_COOKIE, getAttributionCookieDomain, readAttribution } from "@markless/server/src/lib/attribution/first-touch";
import { getEnv } from "@markless/shared/src/lib/config/env";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function trustedOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = [getWebBaseUrl(), ...(getEnv("BETTER_AUTH_TRUSTED_ORIGINS") ?? "").split(",")]
    .flatMap((value) => { try { return [new URL(value.trim()).origin]; } catch { return []; } });
  return allowed.includes(origin);
}

export async function POST(request: NextRequest) {
  if (!trustedOrigin(request)) return NextResponse.json({ bound: false }, { status: 403 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return NextResponse.json({ bound: false }, { status: 401 });
  try {
    const cookie = request.cookies.get(FIRST_TOUCH_COOKIE)?.value;
    await bindFirstTouch(session.user.id, readAttribution(cookie), request.headers);
    const response = NextResponse.json({ bound: true });
    response.cookies.set(FIRST_TOUCH_COOKIE, "", {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0,
      domain: getAttributionCookieDomain(),
    });
    return response;
  } catch (error) {
    console.error("[Attribution] Registration binding failed", error);
    return NextResponse.json({ bound: false }, { status: 503 });
  }
}
