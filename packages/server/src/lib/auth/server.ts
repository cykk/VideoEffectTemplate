import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@markless/server/src/lib/db/client";
import {
    sendOtpEmail,
    isConfigured as isCpaasConfigured
} from "@markless/server/src/lib/email/zoho-cpaas";
import { checkEmailOtpSendLimit, formatResetTime } from "@markless/server/src/lib/auth/rate-limit";
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";
import { getEnv } from "@markless/shared/src/lib/config/env";
import { bindFirstTouch, createRegistrationMarker, getRequestFromAuthContext, markSignupMethod, readAttribution, FIRST_TOUCH_COOKIE } from "@markless/server/src/lib/attribution/first-touch";
import { grantWelcomeCredits } from "@markless/server/src/lib/credits/welcome-credits";

type OtpSendFailureCode = "EMAIL_SEND_FAILED" | "RATE_LIMITED";

const OTP_FAILURE_TTL_MS = 60_000;
const otpSendFailures = new Map<string, { code: OtpSendFailureCode; at: number }>();

function recordOtpSendFailure(email: string, code: OtpSendFailureCode) {
    const now = Date.now();
    for (const [key, value] of otpSendFailures) {
        if (now - value.at > OTP_FAILURE_TTL_MS) otpSendFailures.delete(key);
    }
    otpSendFailures.set(email.toLowerCase(), { code, at: now });
}

/**
 * Better Auth runs sendVerificationOTP through runInBackgroundOrAwait, which
 * logs and swallows errors, so the browser would always get 200. This plugin
 * reads the failure recorded by the callback and returns a real error.
 */
const otpSendFailureGuard = {
    id: "otp-send-failure-guard",
    hooks: {
        after: [
            {
                matcher: (context: { path?: string }) => context.path === "/email-otp/send-verification-otp",
                handler: createAuthMiddleware(async (ctx) => {
                    const email = (ctx.body as { email?: string } | undefined)?.email?.trim().toLowerCase();
                    if (!email) return;
                    const failure = otpSendFailures.get(email);
                    if (!failure) return;
                    otpSendFailures.delete(email);
                    if (Date.now() - failure.at > OTP_FAILURE_TTL_MS) return;
                    if (failure.code === "RATE_LIMITED") {
                        throw new APIError("TOO_MANY_REQUESTS", { code: "RATE_LIMITED", message: "Too many code requests" });
                    }
                    throw new APIError("SERVICE_UNAVAILABLE", { code: "EMAIL_SEND_FAILED", message: "Email send failed" });
                }),
            },
        ],
    },
};

function normalizeOrigin(value?: string): string | null {
    if (!value) return null;
    try {
        return new URL(value).origin;
    } catch {
        return null;
    }
}

function isIpAddress(hostname: string): boolean {
    return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
}

function resolveCookieDomain(): string | undefined {
    const configured = getEnv("AUTH_COOKIE_DOMAIN");
    if (configured) {
        return configured.replace(/^\./, "");
    }

    try {
        const webUrl = new URL(getWebBaseUrl());
        const hostname = webUrl.hostname;
        if (hostname === "localhost" || isIpAddress(hostname)) {
            return undefined;
        }

        const parts = hostname.split(".");
        if (parts.length < 2) {
            return undefined;
        }

        return parts.slice(-2).join(".");
    } catch {
        return undefined;
    }
}

function resolveTrustedOrigins(): string[] {
    const configured = (getEnv("BETTER_AUTH_TRUSTED_ORIGINS") || "")
        .split(",")
        .map((value) => normalizeOrigin(value.trim()))
        .filter((value): value is string => Boolean(value));

    const defaults = [
        normalizeOrigin(getWebBaseUrl()),
        normalizeOrigin(getEnv("NEXT_PUBLIC_WEB_URL")),
        normalizeOrigin(getEnv("NEXT_PUBLIC_APP_URL")),
        normalizeOrigin(getEnv("NEXT_PUBLIC_AUTH_BASE_URL")),
    ].filter((value): value is string => Boolean(value));

    return Array.from(new Set([...defaults, ...configured]));
}

// Auth server base URL priority:
// 1. BETTER_AUTH_URL       — explicit override (legacy / separate auth domain)
// 2. NEXT_PUBLIC_APP_URL   — backend anchor (recommended, covers most setups)
// 3. getWebBaseUrl()       — fallback to web URL (single-domain where frontend = backend)
const appBaseURL =
    getEnv("BETTER_AUTH_URL") ??
    getEnv("NEXT_PUBLIC_APP_URL") ??
    getWebBaseUrl();

const cookieDomain = resolveCookieDomain();
const trustedOrigins = resolveTrustedOrigins();

const googleClientId = getEnv("GOOGLE_CLIENT_ID");
const googleClientSecret = getEnv("GOOGLE_CLIENT_SECRET");
const facebookClientId = getEnv("FACEBOOK_CLIENT_ID");
const facebookClientSecret = getEnv("FACEBOOK_CLIENT_SECRET");

const socialProviders = {
    ...(googleClientId && googleClientSecret
        ? {
            google: {
                clientId: googleClientId,
                clientSecret: googleClientSecret,
            },
        }
        : {}),
    ...(facebookClientId && facebookClientSecret
        ? {
            facebook: {
                clientId: facebookClientId,
                clientSecret: facebookClientSecret,
            },
        }
        : {}),
} satisfies NonNullable<
    NonNullable<Parameters<typeof betterAuth>[0]>["socialProviders"]
>;

if (Object.keys(socialProviders).length === 0) {
    console.warn(
        "[Better Auth] No social providers configured. Set GOOGLE_CLIENT_ID/SECRET or GITHUB_CLIENT_ID/SECRET to enable OAuth sign-in.",
    );
}

export const auth = betterAuth({
    appName: BRAND_CONFIG.primaryName,
    baseURL: appBaseURL,
    basePath: "/api/auth",
    secret: getEnv("BETTER_AUTH_SECRET"),
    trustedOrigins,
    advanced: cookieDomain
        ? {
            crossSubDomainCookies: {
                enabled: true,
                domain: cookieDomain,
            },
        }
        : undefined,
    database: drizzleAdapter(db, {
        provider: "pg",
    }),
    databaseHooks: {
        user: {
            create: {
                after: async (user, context) => {
                    try {
                        const request = getRequestFromAuthContext(context);
                        await createRegistrationMarker(user.id, user.createdAt);
                        const cookie = request?.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${FIRST_TOUCH_COOKIE}=([^;]*)`))?.[1];
                        const signupMethod = request?.url.includes("email-otp") ? "email_otp" : undefined;
                        await bindFirstTouch(user.id, readAttribution(cookie), request?.headers, signupMethod);
                    } catch (error) {
                        console.error("[Attribution] Registration attribution could not be saved", error);
                    }

                    try {
                        await grantWelcomeCredits(user.id);
                    } catch (error) {
                        console.error("[Welcome credits] Signup bonus could not be granted", {
                            userId: user.id,
                            error,
                        });
                    }
                },
            },
        },
        account: {
            create: {
                after: async (account) => {
                    try {
                        await markSignupMethod(account.userId, account.providerId);
                    } catch (error) {
                        console.error("[Attribution] Signup method could not be saved", error);
                    }
                },
            },
        },
    },
    socialProviders,
    plugins: [
        emailOTP({
            otpLength: 6,
            expiresIn: 600, // 10 minutes
            allowedAttempts: 5, // the code is invalidated after 5 wrong entries
            storeOTP: "hashed",

            sendVerificationOTP: async ({ email, otp, type }, ctx) => {
                // Only the sign-in flow is used; reject anything else.
                if (type !== "sign-in") throw new Error("Unsupported OTP type");

                const ip = ctx?.request?.headers.get("cf-connecting-ip")
                    ?? ctx?.request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
                    ?? null;
                const rateLimitResult = await checkEmailOtpSendLimit(email, ip);

                // Better Auth swallows errors thrown here, so record the outcome
                // and let the otpSendFailureGuard plugin turn it into a response.
                if (!rateLimitResult.success) {
                    const resetTime = formatResetTime(rateLimitResult.reset);
                    console.warn(`[Better Auth] Rate limit exceeded for ${email}`);
                    recordOtpSendFailure(email, "RATE_LIMITED");
                    throw new Error(`Too many code requests. Please try again in ${resetTime}.`);
                }

                if (!isCpaasConfigured()) {
                    console.error('[Better Auth] Zoho CPaaS is not configured. Please set ZOHO_CPAAS_API_KEY and ZOHO_CPAAS_FROM_EMAIL.');
                    recordOtpSendFailure(email, "EMAIL_SEND_FAILED");
                    throw new Error('Email service not configured');
                }

                try {
                    await sendOtpEmail(email, otp);
                    console.log(`[Better Auth] Sign-in code sent to ${email} via Zoho CPaaS`);
                } catch (error) {
                    console.error('[Better Auth] Failed to send sign-in code:', error);
                    recordOtpSendFailure(email, "EMAIL_SEND_FAILED");
                    throw error;
                }
            },
        }),
        otpSendFailureGuard,
    ],
});
