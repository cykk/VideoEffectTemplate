import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getEnv } from "@markless/shared/src/lib/config/env";
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";
import { userAttributions } from "@markless/server/src/lib/db/schema";
import { db } from "@markless/server/src/lib/db/client";

export const FIRST_TOUCH_COOKIE = "reeloop_attribution";
export const ATTRIBUTION_LIFETIME_SECONDS = 90 * 24 * 60 * 60;
export const REGISTRATION_BINDING_WINDOW_MS = 30 * 60 * 1000;
const MAX_COOKIE_BYTES = 3500;
const MAX_FIELD = 200;
const EXCLUDED_PATH = /\/(?:api|admin|share|transcriptions|dashboard|redeem|login|signup|callback|settings)(?:\/|$)/i;

export type Touch = {
  source: string; medium: string; campaign: string | null; content: string | null;
  term: string | null; customRef: string | null; referrerHost: string | null;
  landingPath: string; method: "utm" | "custom_param" | "referrer" | "no_referrer";
  confidence: "explicit" | "inferred" | "unknown";
};
type CookieTouch = Touch;
type Envelope = { version: 1; projectId: string; createdAt: number; expiresAt: number; lastTouchAt: number; firstTouch: CookieTouch; lastTouch: CookieTouch };

function field(value: unknown, max = MAX_FIELD): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!result || result.length > max || /@|bearer\s|token=|secret=|password=/i.test(result)) return null;
  return result;
}

function hostOf(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  } catch { return null; }
}

function safeLandingPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  const path = value.split(/[?#]/)[0];
  if (path.length > 200 || !/^\/[a-z0-9\-/]*$/i.test(path) || EXCLUDED_PATH.test(path)) return "/";
  return path.replace(/\/$/, "") || "/";
}

function classify(input: Record<string, unknown>, internalHosts: string[]): Touch {
  const rawReferrer = field(input.referrer, 2048);
  const referrerHost = hostOf(rawReferrer);
  const external = referrerHost && !internalHosts.some((host) => referrerHost === host || referrerHost.endsWith(`.${host}`))
    && !["accounts.google.com", "accounts.youtube.com"].includes(referrerHost) ? referrerHost : null;
  const source = field(input.utm_source)?.toLowerCase();
  const customRef = field(input.ref)?.toLowerCase();
  const base = {
    campaign: field(input.utm_campaign), content: field(input.utm_content), term: field(input.utm_term),
    customRef, referrerHost: external, landingPath: safeLandingPath(input.landing_path),
  };
  if (source) return { ...base, source, medium: field(input.utm_medium)?.toLowerCase() ?? "unknown", method: "utm", confidence: "explicit" };
  if (customRef) return { ...base, source: customRef, medium: "referral", method: "custom_param", confidence: "explicit" };
  if (external) {
    const google = /(^|\.)google\.(com|[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/i.test(external);
    const known: [RegExp, string, string][] = [
      [/^(chatgpt\.com|chat\.openai\.com)$/, "chatgpt", "ai_referral"], [/^perplexity\.ai$/, "perplexity", "ai_referral"],
      [/^claude\.ai$/, "claude", "ai_referral"], [/^bing\.com$/, "bing", "organic_search"],
      [/^(reddit\.com)$/, "reddit", "social"], [/^(x\.com|twitter\.com|t\.co)$/, "x", "social"],
      [/^(facebook\.com|fb\.com)$/, "facebook", "social"], [/^(linkedin\.com|lnkd\.in)$/, "linkedin", "social"],
      [/^producthunt\.com$/, "producthunt", "referral"],
    ];
    const match = known.find(([pattern]) => pattern.test(external));
    return { ...base, source: match?.[1] ?? (google ? "google" : external), medium: match?.[2] ?? (google ? "organic_search" : "referral"), method: "referrer", confidence: "inferred" };
  }
  return { ...base, source: "direct", medium: "unknown", method: "no_referrer", confidence: "unknown" };
}

function config() {
  const secret = getEnv("ATTRIBUTION_SECRET") ?? getEnv("BETTER_AUTH_SECRET") ?? "";
  const hosts = (getEnv("ATTRIBUTION_INTERNAL_HOSTS") ?? `${BRAND_CONFIG.siteDomain},localhost`)
    .split(",").map((value) => value.trim().toLowerCase().replace(/^www\./, "")).filter(Boolean);
  return { secret, projectId: getEnv("ATTRIBUTION_PROJECT_ID") ?? "reeloop", hosts };
}

export function getAttributionCookieDomain(): string | undefined {
  const configured = getEnv("AUTH_COOKIE_DOMAIN");
  if (configured) return configured.replace(/^\./, "");
  try {
    const hostname = new URL(getWebBaseUrl()).hostname;
    if (hostname === "localhost" || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) return undefined;
    const labels = hostname.split(".");
    return labels.length >= 2 ? labels.slice(-2).join(".") : undefined;
  } catch { return undefined; }
}

function encode(envelope: Envelope, secret: string): string {
  const payload = Buffer.from(JSON.stringify(envelope)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("hex")}`;
}

function decode(value: string | undefined, secret: string, projectId: string, now = Date.now()): Envelope | null {
  if (!value || Buffer.byteLength(value) > MAX_COOKIE_BYTES) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Envelope;
    if (data.version !== 1 || data.projectId !== projectId || !Number.isSafeInteger(data.createdAt) ||
      !Number.isSafeInteger(data.expiresAt) || data.expiresAt <= now || !validTouch(data.firstTouch) || !validTouch(data.lastTouch)) return null;
    return data;
  } catch { return null; }
}

function validTouch(value: unknown): value is CookieTouch {
  if (!value || typeof value !== "object") return false;
  const touch = value as CookieTouch;
  return typeof touch.source === "string" && touch.source.length <= 255 && typeof touch.medium === "string" &&
    touch.medium.length <= 100 && typeof touch.landingPath === "string" && touch.landingPath.startsWith("/") &&
    ["utm", "custom_param", "referrer", "no_referrer"].includes(touch.method) &&
    ["explicit", "inferred", "unknown"].includes(touch.confidence);
}

export function captureAttribution(input: Record<string, unknown>, cookie: string | undefined) {
  const { secret, projectId, hosts } = config();
  if (secret.length < 32) throw new Error("Attribution signing secret is not configured");
  const now = Date.now();
  const touch = classify(input, hosts);
  const compact = (value: Touch): CookieTouch => ({ source: value.source.slice(0, 255), medium: value.medium.slice(0, 100), campaign: value.campaign?.slice(0, 200) ?? null,
    content: value.content?.slice(0, 200) ?? null, term: value.term?.slice(0, 200) ?? null,
    customRef: value.customRef?.slice(0, 200) ?? null, referrerHost: value.referrerHost, landingPath: value.landingPath,
    method: value.method, confidence: value.confidence });
  const previous = decode(cookie, secret, projectId, now);
  const envelope: Envelope = previous ? { ...previous, ...(touch.method !== "no_referrer" ? { lastTouch: compact(touch), lastTouchAt: now } : {}) }
    : { version: 1, projectId, createdAt: now, expiresAt: now + ATTRIBUTION_LIFETIME_SECONDS * 1000, lastTouchAt: now,
      firstTouch: compact(touch), lastTouch: compact(touch) };
  return { envelope, value: encode(envelope, secret) };
}

export function readAttribution(cookie: string | undefined) {
  const { secret, projectId } = config();
  return secret.length >= 32 ? decode(cookie, secret, projectId) : null;
}

export async function createRegistrationMarker(userId: string, createdAt = new Date()) {
  await db.insert(userAttributions).values({ userId, status: "pending", bindingClosed: false, registeredAt: createdAt })
    .onConflictDoNothing({ target: userAttributions.userId });
}

export async function bindFirstTouch(userId: string, touch: Envelope | null, headers?: Headers, signupMethod?: string) {
  const [pending] = await db.select().from(userAttributions).where(and(eq(userAttributions.userId, userId), eq(userAttributions.bindingClosed, false))).limit(1);
  if (!pending) return;
  const now = Date.now();
  const withinWindow = now - pending.registeredAt.getTime() <= REGISTRATION_BINDING_WINDOW_MS;
  const eligible = withinWindow && touch && touch.createdAt <= pending.registeredAt.getTime() && touch.lastTouchAt <= pending.registeredAt.getTime();
  const country = headers?.get("cf-ipcountry") ?? headers?.get("x-vercel-ip-country") ?? null;
  const countryCode = country && /^[A-Z]{2}$/.test(country.toUpperCase()) && country.toUpperCase() !== "XX" ? country.toUpperCase() : null;
  const ua = headers?.get("user-agent") ?? "";
  const device = !ua || /bot|crawler|spider|headless/i.test(ua) ? "unknown" : /ipad|tablet|android(?!.*mobile)/i.test(ua) ? "tablet" : /mobile|iphone|ipod/i.test(ua) ? "mobile" : /windows|macintosh|linux|cros/i.test(ua) ? "desktop" : "unknown";
  const lang = (headers?.get("accept-language") ?? "").split(",")[0].split(";")[0].trim().slice(0, 35) || null;
  const first = eligible ? touch.firstTouch : null;
  const last = eligible ? touch.lastTouch : null;
  await db.update(userAttributions).set({
    status: eligible ? "attributed" : "unattributed", bindingClosed: true,
    signupMethod: signupMethod?.slice(0, 40) ?? pending.signupMethod,
    countryCode: withinWindow ? countryCode : null,
    registrationCountry: withinWindow ? countryCode : null, registrationDevice: withinWindow ? device : null,
    browserLanguage: withinWindow ? lang : null,
    ...(first && last ? {
      firstSourceHost: first.referrerHost, firstReferrerHost: first.referrerHost, firstLandingPath: first.landingPath,
      firstUtmSource: first.method === "utm" ? first.source : first.method === "custom_param" ? first.customRef : null, firstUtmMedium: first.medium,
      firstUtmCampaign: first.campaign, firstUtmContent: first.content, firstUtmTerm: first.term,
      firstMedium: first.medium, firstCampaign: first.campaign, firstContent: first.content, firstTerm: first.term,
      firstMethod: first.method, firstConfidence: first.confidence, firstVisitAt: new Date(touch.createdAt),
      capturedAt: new Date(touch.createdAt),
      lastSource: last.source, lastMedium: last.medium, lastCampaign: last.campaign, lastContent: last.content,
      lastTerm: last.term, lastCustomRef: last.customRef, lastReferrerHost: last.referrerHost,
      lastLandingPath: last.landingPath, lastMethod: last.method, lastConfidence: last.confidence, lastTouchAt: new Date(touch.lastTouchAt),
    } : {}),
  }).where(eq(userAttributions.userId, userId));
}

export async function markSignupMethod(userId: string, providerId: string) {
  await db.update(userAttributions).set({ signupMethod: providerId.slice(0, 40) }).where(and(
    eq(userAttributions.userId, userId), eq(userAttributions.signupMethod, "unknown"),
    gt(userAttributions.registeredAt, new Date(Date.now() - REGISTRATION_BINDING_WINDOW_MS)),
  ));
}

export function getRequestFromAuthContext(context: unknown): Request | null {
  if (!context || typeof context !== "object") return null;
  const request = (context as { request?: unknown }).request;
  return request instanceof Request ? request : null;
}

export function isAttributionPathExcluded(path: string) { return EXCLUDED_PATH.test(path); }
