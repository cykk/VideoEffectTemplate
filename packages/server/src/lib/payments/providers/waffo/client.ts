import { createHash, sign } from 'node:crypto'
import { getWaffoSettings } from './config'

export class WaffoApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly providerLayer?: string,
  ) { super(message) }
}
type WaffoRequestOptions = { idempotencyKey?: string }

/** Writes are never retried implicitly. A caller may safely retry with the same idempotency key. */
export async function waffoRequest<T>(
  path: string,
  body: unknown,
  token?: string,
  options: WaffoRequestOptions = {},
): Promise<T> {
  const config = getWaffoSettings()
  const bodyText = JSON.stringify(body)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (options.idempotencyKey) headers['X-Idempotency-Key'] = options.idempotencyKey
  if (token) {
    headers.Authorization = `Bearer ${token}`
    headers['X-Environment'] = config.mode
  } else {
    if (!config.merchantId || !config.privateKey) throw new Error('app.payments.checkout.error.unavailable')
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const hash = createHash('sha256').update(bodyText).digest('base64')
    headers['X-Merchant-Id'] = config.merchantId
    headers['X-Timestamp'] = timestamp
    headers['X-Signature'] = sign('sha256', Buffer.from(`POST\n${path}\n${timestamp}\n${hash}`), config.privateKey.replace(/\\n/g, '\n')).toString('base64')
  }
  const response = await fetch(`https://api.waffo.ai${path}`, {
    method: 'POST', headers, body: bodyText, signal: AbortSignal.timeout(12000),
  })
  const responseText = await response.text()
  let payload: { data?: T; errors?: Array<{ message?: string; layer?: string }> }
  try {
    payload = JSON.parse(responseText) as typeof payload
  } catch {
    throw new WaffoApiError(response.status, `Waffo returned an unreadable response (${response.status})`)
  }
  if (!response.ok || payload.errors?.length || payload.data === undefined || payload.data === null) {
    const providerError = payload.errors?.[0]
    throw new WaffoApiError(
      response.status,
      providerError?.message || `Waffo request failed (${response.status})`,
      providerError?.layer,
    )
  }
  return payload.data
}
export async function waffoCustomerToken(
  buyerIdentity: string,
  options: { purpose?: 'portal'; idempotencyKey?: string } = {},
) {
  const { storeId } = getWaffoSettings()
  if (!storeId) throw new Error('app.payments.checkout.error.unavailable')
  const { purpose, idempotencyKey } = options
  return waffoRequest<{ token: string; portalUrl?: string }>('/v1/actions/auth/issue-session-token', {
    storeId, buyerIdentity, ...(purpose ? { purpose } : {}),
  }, undefined, { idempotencyKey })
}
