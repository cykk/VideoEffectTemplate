import { NextRequest, NextResponse } from "next/server";
import { ATTRIBUTION_LIFETIME_SECONDS, captureAttribution, FIRST_TOUCH_COOKIE, getAttributionCookieDomain } from "@markless/server/src/lib/attribution/first-touch";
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
  if (!trustedOrigin(request)) return NextResponse.json({ captured: false }, { status: 403 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 8192) return NextResponse.json({ captured: false }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 8192) return NextResponse.json({ captured: false }, { status: 413 });
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return NextResponse.json({ captured: false }, { status: 400 });
    body = parsed as Record<string, unknown>;
  } catch { return NextResponse.json({ captured: false }, { status: 400 }); }
  try {
    const captured = captureAttribution(body, request.cookies.get(FIRST_TOUCH_COOKIE)?.value);
    const response = NextResponse.json({ captured: true });
    response.cookies.set(FIRST_TOUCH_COOKIE, captured.value, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
      domain: getAttributionCookieDomain(),
      maxAge: ATTRIBUTION_LIFETIME_SECONDS,
    });
    return response;
  } catch (error) {
    console.error("[Attribution] Capture could not be completed", error);
    return NextResponse.json({ captured: false }, { status: 503 });
  }
}
