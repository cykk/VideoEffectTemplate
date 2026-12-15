import { createHmac, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, notInArray, or, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '@markless/server/src/lib/db/client'
import { aiJobs } from '@markless/server/src/lib/db/schema/ai-jobs'
import { creditTransactions, userCredits } from '@markless/server/src/lib/db/schema/credits'
import { users } from '@markless/server/src/lib/db/schema/users'
import { userSubscriptions } from '@markless/server/src/lib/db/schema/subscriptions'
import { CreditService } from '@markless/server/src/lib/credits/service'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { buildWebhookUrl } from '@markless/shared/src/lib/config/urls'
import { requestReplicatePrediction, type ReplicateRequestError } from '@markless/server/src/lib/replicate/request'
import { getReplicatePrediction } from '@markless/server/src/lib/replicate/request'
import { screenPrompt } from '@markless/server/src/lib/payments/creem/moderation'
import { debitAccount as creemDebitAccount, reverseTransaction as creemReverseTransaction } from '@markless/server/src/lib/payments/creem/credits'
import { resolveCheckoutProvider } from '@markless/server/src/lib/payments/routing'
import { screenPromptWithWaffo, WaffoPromptSafetyError } from '@markless/server/src/lib/payments/providers/waffo/content-safety'
import { getPresignedUrl, headR2Object } from '@markless/server/src/lib/storage/r2-storage'
import { calculateAiFeatureCredits, getAiFeature, resolveAiFeatureRun, validateAiFeatureOptions } from './features'
import { persistAiOutput } from './output'
import { RAINDANCE_DEFAULT_PROMPT } from './raindance'
import { resolveAiUploadKey } from './uploads'
import { MUSIC_VIDEO_UPLOAD_PREFIX, resolveMusicVideoAudioKey } from './music-video-uploads'
import { tasks } from '@trigger.dev/sdk/v3'
import { validateVideoExtensionUpload } from './video-extension-uploads'
import { VIDEO_EXTENSION_FEATURE_KEY } from './video-extension'

type Prediction = { id: string; status: string; output?: unknown; error?: string | null }
/** prompt 用于文字类任务；imageKeys 为已校验的 R2 对象键。 */
type ReserveInput = {
  prompt?: string
  imageKeys?: string[]
  audioKey?: string
  videoKey?: string
  variantSlug?: string
  options?: Record<string, string | number | boolean>
}
/** 提交入口接收的是用户可见的上传令牌，而不是对象键。 */
export type SubmitAiJobInput = {
  prompt?: string
  images?: unknown
  audio?: unknown
  video?: unknown
  variantSlug?: string
  options?: Record<string, string | number | boolean>
}
const IMAGE_URL_TTL_SECONDS = 6 * 3600
const terminal = ['succeeded', 'failed', 'canceled']

export function aiWebhookToken(jobId: string): string {
  const secret = getEnv('REPLICATE_WEBHOOK_SECRET')
  if (!secret) throw new Error('Replicate webhook secret is not configured')
  return createHmac('sha256', secret).update(`ai-job:${jobId}`).digest('hex')
}

export function verifyAiWebhookToken(jobId: string, token: string | null): boolean {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false
  try { return timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(aiWebhookToken(jobId), 'hex')) }
  catch { return false }
}

export async function getAiJobs(userId: string) {
  return db.select().from(aiJobs).where(eq(aiJobs.userId, userId)).orderBy(desc(aiJobs.createdAt)).limit(50)
}

export async function getAiJobsPage(
  userId: string,
  limit: number,
  cursor?: { createdAt: Date; id: string },
) {
  const conditions = cursor
    ? and(
        eq(aiJobs.userId, userId),
        or(
          lt(aiJobs.createdAt, cursor.createdAt),
          and(eq(aiJobs.createdAt, cursor.createdAt), lt(aiJobs.id, cursor.id)),
        ),
      )
    : eq(aiJobs.userId, userId)
  return db.select().from(aiJobs).where(conditions)
    .orderBy(desc(aiJobs.createdAt), desc(aiJobs.id)).limit(limit + 1)
}

export async function getAiJob(userId: string, id: string) {
  const [job] = await db.select().from(aiJobs).where(and(eq(aiJobs.id, id), eq(aiJobs.userId, userId)))
  return job || null
}

export async function getAiJobByRequestKey(userId: string, requestKey: string) {
  const [job] = await db.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
  return job || null
}

export async function reserveAiJob(userId: string, requestKey: string, featureKey: string, input: ReserveInput) {
  const feature = getAiFeature(featureKey)
  if (!feature || !/^[a-z0-9_-]{1,40}$/.test(featureKey)) throw new Error('app.ai.jobs.error.unavailable')
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(requestKey)) throw new Error('app.ai.jobs.error.invalid')
  const run = resolveAiFeatureRun(feature, input.variantSlug)
  if (input.variantSlug && feature.variants && !feature.variants[input.variantSlug]) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  let storedInput: Record<string, unknown>
  if (feature.kind === 'image_pair') {
    const keys = input.imageKeys
    if (
      !Array.isArray(keys) ||
      keys.length !== 2 ||
      new Set(keys).size !== 2 ||
      !keys.every((key) => typeof key === 'string' && key.startsWith('private/ai-uploads/'))
    ) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    storedInput = { prompt: feature.prompt || RAINDANCE_DEFAULT_PROMPT, imageKeys: keys, variantSlug: input.variantSlug }
  } else if (feature.kind === 'image_single') {
    const keys = input.imageKeys
    if (
      !Array.isArray(keys) ||
      keys.length !== 1 ||
      typeof keys[0] !== 'string' ||
      !keys[0].startsWith('private/ai-uploads/')
    ) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    if (!input.prompt?.trim() || input.prompt.length > 2000) throw new Error('app.ai.jobs.error.invalid')
    storedInput = {
      prompt: input.prompt.trim(),
      imageKeys: keys,
      variantSlug: input.variantSlug,
      options: input.options ?? {},
    }
  } else if (feature.kind === 'audio_single') {
    if (!input.audioKey || !input.audioKey.startsWith(MUSIC_VIDEO_UPLOAD_PREFIX)) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    if (input.prompt && input.prompt.length > 2000) throw new Error('app.ai.jobs.error.invalid')
    const options = input.options ?? {}
    for (const [option, value] of Object.entries(options)) {
      if (!feature.optionFields?.[option] || !['string', 'number', 'boolean'].includes(typeof value)) {
        throw new Error('app.ai.jobs.error.invalid')
      }
      if (option === 'aspectRatio' && !['9:16', '16:9', '1:1'].includes(String(value))) {
        throw new Error('app.ai.jobs.error.invalid')
      }
    }
    storedInput = {
      prompt: input.prompt?.trim() ?? '',
      audioKey: input.audioKey,
      variantSlug: input.variantSlug,
      options,
    }
  } else if (feature.kind === 'video_single') {
    if (!input.videoKey || !input.videoKey.startsWith('private/ai-video-extension-uploads/')) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    if (input.prompt && input.prompt.length > 2000) throw new Error('app.ai.jobs.error.invalid')
    const extension = run.extension
    if (!extension) throw new Error('app.ai.jobs.error.unavailable')
    const options = input.options ?? {}
    const seconds = options.extensionSeconds
    const resolution = options.resolution
    const aspectRatio = options.aspectRatio
    if (typeof seconds !== 'number' || typeof resolution !== 'string' || typeof aspectRatio !== 'string') {
      throw new Error('app.ai.jobs.error.invalid')
    }
    const durationOption = extension.options.find((option) => option.seconds === seconds)
    if (!durationOption || !durationOption.resolutions.includes(resolution) || !durationOption.aspectRatios.includes(aspectRatio)) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    const storedOptions: Record<string, string | number | boolean> = { extensionSeconds: seconds, resolution, aspectRatio }
    for (const [name, value] of Object.entries(options)) {
      if (name === 'extensionSeconds' || name === 'resolution' || name === 'aspectRatio') continue
      const variant = input.variantSlug ? feature.variants?.[input.variantSlug] : undefined
      const allowedValues = variant?.optionValues?.[name] ?? feature.optionValues?.[name]
      if (!feature.optionFields?.[name] || !allowedValues?.includes(value)) {
        throw new Error('app.ai.jobs.error.invalid')
      }
      storedOptions[name] = value
    }
    storedInput = {
      prompt: input.prompt?.trim() ?? '',
      videoKey: input.videoKey,
      variantSlug: input.variantSlug,
      options: storedOptions,
    }
  } else {
    if (!input.prompt?.trim() || input.prompt.length > 2000) throw new Error('app.ai.jobs.error.invalid')
    storedInput = { prompt: input.prompt.trim(), variantSlug: input.variantSlug, options: input.options ?? {} }
  }
  const pricingOptions = input.options ?? {}
  if (!validateAiFeatureOptions(feature, input.variantSlug, pricingOptions)) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  // Temporary: set AI_CREDITS_DISABLED=true to skip charging while the feature is being tested.
  const chargeCredits = process.env.AI_CREDITS_DISABLED === 'true'
    ? 0
    : calculateAiFeatureCredits(feature, input.variantSlug, pricingOptions)

  // 检查用户是否通过 Creem 支付（有 Creem 钱包）
  const [userRecord] = await db.select({
    creemCreditAccountId: users.creemCreditAccountId,
  }).from(users).where(eq(users.id, userId))
  const activeProvider = resolveCheckoutProvider('one_time')
  const [creditAccount] = await db.select({ paymentProvider: userCredits.paymentProvider })
    .from(userCredits).where(eq(userCredits.userId, userId)).limit(1)
  const ledgerProvider = creditAccount?.paymentProvider ?? null
  if (ledgerProvider && ledgerProvider !== 'creem' && ledgerProvider !== 'waffo') {
    throw new Error('app.ai.jobs.error.unavailable')
  }
  const isCreemUser = !!userRecord?.creemCreditAccountId
  const useCreemCredits = ledgerProvider === 'creem' || (!ledgerProvider && isCreemUser && activeProvider === 'creem')
  const useWaffoCredits = ledgerProvider === 'waffo' || (!ledgerProvider && activeProvider === 'waffo')
  const shouldScreenWithWaffo = ledgerProvider === 'waffo' || activeProvider === 'waffo'
  let waffoModerationId: string | null = null

  if (shouldScreenWithWaffo && chargeCredits > 0) {
    const promptForModeration = input.prompt?.trim() || `[${featureKey}] generation request`
    const moderation = await screenPromptWithWaffo(promptForModeration)
    waffoModerationId = moderation.requestId
  }

  // ── Creem 双轨: Moderation → Creem Debit ──
  if (useCreemCredits && chargeCredits > 0) {
    // 获取用于审核的 prompt（video_single 可能没有 prompt）
    const promptForModeration = (input.prompt?.trim()) || `[${featureKey}] generation request`

    // 1. Moderation API 审核
    const moderation = await screenPrompt(promptForModeration, userId)
    if (moderation.decision === 'deny') {
      throw new Error('app.ai.jobs.error.moderation_denied')
    }
    if (moderation.decision === 'flag') {
      throw new Error('app.ai.jobs.error.moderation_flagged')
    }

    // 2. 在本地 DB 创建 job 记录 + 本地积分同步扣除
    return db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
      const [existing] = await tx.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
      if (existing) return { job: existing, created: false }

      // 本地积分检查 + 扣除（保持 UI 余额同步）
      await CreditService.getOrCreateUserCredits(userId, tx)
      const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for('update')
      if (!account || account.totalBalance < chargeCredits) throw new Error('app.ai.jobs.error.credits')
      let remaining = chargeCredits
      const subscription = Math.min(account.subscriptionCredits, remaining); remaining -= subscription
      const bonus = Math.min(account.bonusCredits, remaining); remaining -= bonus
      const purchased = Math.min(account.purchasedCredits, remaining); remaining -= purchased
      if (remaining !== 0) throw new Error('app.ai.jobs.error.credits')

      const id = nanoid()

      // 3. Creem Debit（带 moderation_id）
      let creemDebitTxn: { id: string } | null = null
      try {
        creemDebitTxn = await creemDebitAccount(userRecord.creemCreditAccountId!, {
          amount: String(chargeCredits),
          reference: `ai:${id}`,
          idempotencyKey: `ai:reserve:${id}`,
          moderationId: moderation.id,
        })
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err)
        if (errMsg.includes('insufficient_balance')) {
          throw new Error('app.ai.jobs.error.credits')
        }
        throw new Error(`app.ai.jobs.error.creem_debit_failed`)
      }

      // 4. 写入 job 记录 + 本地积分扣除
      const [job] = await tx.insert(aiJobs).values({
        id, userId, requestKey, featureKey,
        modelVersion: run.version, credits: chargeCredits, input: storedInput,
        creditBreakdown: { subscription, bonus, purchased },
        status: feature.kind === 'video_single' ? 'validating' : 'reserved',
        creemDebitId: creemDebitTxn?.id ?? null,
        creemModerationId: moderation.id,
        waffoModerationId,
      }).returning()
      await tx.update(userCredits).set({ subscriptionCredits: account.subscriptionCredits - subscription,
        bonusCredits: account.bonusCredits - bonus, purchasedCredits: account.purchasedCredits - purchased,
        totalBalance: account.totalBalance - chargeCredits, totalSpent: account.totalSpent + chargeCredits,
        updatedAt: new Date() }).where(eq(userCredits.userId, userId))
      await tx.insert(creditTransactions).values({ id: nanoid(), userId, type: 'usage', amount: -chargeCredits,
        source: 'usage', balanceAfter: account.totalBalance - chargeCredits,
        idempotencyKey: `ai:reserve:${id}`, metadata: { jobId: id, featureKey, breakdown: job.creditBreakdown, creemDebitId: creemDebitTxn?.id } })

      return { job, created: true }
    })
  }

  // ── 本地积分扣除（非 Creem 用户 / 其他支付平台） ──
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [existing] = await tx.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
    if (existing) return { job: existing, created: false }
    await CreditService.getOrCreateUserCredits(userId, tx)
    const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for('update')
    if (!account || account.totalBalance < chargeCredits) throw new Error('app.ai.jobs.error.credits')
    let remaining = chargeCredits
    const subscription = Math.min(account.subscriptionCredits, remaining); remaining -= subscription
    const bonus = Math.min(account.bonusCredits, remaining); remaining -= bonus
    const purchased = Math.min(account.purchasedCredits, remaining); remaining -= purchased
    if (remaining !== 0) throw new Error('app.ai.jobs.error.credits')
    const id = nanoid()
    const [job] = await tx.insert(aiJobs).values({ id, userId, requestKey, featureKey,
      modelVersion: run.version, credits: chargeCredits, input: storedInput,
      creditBreakdown: { subscription, bonus, purchased },
      waffoModerationId,
      status: feature.kind === 'video_single' ? 'validating' : 'reserved' }).returning()
    await tx.update(userCredits).set({ subscriptionCredits: account.subscriptionCredits - subscription,
      bonusCredits: account.bonusCredits - bonus, purchasedCredits: account.purchasedCredits - purchased,
      totalBalance: account.totalBalance - chargeCredits, totalSpent: account.totalSpent + chargeCredits,
      updatedAt: new Date() }).where(eq(userCredits.userId, userId))
    await tx.insert(creditTransactions).values({ id: nanoid(), userId, type: 'usage', amount: -chargeCredits,
      source: 'usage', balanceAfter: account.totalBalance - chargeCredits,
      idempotencyKey: `ai:reserve:${id}`, metadata: { jobId: id, featureKey, breakdown: job.creditBreakdown } })
    return { job, created: true }
  })
}

export async function releaseAiJob(id: string, reason: string,
  review?: { adminId: string; evidence: string }) {
  return db.transaction(async tx => {
    const [candidate] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id))
    if (!candidate) return null
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${candidate.userId}))`)
    const [job] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id)).for('update')
    if (!job) return null
    if (terminal.includes(job.status)) {
      if (review) throw new Error('Job is already settled')
      return job
    }
    if (review && (job.predictionId || !['reserved', 'submitting', 'unknown'].includes(job.status)
      || job.createdAt > new Date(Date.now() - 10 * 60000))) {
      throw new Error('Job is not eligible for manual release')
    }

    // ── Creem 双轨: 通过 Creem API 撤销交易 + 本地积分退还 ──
    if (job.creemDebitId) {
      const [userRecord] = await tx.select({
        creemCreditAccountId: users.creemCreditAccountId,
      }).from(users).where(eq(users.id, job.userId))

      // Creem 撤销（best-effort，不阻塞本地状态更新）
      if (userRecord?.creemCreditAccountId) {
        try {
          await creemReverseTransaction(userRecord.creemCreditAccountId, job.creemDebitId)
        } catch (err) {
          console.error('[AI jobs] Creem reverse transaction failed', {
            jobId: id, debitId: job.creemDebitId, error: err instanceof Error ? err.message : String(err),
          })
        }
      }

      // 本地积分也同步退还（保持 UI 余额一致）
      await CreditService.getOrCreateUserCredits(job.userId, tx)
      const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, job.userId)).for('update')
      const activeSubscriptions = await tx.select().from(userSubscriptions).where(and(eq(userSubscriptions.userId, job.userId),
        eq(userSubscriptions.status, 'active'), gt(userSubscriptions.currentPeriodEnd, new Date())))
      const latestGrant = activeSubscriptions.reduce<Date | null>((latest, subscription) =>
        subscription.lastCreditGrantAt && (!latest || subscription.lastCreditGrantAt > latest)
          ? subscription.lastCreditGrantAt : latest, null)
      const sameGrantPeriod = latestGrant !== null && latestGrant <= job.createdAt &&
        activeSubscriptions.some(subscription => subscription.currentPeriodStart <= job.createdAt)
      const restoredSubscription = sameGrantPeriod ? job.creditBreakdown.subscription : 0
      const restored = restoredSubscription + job.creditBreakdown.bonus + job.creditBreakdown.purchased
      const [updated] = await tx.update(aiJobs).set({ status: 'failed', errorCode: reason,
        completedAt: new Date(), updatedAt: new Date() }).where(eq(aiJobs.id, id)).returning()
      if (restored > 0) {
        const balance = account.totalBalance + restored
        await tx.update(userCredits).set({ subscriptionCredits: account.subscriptionCredits + restoredSubscription,
          bonusCredits: account.bonusCredits + job.creditBreakdown.bonus,
          purchasedCredits: account.purchasedCredits + job.creditBreakdown.purchased,
          totalBalance: balance, totalSpent: Math.max(0, account.totalSpent - restored), updatedAt: new Date() })
          .where(eq(userCredits.userId, job.userId))
        await tx.insert(creditTransactions).values({ id: nanoid(), userId: job.userId, type: 'adjustment',
          amount: restored, source: 'usage', balanceAfter: balance, idempotencyKey: `ai:release:${id}`,
          metadata: { jobId: id, reason, review, creemReversed: true, expiredSubscriptionCredits: job.creditBreakdown.subscription - restoredSubscription } })
      }
      return updated
    }

    // ── 本地积分退还（非 Creem 用户） ──
    await CreditService.getOrCreateUserCredits(job.userId, tx)
    const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, job.userId)).for('update')
    const activeSubscriptions = await tx.select().from(userSubscriptions).where(and(eq(userSubscriptions.userId, job.userId),
      eq(userSubscriptions.status, 'active'), gt(userSubscriptions.currentPeriodEnd, new Date())))
    const latestGrant = activeSubscriptions.reduce<Date | null>((latest, subscription) =>
      subscription.lastCreditGrantAt && (!latest || subscription.lastCreditGrantAt > latest)
        ? subscription.lastCreditGrantAt : latest, null)
    const sameGrantPeriod = latestGrant !== null && latestGrant <= job.createdAt &&
      activeSubscriptions.some(subscription => subscription.currentPeriodStart <= job.createdAt)
    const restoredSubscription = sameGrantPeriod ? job.creditBreakdown.subscription : 0
    const restored = restoredSubscription + job.creditBreakdown.bonus + job.creditBreakdown.purchased
    const [updated] = await tx.update(aiJobs).set({ status: 'failed', errorCode: reason,
      completedAt: new Date(), updatedAt: new Date() }).where(eq(aiJobs.id, id)).returning()
    if (restored > 0) {
      const balance = account.totalBalance + restored
      await tx.update(userCredits).set({ subscriptionCredits: account.subscriptionCredits + restoredSubscription,
        bonusCredits: account.bonusCredits + job.creditBreakdown.bonus,
        purchasedCredits: account.purchasedCredits + job.creditBreakdown.purchased,
        totalBalance: balance, totalSpent: Math.max(0, account.totalSpent - restored), updatedAt: new Date() })
        .where(eq(userCredits.userId, job.userId))
      await tx.insert(creditTransactions).values({ id: nanoid(), userId: job.userId, type: 'adjustment',
        amount: restored, source: 'usage', balanceAfter: balance, idempotencyKey: `ai:release:${id}`,
        metadata: { jobId: id, reason, review, expiredSubscriptionCredits: job.creditBreakdown.subscription - restoredSubscription } })
    } else if (review) {
      await tx.insert(creditTransactions).values({ id: nanoid(), userId: job.userId,
        type: 'adjustment', amount: 0, source: 'usage', balanceAfter: account.totalBalance,
        idempotencyKey: `ai:release:${id}`,
        metadata: { jobId: id, reason, review, expiredSubscriptionCredits: job.creditBreakdown.subscription } })
    }
    return updated
  })
}

/** 把已落库的任务输入转换成模型输入；双图任务需要为私有对象生成临时可读链接。 */
export async function buildModelInput(job: typeof aiJobs.$inferSelect): Promise<Record<string, unknown>> {
  const feature = getAiFeature(job.featureKey)
  if (!feature) return job.input as Record<string, unknown>
  const stored = job.input as {
    prompt?: string
    imageKeys?: unknown
    audioKey?: unknown
    videoKey?: unknown
    variantSlug?: string
    options?: Record<string, string | number | boolean>
  }
  const run = resolveAiFeatureRun(feature, stored.variantSlug)
  const imageKeys = stored.imageKeys
  if (feature.kind === 'image_pair' && Array.isArray(imageKeys) && imageKeys.length === 2) {
    const [first, second] = await Promise.all(imageKeys.map((key) => getPresignedUrl(String(key), IMAGE_URL_TTL_SECONDS)))
    return {
      ...run.params,
      ...(stored.options ?? {}),
      [feature.promptField]: stored.prompt,
      [feature.imageFields[0]]: first,
      [feature.imageFields[1]]: second,
    }
  }
  if (feature.kind === 'image_single' && Array.isArray(imageKeys) && imageKeys.length === 1) {
    const [url] = await Promise.all(imageKeys.map((key) => getPresignedUrl(String(key), IMAGE_URL_TTL_SECONDS)))
    return {
      ...run.params,
      ...(stored.options ?? {}),
      [feature.promptField]: stored.prompt,
      [feature.imageFields[0]]: url,
    }
  }
  if (feature.kind === 'audio_single' && typeof stored.audioKey === 'string' && feature.audioField) {
    const audioUrl = await getPresignedUrl(stored.audioKey, IMAGE_URL_TTL_SECONDS)
    const mappedOptions = Object.fromEntries(Object.entries(stored.options ?? {}).flatMap(([option, value]) => {
      const field = feature.optionFields?.[option]
      return field ? [[field, value]] : []
    }))
    return {
      ...run.params,
      ...mappedOptions,
      [feature.promptField]: stored.prompt,
      [feature.audioField]: audioUrl,
    }
  }
  if (feature.kind === 'video_single' && typeof stored.videoKey === 'string' && feature.videoField) {
    const videoUrl = await getPresignedUrl(stored.videoKey, IMAGE_URL_TTL_SECONDS)
    const mappedOptions = Object.fromEntries(Object.entries(stored.options ?? {}).flatMap(([option, value]) => {
      const field = feature.optionFields?.[option]
      return field ? [[field, value]] : []
    }))
    const resolvedVideoField = run.videoField ?? feature.videoField
    const resolvedVideoFormat = run.videoInputFormat ?? feature.videoInputFormat
    return {
      ...run.params,
      ...mappedOptions,
      [feature.promptField]: stored.prompt,
      [resolvedVideoField]: resolvedVideoFormat === 'url_array' ? [videoUrl] : videoUrl,
    }
  }
  return { ...run.params, ...(stored.options ?? {}), prompt: stored.prompt }
}

export async function submitAiJob(userId: string, requestKey: string, featureKey: string, input: string | SubmitAiJobInput) {
  const submitted: SubmitAiJobInput = typeof input === 'string' ? { prompt: input } : input
  const existing = await getAiJobByRequestKey(userId, requestKey)
  if (existing) return existing
  const feature = getAiFeature(featureKey)
  let imageKeys: string[] | undefined
  let audioKey: string | undefined
  let videoKey: string | undefined
  if (feature?.kind === 'image_pair' || feature?.kind === 'image_single') {
    const existing = await getAiJobByRequestKey(userId, requestKey)
    if (existing) return existing
    const tokens = Array.isArray(submitted.images) ? submitted.images : []
    const keys = tokens.map(resolveAiUploadKey)
    const expected = feature.kind === 'image_pair' ? 2 : 1
    if (tokens.length !== expected || keys.some((key) => !key) || new Set(keys).size !== expected) {
      throw new Error('app.ai.jobs.error.invalid')
    }
    imageKeys = keys as string[]
    try {
      await Promise.all(imageKeys.map((key) => headR2Object(key)))
    } catch {
      throw new Error('app.ai.jobs.error.invalid')
    }
  }
  if (feature?.kind === 'audio_single') {
    const key = resolveMusicVideoAudioKey(submitted.audio)
    if (!key) throw new Error('app.ai.jobs.error.invalid')
    try { await headR2Object(key) }
    catch { throw new Error('app.ai.jobs.error.invalid') }
    audioKey = key
  }
  if (feature?.kind === 'video_single') {
    const variantSlug = typeof submitted.variantSlug === 'string' ? submitted.variantSlug : ''
    const { upload } = await validateVideoExtensionUpload(submitted.video, variantSlug)
    videoKey = upload.key
  }
  const options =
    submitted.options && typeof submitted.options === 'object' && !Array.isArray(submitted.options)
      ? submitted.options
      : undefined
  const variantSlug = typeof submitted.variantSlug === 'string' ? submitted.variantSlug : undefined
  const { job, created } = await reserveAiJob(userId, requestKey, featureKey, {
    prompt: submitted.prompt,
    imageKeys,
    audioKey,
    videoKey,
    variantSlug,
    options,
  })
  if (!created) return job
  if (feature?.kind === 'video_single') {
    try {
      await tasks.trigger('video-extension-prepare', { jobId: job.id }, { idempotencyKey: `video-extension-prepare:${job.id}` })
    } catch (error) {
      console.error('[Video extension] Preparation dispatch failed', { jobId: job.id, error })
      throw new Error('app.ai.jobs.error.pending')
    }
    return (await getAiJob(userId, job.id))!
  }
  let webhook: string
  try { webhook = buildWebhookUrl(`/api/webhooks/replicate/jobs/${job.id}?token=${aiWebhookToken(job.id)}`) }
  catch { await releaseAiJob(job.id, 'webhook_unavailable'); throw new Error('app.ai.jobs.error.unavailable') }
  let modelInput: Record<string, unknown>
  try { modelInput = await buildModelInput(job) }
  catch { await releaseAiJob(job.id, 'input_unavailable'); throw new Error('app.ai.jobs.error.unavailable') }
  let prediction: Prediction
  await db.update(aiJobs).set({ status: 'submitting', updatedAt: new Date() })
    .where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'reserved')))
  try {
    prediction = await requestReplicatePrediction<Prediction>({ version: job.modelVersion,
      input: modelInput, webhook, webhook_events_filter: ['completed'] })
    if (!prediction.id) throw new Error('Missing prediction ID')
  } catch (error) {
    const status = (error as ReplicateRequestError)?.status
    if (typeof status === 'number' && status >= 400 && status < 500) {
      await releaseAiJob(job.id, 'replicate_rejected')
      throw new Error('app.ai.jobs.error.unavailable')
    }
    await db.update(aiJobs).set({ status: 'unknown', errorCode: 'remote_submission_unknown', updatedAt: new Date() })
      .where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'submitting')))
    throw new Error('app.ai.jobs.error.pending')
  }
  await db.update(aiJobs).set({ predictionId: prediction.id,
    status: terminal.includes(prediction.status) ? 'processing_output' : prediction.status,
    updatedAt: new Date() }).where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'submitting')))
  if (terminal.includes(prediction.status)) {
    try { await completeAiJob(job.id, prediction) }
    catch (error) {
      console.error('[AI jobs] Prediction output requires reconciliation', { jobId: job.id, error })
    }
  }
  return (await getAiJob(userId, job.id))!
}

export async function completeAiJob(id: string, prediction: Prediction) {
  const [candidate] = await db.select().from(aiJobs).where(eq(aiJobs.id, id))
  if (!candidate || terminal.includes(candidate.status) || !prediction.id || !terminal.includes(prediction.status)) return candidate || null
  if (candidate.predictionId && candidate.predictionId !== prediction.id) throw new Error('Prediction identity mismatch')
  if (candidate.featureKey === VIDEO_EXTENSION_FEATURE_KEY && candidate.status === 'assembling') {
    await tasks.trigger('video-extension-assemble', { jobId: id }, { idempotencyKey: `video-extension-assemble:${id}` })
    return candidate
  }
  if (prediction.status !== 'succeeded') return releaseAiJob(id, prediction.status)
  const feature = getAiFeature(candidate.featureKey)
  const output = await persistAiOutput(candidate.userId, id, prediction.output,
    feature?.kind === 'audio_single' || feature?.kind === 'video_single' ? 'video' : undefined)
  if (output.kind === 'invalid') return releaseAiJob(id, 'unsupported_video_output')
  if (feature?.kind === 'video_single') {
    const [job] = await db.update(aiJobs).set({ predictionId: prediction.id, status: 'assembling',
      output, updatedAt: new Date() }).where(and(eq(aiJobs.id, id), notInArray(aiJobs.status, terminal))).returning()
    if (job) {
      await tasks.trigger('video-extension-assemble', { jobId: id }, { idempotencyKey: `video-extension-assemble:${id}` })
    }
    return job ?? null
  }
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${candidate.userId}))`)
    const [job] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id)).for('update')
    if (!job || terminal.includes(job.status)) return job || null
    if (job.predictionId && job.predictionId !== prediction.id) throw new Error('Prediction identity mismatch')
    const [updated] = await tx.update(aiJobs).set({ predictionId: prediction.id, status: 'succeeded',
      output,
      completedAt: new Date(), updatedAt: new Date() }).where(eq(aiJobs.id, id)).returning()
    return updated
  })
}

/** Read-only reconciliation never creates a second prediction. */
export async function reconcileAiJobs(limit = 20) {
  if (!getEnv('REPLICATE_API_TOKEN')) return { disabled: true }
  const candidates = await db.select().from(aiJobs).where(and(isNotNull(aiJobs.predictionId),
    notInArray(aiJobs.status, terminal), lt(aiJobs.updatedAt, new Date(Date.now() - 2 * 60000))))
    .orderBy(aiJobs.updatedAt).limit(limit)
  let processed = 0, failed = 0
  for (const job of candidates) {
    try {
      const prediction = await getReplicatePrediction<Prediction>(job.predictionId!)
      if (prediction.id !== job.predictionId) throw new Error('Prediction identity mismatch')
      if (terminal.includes(prediction.status)) await completeAiJob(job.id, prediction)
      else await db.update(aiJobs).set({ status: prediction.status, updatedAt: new Date() }).where(eq(aiJobs.id, job.id))
      processed++
    } catch {
      failed++
      console.error('[AI jobs] Reconciliation requires attention', { jobId: job.id })
    }
  }
  const staleAt = new Date(Date.now() - 10 * 60000)
  const unresolved = await db.select({ id: aiJobs.id, featureKey: aiJobs.featureKey, status: aiJobs.status,
    updatedAt: aiJobs.updatedAt }).from(aiJobs).where(and(
    isNull(aiJobs.predictionId), inArray(aiJobs.status, ['reserved', 'submitting', 'unknown', 'validating']),
    lt(aiJobs.updatedAt, staleAt))).limit(limit)
  for (const job of unresolved) {
    if (job.status === 'validating' && job.featureKey === VIDEO_EXTENSION_FEATURE_KEY) {
      try {
        await tasks.trigger('video-extension-prepare', { jobId: job.id }, {
          idempotencyKey: `video-extension-prepare:${job.id}:${Math.floor(job.updatedAt.getTime() / 600000)}`,
        })
        await db.update(aiJobs).set({ updatedAt: new Date() }).where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'validating')))
      } catch (error) {
        failed++
        console.error('[Video extension] Could not redispatch validation', { jobId: job.id, error })
      }
    } else if (job.status !== 'unknown') await db.update(aiJobs).set({ status: 'unknown',
      errorCode: 'remote_submission_unverified', updatedAt: new Date() })
      .where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, job.status), isNull(aiJobs.predictionId)))
  }
  if (unresolved.length) console.error('[AI jobs] Remote submissions need manual verification', { jobIds: unresolved.map(job => job.id) })
  return { processed, failed, unresolved: unresolved.length }
}

export async function getAiJobsNeedingReview(limit = 100) {
  return db.select({ id: aiJobs.id, userId: aiJobs.userId, status: aiJobs.status,
    predictionId: aiJobs.predictionId, errorCode: aiJobs.errorCode,
    createdAt: aiJobs.createdAt, updatedAt: aiJobs.updatedAt })
    .from(aiJobs).where(and(inArray(aiJobs.status, ['reserved', 'submitting', 'unknown']),
      lt(aiJobs.createdAt, new Date(Date.now() - 10 * 60000))))
    .orderBy(aiJobs.updatedAt).limit(limit)
}
