import type { ReplicateRequestError } from './request'

/**
 * Replicate 提交错误分类：
 * - definitive：Replicate 明确拒绝，没有创建预测，可以安全退款
 * - ambiguous：超时 / 网络 / 5xx，远端可能已经创建了预测，只能标记 unknown 等待对账
 */
export type ReplicateFailureCode =
  | 'replicate_invalid_input'
  | 'replicate_auth'
  | 'replicate_billing'
  | 'replicate_model_missing'
  | 'replicate_rejected'
  | 'replicate_server_error'
  | 'replicate_unreachable'

export type ReplicateFailureSummary = {
  code: ReplicateFailureCode
  definitive: boolean
  /** platform：平台配置 / 账务问题，需要立刻告警；input：请求参数问题（通常是代码缺陷）；transient：网络或服务端波动 */
  severity: 'platform' | 'input' | 'transient'
  status?: number
  title?: string
  detail?: string
  invalidFields?: Array<{ field: string; type?: string }>
  retryAfter?: number
  errorName?: string
  causeCode?: string
  /** 可写入数据库的紧凑摘要（已脱敏，最多 500 字符） */
  errorDetail: string
}

const MAX_DETAIL_LENGTH = 300
const MAX_STORED_LENGTH = 500

/** 去掉可能出现在报错正文里的签名链接和凭证。 */
export function redactSensitiveText(value: string, maxLength = MAX_DETAIL_LENGTH): string {
  const redacted = value
    .replace(/https?:\/\/[^\s"'<>)]+/gi, '[url]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/\br8_[A-Za-z0-9]+/g, '[redacted]')
    .replace(/\b(?:token|signature|secret|key)=([^\s&"']+)/gi, (match) => `${match.split('=')[0]}=[redacted]`)
    .replace(/\s+/g, ' ')
    .trim()
  return redacted.length > maxLength ? `${redacted.slice(0, maxLength)}...` : redacted
}

type ReplicateErrorBody = {
  title?: unknown
  detail?: unknown
  invalid_fields?: unknown
}

function parseBody(body: unknown): ReplicateErrorBody | null {
  if (typeof body !== 'string' || !body) return null
  try {
    const parsed = JSON.parse(body) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as ReplicateErrorBody) : null
  } catch {
    return null
  }
}

function classifyStatus(status: number): Pick<ReplicateFailureSummary, 'code' | 'definitive' | 'severity'> {
  if (status === 401 || status === 403) return { code: 'replicate_auth', definitive: true, severity: 'platform' }
  if (status === 402) return { code: 'replicate_billing', definitive: true, severity: 'platform' }
  if (status === 404) return { code: 'replicate_model_missing', definitive: true, severity: 'platform' }
  if (status === 400 || status === 422) return { code: 'replicate_invalid_input', definitive: true, severity: 'input' }
  if (status >= 400 && status < 500) return { code: 'replicate_rejected', definitive: true, severity: 'input' }
  return { code: 'replicate_server_error', definitive: false, severity: 'transient' }
}

/** 把 Replicate 请求异常整理成可记录、可落库的脱敏摘要；不会包含原始请求或响应正文。 */
export function summarizeReplicateError(error: unknown): ReplicateFailureSummary {
  const requestError = error as ReplicateRequestError & { body?: string; cause?: { code?: unknown } }
  const errorName = error instanceof Error ? error.name : typeof error
  const status = typeof requestError?.status === 'number' ? requestError.status : undefined

  if (status === undefined) {
    const causeCode = typeof requestError?.cause?.code === 'string' ? requestError.cause.code : undefined
    const message = error instanceof Error ? redactSensitiveText(error.message, 160) : ''
    return {
      code: 'replicate_unreachable',
      definitive: false,
      severity: 'transient',
      errorName,
      causeCode,
      errorDetail: [errorName, causeCode, message].filter(Boolean).join(': ').slice(0, MAX_STORED_LENGTH),
    }
  }

  const parsed = parseBody(requestError.body)
  const title = typeof parsed?.title === 'string' ? redactSensitiveText(parsed.title, 120) : undefined
  const detail = typeof parsed?.detail === 'string'
    ? redactSensitiveText(parsed.detail)
    : parsed ? undefined : redactSensitiveText(requestError.body ?? '', 160) || undefined
  const invalidFields = Array.isArray(parsed?.invalid_fields)
    ? (parsed.invalid_fields as Array<{ field?: unknown; type?: unknown }>)
      .flatMap(item => typeof item?.field === 'string'
        ? [{ field: item.field.slice(0, 60), type: typeof item.type === 'string' ? item.type.slice(0, 60) : undefined }]
        : [])
      .slice(0, 10)
    : undefined

  const classification = classifyStatus(status)
  const parts = [`${status}`, title, detail].filter(Boolean).join(' ')
  const fields = invalidFields?.length
    ? ` fields=${invalidFields.map(item => item.type ? `${item.field}(${item.type})` : item.field).join(',')}`
    : ''
  return {
    ...classification,
    status,
    title,
    detail,
    invalidFields,
    retryAfter: requestError.retryAfter,
    errorName,
    errorDetail: `${parts}${fields}`.slice(0, MAX_STORED_LENGTH),
  }
}

/** 统一的提交失败日志；平台级问题带 [ALERT] 前缀方便日志告警规则匹配。 */
export function logReplicateSubmissionFailure(
  context: Record<string, unknown>,
  summary: ReplicateFailureSummary,
) {
  const { errorDetail: _errorDetail, ...fields } = summary
  const prefix = summary.severity === 'platform' ? '[Replicate][ALERT] Submission failed' : '[Replicate] Submission failed'
  console.error(prefix, { ...context, ...fields })
}
