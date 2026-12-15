/**
 * Zoho CPaaS (formerly ZeptoMail) Email API Integration
 *
 * 事务性邮件服务（如 Magic Link 登录验证）
 *
 * 配置指南：
 * 1. 登录 Zoho CPaaS: https://cpaas.zoho.com/
 * 2. 验证发件域名（需配置 SPF/DKIM）
 * 3. 创建 Mail Agent: Settings > Mail Agents
 * 4. 获取 API Key (Send Mail Token)
 * 5. 配置环境变量:
 *    - ZOHO_CPAAS_API_KEY: API 密钥（仅密钥部分，不含 "Zoho-enczapikey" 前缀）
 *    - ZOHO_CPAAS_FROM_EMAIL: 发件人邮箱（如 hello@reeloop.app）
 *    - ZOHO_CPAAS_FROM_NAME: 发件人名称（如 Reeloop，可选）
 *    - ZOHO_CPAAS_BOUNCE_ADDRESS: 退信地址（如 bounce@reeloop.app，可选）
 *    - ZOHO_CPAAS_API_ENDPOINT: API 端点（可选，默认中国区）
 *
 * 重要提示：
 * - API Key 只填写密钥部分，代码会自动添加 "Zoho-enczapikey" 前缀
 * - Bounce Address 可以不设置，CPaaS 会使用 Mail Agent 的默认配置
 * - 发件邮箱必须使用已验证的域名（不需要真实存在的邮箱账户）
 *
 * @see https://www.zoho.com/cpaas/help/api/email-sending.html
 */

import { getEmailDictionary } from '@markless/shared/src/emails/dictionary';
import { renderMagicLinkEmail } from './renderer';
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";
import { getEnv } from "@markless/shared/src/lib/config/env";


// Types
interface CpaasMailResponse {
    data: Array<{
        code: string;
        message: string;
        request_id: string;
    }>;
    message: string;
}

interface CpaasMailError {
    code: string;
    message: string;
    details?: unknown;
}

interface SendEmailOptions {
    to: string;
    subject: string;
    htmlbody: string;
    textbody?: string;
    replyTo?: {
        address: string;
        name?: string;
    };
/* PLACEHOLDER_CONTINUE */
    cc?: Array<{ address: string; name?: string }>;
    bcc?: Array<{ address: string; name?: string }>;
}


// Retry Configuration
const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000]; // 1s, 2s, 4s

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function isRetryableError(error: unknown): boolean {
    const hasErrorCode = (err: unknown): err is { code: string } => {
        return typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code: unknown }).code === 'string';
    };

    const hasStatus = (err: unknown): err is { status: number } => {
        return typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number';
    };

    if (hasErrorCode(error)) {
        if (error.code === 'ECONNREFUSED' ||
            error.code === 'ETIMEDOUT' ||
            error.code === 'ENOTFOUND' ||
            error.code === 'ENETUNREACH') {
            return true;
        }
    }

    if (hasStatus(error) && error.status >= 500 && error.status < 600) return true;
    if (hasStatus(error) && error.status === 429) return true;
    if (hasStatus(error) && error.status >= 400 && error.status < 500) return false;

    return true;
}


// Configuration
function getCpaasEnv(key: string): string | undefined {
    return getEnv(`ZOHO_CPAAS_${key}`);
}

function validateConfig(): void {
    const apiKey = getCpaasEnv('API_KEY');
    const fromEmail = getCpaasEnv('FROM_EMAIL');

    const missing: string[] = [];
    if (!apiKey) missing.push('ZOHO_CPAAS_API_KEY');
    if (!fromEmail) missing.push('ZOHO_CPAAS_FROM_EMAIL');

    if (missing.length > 0) {
        throw new Error(
            `[Zoho CPaaS] Missing required environment variables: ${missing.join(', ')}\n` +
            `Please configure them in your active API environment file.\n` +
            `See: https://www.zoho.com/cpaas/help/api/email-sending.html`
        );
    }
}

/* PLACEHOLDER_API_CLIENT */

// API Client
const DEFAULT_CPAAS_API_ENDPOINT = 'https://cpaas.zoho.com.cn/v1.1/email';
const CPAAS_API_ENDPOINT = getCpaasEnv('API_ENDPOINT') || DEFAULT_CPAAS_API_ENDPOINT;

async function sendEmailInternal(options: SendEmailOptions): Promise<void> {
    validateConfig();

    const { to, subject, htmlbody, textbody, replyTo, cc, bcc } = options;
    const bounceAddress = getCpaasEnv('BOUNCE_ADDRESS');
    const fromEmail = getCpaasEnv('FROM_EMAIL');
    const fromName = getCpaasEnv('FROM_NAME') || getEmailDictionary('en').common.header.logo;

    const payload = {
        ...(bounceAddress && { bounce_address: bounceAddress }),
        from: { address: fromEmail, name: fromName },
        to: [{ email_address: { address: to } }],
        ...(cc && {
            cc: cc.map(item => ({
                email_address: { address: item.address, name: item.name },
            })),
        }),
        ...(bcc && {
            bcc: bcc.map(item => ({
                email_address: { address: item.address, name: item.name },
            })),
        }),
        ...(replyTo && {
            reply_to: [{ address: replyTo.address, name: replyTo.name }],
        }),
        subject,
        htmlbody,
        ...(textbody && { textbody }),
    };

    console.log(`[Zoho CPaaS] Sending email to ${to}...`);

    try {
        const response = await fetch(CPAAS_API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Authorization': `Zoho-enczapikey ${getCpaasEnv('API_KEY')}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        const responseText = await response.text();

        let data: CpaasMailResponse | CpaasMailError;
        try {
            data = JSON.parse(responseText);
        } catch {
            throw new Error(
                `Zoho CPaaS API returned non-JSON response (${response.status}): ${responseText.substring(0, 200)}`
            );
        }

        if (!response.ok) {
            const error = data as CpaasMailError;
            console.error('[Zoho CPaaS] API Error:', {
                status: response.status,
                code: error.code,
                message: error.message,
            });
            throw new Error(
                `Zoho CPaaS API error (${response.status}): ${error.message || response.statusText} (${error.code || 'NO_CODE'})`
            );
        }

        const successData = data as CpaasMailResponse;
        console.log('[Zoho CPaaS] Email sent successfully:', {
            to,
            request_id: successData.data[0]?.request_id,
        });
    } catch (error) {
        if (error instanceof Error && error.message.includes('Zoho CPaaS API error')) {
            throw error;
        }
        throw new Error(
            `Failed to send email via Zoho CPaaS: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
    }
}

/* PLACEHOLDER_PUBLIC_API */

/**
 * Send email via Zoho CPaaS with automatic retry
 *
 * Exponential backoff: 1s → 2s → 4s
 * Retries on network errors and 5xx; stops on 4xx.
 */
export async function sendEmail(options: SendEmailOptions): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            await sendEmailInternal(options);
            if (attempt > 1) {
                console.log(`[Zoho CPaaS] Email sent successfully on attempt ${attempt}/${MAX_RETRIES}`);
            }
            return;
        } catch (error) {
            lastError = error as Error;
            const shouldRetry = attempt < MAX_RETRIES && isRetryableError(error);

            if (!shouldRetry) {
                console.error(`[Zoho CPaaS] Failed to send email (attempt ${attempt}/${MAX_RETRIES}), not retrying`);
                throw error;
            }

            const delay = RETRY_DELAYS[attempt - 1];
            console.warn(
                `[Zoho CPaaS] Attempt ${attempt}/${MAX_RETRIES} failed, ` +
                `retrying in ${delay}ms... Error: ${error instanceof Error ? error.message : String(error)}`
            );
            await sleep(delay);
        }
    }

    console.error(`[Zoho CPaaS] All ${MAX_RETRIES} attempts failed`);
    throw lastError || new Error('Failed to send email after multiple retries');
}

/**
 * Send Magic Link authentication email
 */
export async function sendMagicLinkEmail(
    email: string,
    magicLinkUrl: string
): Promise<void> {
    const locale = "en";
    const { html, text } = await renderMagicLinkEmail(email, magicLinkUrl, locale);
    const copy = getEmailDictionary(locale).magicLink;
    await sendEmail({
        to: email,
        subject: copy.subject,
        htmlbody: html,
        textbody: text,
        replyTo: BRAND_CONFIG.supportEmail ? {
            address: BRAND_CONFIG.supportEmail,
            name: copy.senderName,
        } : undefined,
    });
}

/**
 * Check if Zoho CPaaS email is configured
 */
export function isConfigured(): boolean {
    try {
        validateConfig();
        return true;
    } catch {
        return false;
    }
}

/**
 * Get configuration status for diagnostics
 */
export function getConfigStatus() {
    return {
        configured: isConfigured(),
        endpoint: CPAAS_API_ENDPOINT,
        apiKey: !!getCpaasEnv('API_KEY'),
        bounceAddress: !!getCpaasEnv('BOUNCE_ADDRESS'),
        fromEmail: !!getCpaasEnv('FROM_EMAIL'),
        fromName: getCpaasEnv('FROM_NAME') || getEmailDictionary('en').common.header.logo,
    };
}