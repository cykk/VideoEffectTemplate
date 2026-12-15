/**
 * Rate limiting for email one-time-code (OTP) sign-in.
 *
 * Redis sorted-set sliding window. Sends are limited per email and per IP.
 * Wrong-code attempts are limited by the Better Auth email-otp plugin
 * (`allowedAttempts`), and the verify endpoint has its own per-IP rule in server.ts.
 */

import { createHash } from "node:crypto";
import { redis, isRedisAvailable } from '@markless/server/src/lib/redis/client-v2';
import { buildRedisKey } from "@markless/shared/src/lib/redis/namespace";

export interface RateLimitResult {
    success: boolean;
    limit: number;
    remaining: number;
    reset: number; // Unix timestamp (ms) when the limit resets
}

interface WindowRule {
    scope: string;
    windowSeconds: number;
    max: number;
}

/** Per-email: 5 sends / 10 minutes and 10 sends / hour. Per-IP: 20 sends / hour. */
const EMAIL_RULES: WindowRule[] = [
    { scope: "otp-send-10m", windowSeconds: 600, max: 5 },
    { scope: "otp-send-1h", windowSeconds: 3600, max: 10 },
];
const IP_RULES: WindowRule[] = [
    { scope: "otp-send-ip-1h", windowSeconds: 3600, max: 20 },
];

function hashValue(value: string): string {
    return createHash("sha256").update(value).digest("hex");
}

/** Records one hit and reports whether the window is still within its limit. */
async function hitWindow(identity: string, rule: WindowRule): Promise<RateLimitResult> {
    const now = Date.now();
    const key = buildRedisKey("auth", rule.scope, "rate-limit", hashValue(identity));
    await redis.zremrangebyscore(key, 0, now - rule.windowSeconds * 1000);
    const count = await redis.zcard(key);

    if (count >= rule.max) {
        const oldest = await redis.zrange(key, 0, 0, 'WITHSCORES');
        const oldestTimestamp = oldest.length > 1 ? parseInt(oldest[1]) : now;
        return {
            success: false,
            limit: rule.max,
            remaining: 0,
            reset: oldestTimestamp + rule.windowSeconds * 1000,
        };
    }

    await redis.zadd(key, now, `${now}-${Math.random().toString(36).substring(7)}`);
    await redis.expire(key, rule.windowSeconds);
    return {
        success: true,
        limit: rule.max,
        remaining: rule.max - count - 1,
        reset: now + rule.windowSeconds * 1000,
    };
}

/**
 * Checks every send rule for this email and IP. The first rule that is exceeded
 * wins. Redis failures fail open so a cache outage never blocks sign-in.
 */
export async function checkEmailOtpSendLimit(email: string, ip?: string | null): Promise<RateLimitResult> {
    const allowed: RateLimitResult = {
        success: true,
        limit: EMAIL_RULES[0].max,
        remaining: EMAIL_RULES[0].max - 1,
        reset: Date.now() + EMAIL_RULES[0].windowSeconds * 1000,
    };

    if (!isRedisAvailable()) {
        console.warn('[Rate Limit] Redis not available, allowing request (degraded mode)');
        return allowed;
    }

    try {
        const normalizedEmail = email.trim().toLowerCase();
        for (const rule of EMAIL_RULES) {
            const result = await hitWindow(normalizedEmail, rule);
            if (!result.success) return result;
        }
        if (ip) {
            for (const rule of IP_RULES) {
                const result = await hitWindow(ip, rule);
                if (!result.success) return result;
            }
        }
        return allowed;
    } catch (error) {
        console.error('[Rate Limit] Error checking rate limit:', error);
        return allowed;
    }
}

/** Formats the time until a limit resets, e.g. "3 minutes". */
export function formatResetTime(resetTimestamp: number): string {
    const diff = resetTimestamp - Date.now();
    if (diff <= 0) return 'now';

    const minutes = Math.ceil(diff / 60000);
    if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''}`;

    const hours = Math.ceil(minutes / 60);
    return `${hours} hour${hours !== 1 ? 's' : ''}`;
}
