import { newCreemClient } from './index'

export type CreemCreditTransaction = {
  id: string
  storeId: string
  reference: string
  idempotencyKey: string
  moderationId: string | null
  entries: Array<{
    id: string
    transactionId: string
    accountId: string
    side: 'debit' | 'credit'
    amount: string
    createdAt: string
  }>
  createdAt: string
  reversalOf: string | null
}

export type CreemCreditAccount = {
  id: string
  customerId: string
  name: string
  unitLabel: string
  status: 'active' | 'frozen' | 'closed'
}

export type CreemCreditAccountsPage = {
  items?: CreemCreditAccount[]
  data?: CreemCreditAccount[]
  has_more?: boolean
}

/**
 * Creem Customer Credits API — 客户积分钱包
 *
 * Creem Gen AI 合规要求使用 Creem 托管的钱包来管理积分。
 * 名称以 "generation:" 开头的钱包是保留的，由 Creem 自动创建。
 *
 * 核心流程:
 * 1. 用户购买积分包 → checkout.completed webhook → Creem 自动 credit 钱包
 * 2. 用户生成内容 → moderation → debit 钱包 (需要 moderation_id)
 * 3. 生成失败 → reverseTransaction 退还积分
 */

function getClientAndBaseUrl() {
  const client = newCreemClient()
  const baseUrl = client.env() === 'production'
    ? 'https://api.creem.io'
    : 'https://test-api.creem.io'
  return { client, baseUrl }
}

async function creemFetch<T>(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<T> {
  const { client, baseUrl } = getClientAndBaseUrl()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': client.apiKey(),
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Creem credits API ${method} ${path} failed: ${response.status} ${errorText}`)
  }
  return (await response.json()) as T
}

/** 创建客户积分钱包 */
export async function createCreditAccount(
  customerId: string,
  options?: { name?: string; unitLabel?: string; initialBalance?: string },
): Promise<CreemCreditAccount> {
  return creemFetch<CreemCreditAccount>('/v1/customer-credits/accounts', 'POST', {
    customer_id: customerId,
    name: options?.name ?? 'default',
    unit_label: options?.unitLabel ?? 'credits',
    ...(options?.initialBalance ? { initial_balance: options.initialBalance } : {}),
  })
}

/** 查询钱包余额 */
export async function getCreditAccount(accountId: string): Promise<CreemCreditAccount> {
  return creemFetch<CreemCreditAccount>(`/v1/customer-credits/accounts/${accountId}`, 'GET')
}

export async function getCreditAccountBalance(accountId: string): Promise<number> {
  const result = await creemFetch<{ balance: string }>(`/v1/customer-credits/accounts/${accountId}/balance`, 'GET')
  const balance = Number(result.balance)
  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new Error('Creem credits API returned an invalid account balance')
  }
  return balance
}

/** 列出客户的所有钱包 */
export async function listCreditAccounts(customerId: string): Promise<CreemCreditAccountsPage> {
  return creemFetch<CreemCreditAccountsPage>(
    `/v1/customer-credits/accounts?customer_id=${encodeURIComponent(customerId)}`,
    'GET',
  )
}

export function getCreditAccountsFromPage(page: CreemCreditAccountsPage): CreemCreditAccount[] {
  return page.items ?? page.data ?? []
}

/** 向钱包充值积分 */
export async function creditAccount(
  accountId: string,
  params: { amount: string; reference: string; idempotencyKey: string },
): Promise<CreemCreditTransaction> {
  return creemFetch<CreemCreditTransaction>(
    `/v1/customer-credits/accounts/${accountId}/credit`,
    'POST',
    {
      amount: params.amount,
      reference: params.reference,
      idempotency_key: params.idempotencyKey,
    },
  )
}

export async function listCreditTransactions(reference: string): Promise<{ items: CreemCreditTransaction[] }> {
  const query = new URLSearchParams({ reference })
  return creemFetch<{ items: CreemCreditTransaction[] }>(
    `/v1/customer-credits/transactions?${query.toString()}`,
    'GET',
  )
}

/**
 * 从钱包扣款积分
 * 对于 generation 钱包，moderationId 是必需的
 */
export async function debitAccount(
  accountId: string,
  params: {
    amount: string
    reference: string
    idempotencyKey: string
    moderationId?: string
  },
): Promise<CreemCreditTransaction> {
  return creemFetch<CreemCreditTransaction>(
    `/v1/customer-credits/accounts/${accountId}/debit`,
    'POST',
    {
      amount: params.amount,
      reference: params.reference,
      idempotency_key: params.idempotencyKey,
      ...(params.moderationId ? { moderation_id: params.moderationId } : {}),
    },
  )
}

/** 撤销交易（用于生成失败时退还积分） */
export async function reverseTransaction(
  accountId: string,
  transactionId: string,
): Promise<CreemCreditTransaction> {
  return creemFetch<CreemCreditTransaction>(
    `/v1/customer-credits/accounts/${accountId}/reverse`,
    'POST',
    { transaction_id: transactionId },
  )
}
