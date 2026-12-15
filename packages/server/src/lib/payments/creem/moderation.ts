import { newCreemClient } from './index'

export type ModerationDecision = 'allow' | 'deny' | 'flag'

export type ModerationResult = {
  id: string
  prompt: string
  decision: ModerationDecision
  externalId?: string
}

/**
 * Creem Moderation API — 在 AI 生成前审核用户 prompt
 *
 * Creem Gen AI 合规要求：所有生成/编辑图片或视频的操作
 * 都必须先通过 Moderation API 审核 prompt。
 *
 * 决策结果：
 * - allow: 安全，可以继续生成，返回的 id 用于授权后续 debit
 * - deny: 违反内容策略，Creem 会拒绝关联的 debit
 * - flag: 审核未完成，需要重试
 */
export async function screenPrompt(
  prompt: string,
  externalId?: string,
): Promise<ModerationResult> {
  const client = newCreemClient()
  const baseUrl = client.env() === 'production'
    ? 'https://api.creem.io'
    : 'https://test-api.creem.io'

  const body: Record<string, string> = { prompt }
  if (externalId) body.external_id = externalId

  const response = await fetch(`${baseUrl}/v1/moderation/prompt`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': client.apiKey(),
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Creem moderation failed: ${response.status} ${errorText}`)
  }

  const data = await response.json() as {
    id: string
    prompt: string
    decision: ModerationDecision
    external_id?: string
  }

  return {
    id: data.id,
    prompt: data.prompt,
    decision: data.decision,
    externalId: data.external_id,
  }
}
