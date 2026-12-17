import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, notInArray, or, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '@markless/server/src/lib/db/client'
import { aiJobs } from '@markless/server/src/lib/db/schema/ai-jobs'
import { aiJobFavorites } from '@markless/server/src/lib/db/schema/ai-job-favorites'
import { creditTransactions, userCredits } from '@markless/server/src/lib/db/schema/credits'
import { users } from '@markless/server/src/lib/db/schema/users'
import { userSubscriptions } from '@markless/server/src/lib/db/schema/subscriptions'
import { CreditService } from '@markless/server/src/lib/credits/service'
import { getEnv } from '@markless/shared/src/lib/config/env'
import { buildWebhookUrl } from '@markless/shared/src/lib/config/urls'
import { requestReplicatePrediction } from '@markless/server/src/lib/replicate/request'
import { logReplicateSubmissionFailure, redactSensitiveText, summarizeReplicateError } from '@markless/server/src/lib/replicate/errors'
import { getReplicatePrediction } from '@markless/server/src/lib/replicate/request'
import { screenPrompt } from '@markless/server/src/lib/payments/creem/moderation'
import { debitAccount as creemDebitAccount, getCreditAccount, reverseTransaction as creemReverseTransaction } from '@markless/server/src/lib/payments/creem/credits'
import { resolveCheckoutProvider } from '@markless/server/src/lib/payments/routing'
import { getUserCreditBalance } from '@markless/server/src/lib/credits/balance'
import { publishAiJobUpdate } from './events'
import { screenPromptWithWaffo, WaffoPromptSafetyError } from '@markless/server/src/lib/payments/providers/waffo/content-safety'
import { deleteFromR2, getPresignedUrl, headR2Object } from '@markless/server/src/lib/storage/r2-storage'
import { calculateAiFeatureCredits, getAiFeature, listAiFeatures, resolveAiFeatureRun, validateAiFeatureOptions } from './features'
import { persistAiOutput } from './output'
import { logAiJobStage, replicateTimings } from './job-timing'
import { RAINDANCE_DEFAULT_PROMPT } from './raindance'
import { resolveAiUploadKey } from './uploads'
import { MUSIC_VIDEO_UPLOAD_PREFIX, resolveMusicVideoAudioKey } from './music-video-uploads'
import { tasks } from '@trigger.dev/sdk/v3'
import { validateVideoExtensionUpload } from './video-extension-uploads'
import { VIDEO_EXTENSION_FEATURE_KEY } from './video-extension'
import type { VideoProbe } from '@markless/server/src/lib/video/probe'

type Prediction = {
  id: string
  status: string
  output?: unknown
  error?: string | null
  /** Replicate 回调附带的时间信息，仅用于耗时日志 */
  created_at?: string
  started_at?: string
  completed_at?: string
  metrics?: { predict_time?: number }
}
type CreditBuckets = { subscription: number; bonus: number; purchased: number }
/** prompt 用于文字类任务；imageKeys 为已校验的 R2 对象键。 */
type ReserveInput = {
  prompt?: string
  imageKeys?: string[]
  audioKey?: string
  videoKey?: string
  videoMetadata?: VideoProbe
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
type DbExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** 视频延长任务每个用户同时进行的上限；可用 AI_MAX_ACTIVE_VIDEO_JOBS 覆盖。 */
const DEFAULT_MAX_ACTIVE_VIDEO_JOBS = 3
/** 超过这个时间仍未结束的任务视为异常，不再占用并发名额（由对账 / 人工处理）。 */
const ACTIVE_JOB_WINDOW_MS = 2 * 3600 * 1000

export function maxActiveVideoJobs() {
  const configured = Number(process.env.AI_MAX_ACTIVE_VIDEO_JOBS)
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_MAX_ACTIVE_VIDEO_JOBS
}

async function countActiveJobs(executor: DbExecutor | typeof db, userId: string, featureKey: string) {
  const [row] = await executor.select({ total: sql<number>`count(*)::int` }).from(aiJobs).where(and(
    eq(aiJobs.userId, userId),
    eq(aiJobs.featureKey, featureKey),
    notInArray(aiJobs.status, [...terminal, 'unknown']),
    gt(aiJobs.createdAt, new Date(Date.now() - ACTIVE_JOB_WINDOW_MS)),
  ))
  return row?.total ?? 0
}

function normalizeCreditBuckets(buckets: CreditBuckets, balance: number): CreditBuckets {
  const normalized = { ...buckets }
  const currentTotal = normalized.subscription + normalized.bonus + normalized.purchased
  if (currentTotal < balance) {
    normalized.purchased += balance - currentTotal
    return normalized
  }
  let excess = currentTotal - balance
  const purchasedReduction = Math.min(normalized.purchased, excess)
  normalized.purchased -= purchasedReduction
  excess -= purchasedReduction
  const bonusReduction = Math.min(normalized.bonus, excess)
  normalized.bonus -= bonusReduction
  excess -= bonusReduction
  normalized.subscription -= excess
  return normalized
}

function spendCreditBuckets(buckets: CreditBuckets, amount: number) {
  const remaining = { ...buckets }
  let unallocated = amount
  const subscription = Math.min(remaining.subscription, unallocated)
  remaining.subscription -= subscription
  unallocated -= subscription
  const bonus = Math.min(remaining.bonus, unallocated)
  remaining.bonus -= bonus
  unallocated -= bonus
  const purchased = Math.min(remaining.purchased, unallocated)
  remaining.purchased -= purchased
  unallocated -= purchased
  if (unallocated > 0) throw new Error('app.ai.jobs.error.credits')
  return { remaining, breakdown: { subscription, bonus, purchased } }
}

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
  return db.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt)))
    .orderBy(desc(aiJobs.createdAt)).limit(50)
}

export type AiJobsPageOptions = {
  mediaType?: 'all' | 'videos' | 'images'
  favoriteOnly?: boolean
}

export async function getAiJobsPage(
  userId: string,
  limit: number,
  cursor?: { createdAt: Date; id: string },
  options: AiJobsPageOptions = {},
) {
  const mediaFeatures = listAiFeatures().filter((feature) => feature.kind === 'image_single'
    || feature.kind === 'image_pair' || feature.kind === 'video_single' || feature.kind === 'audio_single')
  const imageFeatureKeys = mediaFeatures.filter((feature) => feature.kind === 'image_single' || feature.kind === 'image_pair')
    .map((feature) => feature.key)
  const videoFeatureKeys = [...new Set([
    ...mediaFeatures.filter((feature) => feature.kind === 'video_single' || feature.kind === 'audio_single')
      .map((feature) => feature.key),
    'raindance', 'image-to-video', 'music-video', VIDEO_EXTENSION_FEATURE_KEY,
  ])]
  const mediaCondition = options.mediaType === 'images'
    ? or(inArray(aiJobs.featureKey, imageFeatureKeys), sql`${aiJobs.output}->>'contentType' like 'image/%'`)
    : options.mediaType === 'videos'
      ? or(inArray(aiJobs.featureKey, videoFeatureKeys), sql`${aiJobs.output}->>'contentType' like 'video/%'`)
      : or(inArray(aiJobs.featureKey, [...imageFeatureKeys, ...videoFeatureKeys]),
          sql`${aiJobs.output}->>'contentType' like 'image/%'`, sql`${aiJobs.output}->>'contentType' like 'video/%'`)
  const conditions = [eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt), mediaCondition]
  if (options.favoriteOnly) conditions.push(eq(aiJobFavorites.userId, userId))
  if (cursor) conditions.push(or(
    lt(aiJobs.createdAt, cursor.createdAt),
    and(eq(aiJobs.createdAt, cursor.createdAt), lt(aiJobs.id, cursor.id)),
  ))
  const rows = await db.select({ job: aiJobs, favoriteId: aiJobFavorites.id }).from(aiJobs)
    .leftJoin(aiJobFavorites, and(eq(aiJobFavorites.jobId, aiJobs.id), eq(aiJobFavorites.userId, userId)))
    .where(and(...conditions)).orderBy(desc(aiJobs.createdAt), desc(aiJobs.id)).limit(limit + 1)
  return rows.map(({ job, favoriteId }) => ({ ...job, isFavorited: !!favoriteId }))
}

export async function getAiJob(userId: string, id: string) {
  const [job] = await db.select().from(aiJobs).where(and(
    eq(aiJobs.id, id), eq(aiJobs.userId, userId), isNull(aiJobs.deletedAt),
  ))
  return job || null
}

export async function getAiJobByRequestKey(userId: string, requestKey: string) {
  const [job] = await db.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
  return job || null
}

export async function preflightVideoExtensionCredits(
  userId: string,
  variantSlug: string,
  options: Record<string, string | number | boolean>,
) {
  const feature = getAiFeature(VIDEO_EXTENSION_FEATURE_KEY)
  if (!feature || feature.kind !== 'video_single' || !feature.variants?.[variantSlug]
    || !validateAiFeatureOptions(feature, variantSlug, options)) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  const run = resolveAiFeatureRun(feature, variantSlug)
  if (run.extension?.outputMode !== 'continuation' && !run.showInExtension) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  const extension = run.extension
  const seconds = options.extensionSeconds
  const resolution = options.resolution
  const aspectRatio = options.aspectRatio
  const durationOption = extension?.options.find(option => option.seconds === seconds)
  if (typeof seconds !== 'number' || typeof resolution !== 'string' || typeof aspectRatio !== 'string'
    || !durationOption || !durationOption.resolutions.includes(resolution)
    || !durationOption.aspectRatios.includes(aspectRatio)) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  if (run.billingDuration !== 'extension'
    && (typeof options.sourceDurationSeconds !== 'number'
      || !Number.isFinite(options.sourceDurationSeconds)
      || options.sourceDurationSeconds < extension.sourceMinDurationSeconds
      || options.sourceDurationSeconds > extension.sourceMaxDurationSeconds)) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  for (const [name, value] of Object.entries(options)) {
    if (name === 'extensionSeconds' || name === 'resolution' || name === 'aspectRatio') continue
    if (name === 'sourceDurationSeconds' && run.billingDuration !== 'extension') {
      if (typeof value !== 'number' || !Number.isFinite(value)
        || value < extension.sourceMinDurationSeconds || value > extension.sourceMaxDurationSeconds) {
        throw new Error('app.ai.jobs.error.invalid')
      }
      continue
    }
    const allowedValues = feature.variants[variantSlug].optionValues?.[name] ?? feature.optionValues?.[name]
    if (!feature.optionFields?.[name] || !allowedValues?.includes(value)) {
      throw new Error('app.ai.jobs.error.invalid')
    }
  }

  const requiredCredits = calculateAiFeatureCredits(feature, variantSlug, options)
  const [balance, activeJobs] = await Promise.all([
    getUserCreditBalance(userId),
    countActiveJobs(db, userId, VIDEO_EXTENSION_FEATURE_KEY),
  ])
  return {
    requiredCredits,
    availableCredits: balance.totalBalance,
    sufficient: balance.totalBalance >= requiredCredits,
    activeLimitReached: activeJobs >= maxActiveVideoJobs(),
  }
}

async function assertActiveJobCapacity(executor: DbExecutor, userId: string, featureKey: string, kind: string) {
  if (kind !== 'video_single') return
  if (await countActiveJobs(executor, userId, featureKey) >= maxActiveVideoJobs()) {
    throw new Error('app.ai.jobs.error.too_many_active')
  }
}

export async function reserveAiJob(userId: string, requestKey: string, featureKey: string, input: ReserveInput) {
  const feature = getAiFeature(featureKey)
  if (!feature || !/^[a-z0-9_-]{1,40}$/.test(featureKey)) throw new Error('app.ai.jobs.error.unavailable')
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(requestKey)) throw new Error('app.ai.jobs.error.invalid')
  const run = resolveAiFeatureRun(feature, input.variantSlug)
  if (featureKey === VIDEO_EXTENSION_FEATURE_KEY
    && run.extension?.outputMode !== 'continuation' && !run.showInExtension) {
    throw new Error('app.ai.jobs.error.invalid')
  }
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
      ...(input.videoMetadata ? { sourceMetadata: input.videoMetadata } : {}),
      variantSlug: input.variantSlug,
      options: storedOptions,
    }
  } else {
    if (!input.prompt?.trim() || input.prompt.length > 2000) throw new Error('app.ai.jobs.error.invalid')
    storedInput = { prompt: input.prompt.trim(), variantSlug: input.variantSlug, options: input.options ?? {} }
  }
  const pricingOptions = { ...(input.options ?? {}) }
  if (run.billingDuration !== 'extension') {
    if (!input.videoMetadata) throw new Error('app.ai.jobs.error.invalid')
    pricingOptions.sourceDurationSeconds = input.videoMetadata.durationSeconds
  }
  if (!validateAiFeatureOptions(feature, input.variantSlug, pricingOptions)) {
    throw new Error('app.ai.jobs.error.invalid')
  }
  const chargeCredits = calculateAiFeatureCredits(feature, input.variantSlug, pricingOptions)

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
    const moderationPrompt = (input.prompt?.trim()) || `[${featureKey}] generation request`
    const moderation = await screenPrompt(moderationPrompt, userId)
    if (moderation.decision === 'deny') {
      throw new Error('app.ai.jobs.error.moderation_denied')
    }
    if (moderation.decision === 'flag') {
      throw new Error('app.ai.jobs.error.moderation_flagged')
    }
    if (!userRecord?.creemCreditAccountId) throw new Error('app.ai.jobs.error.unavailable')
    const wallet = await getCreditAccount(userRecord.creemCreditAccountId)
    if (wallet.name !== 'generation' || wallet.status !== 'active') {
      throw new Error('app.ai.jobs.error.unavailable')
    }

    const reservation = await db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
      const [existing] = await tx.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
      if (existing) return { job: existing, created: false }
      await assertActiveJobCapacity(tx, userId, featureKey, feature.kind)
      await CreditService.getOrCreateUserCredits(userId, tx)
      const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for('update')
      if (!account || account.totalBalance < chargeCredits) throw new Error('app.ai.jobs.error.credits')

      const normalizedBuckets = normalizeCreditBuckets({
        subscription: account.subscriptionCredits,
        bonus: account.bonusCredits,
        purchased: account.purchasedCredits,
      }, account.totalBalance)
      const { remaining, breakdown } = spendCreditBuckets(normalizedBuckets, chargeCredits)
      const id = nanoid()
      const balanceAfter = account.totalBalance - chargeCredits
      const remainingBuckets = normalizeCreditBuckets(remaining, balanceAfter)
      const [job] = await tx.insert(aiJobs).values({
        id, userId, requestKey, featureKey,
        modelVersion: run.version, credits: chargeCredits, input: storedInput,
        creditBreakdown: breakdown,
        status: feature.kind === 'video_single' ? 'validating' : 'reserved',
        creemModerationId: moderation.id,
        waffoModerationId,
      }).returning()
      await tx.update(userCredits).set({
        subscriptionCredits: remainingBuckets.subscription,
        bonusCredits: remainingBuckets.bonus,
        purchasedCredits: remainingBuckets.purchased,
        paymentProvider: 'creem',
        totalBalance: balanceAfter,
        totalSpent: account.totalSpent + chargeCredits,
        updatedAt: new Date(),
      }).where(eq(userCredits.userId, userId))
      await tx.insert(creditTransactions).values({
        id: nanoid(), userId, type: 'usage', amount: -chargeCredits,
        source: 'usage', balanceAfter,
        idempotencyKey: `ai:reserve:${id}`,
        metadata: { provider: 'creem', jobId: id, featureKey, breakdown },
      })
      return { job, created: true }
    })

    if (!reservation.created && (reservation.job.creemDebitId || terminal.includes(reservation.job.status))) {
      return reservation
    }

    const pendingJob = reservation.job
    const operationId = createHash('sha256').update(`${userId}:${requestKey}`).digest('hex')
    let creemDebitTxn: { id: string }
    try {
      creemDebitTxn = await creemDebitAccount(userRecord.creemCreditAccountId, {
        amount: String(chargeCredits),
        reference: `ai:${operationId}`,
        idempotencyKey: `ai:reserve:${operationId}`,
        moderationId: pendingJob.creemModerationId ?? moderation.id,
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      if (message.includes('insufficient_balance')) {
        await releaseAiJob(pendingJob.id, 'creem_insufficient_balance')
        throw new Error('app.ai.jobs.error.credits')
      }
      const [uncertainJob] = await db.update(aiJobs).set({
        status: 'unknown',
        errorCode: 'creem_debit_outcome_unknown',
        updatedAt: new Date(),
      }).where(eq(aiJobs.id, pendingJob.id)).returning()
      if (uncertainJob) await publishAiJobUpdate(uncertainJob)
      throw new Error('app.ai.jobs.error.creem_debit_failed')
    }

    const creemMirrorKey = `creem:${creemDebitTxn.id}`
    const [job] = await db.transaction(async tx => {
      const [current] = await tx.select().from(aiJobs).where(eq(aiJobs.id, pendingJob.id)).for('update')
      if (!current) throw new Error('AI job disappeared after Creem debit')
      if (current.creemDebitId) return [current]
      const [localTransaction] = await tx.select().from(creditTransactions)
        .where(eq(creditTransactions.idempotencyKey, `ai:reserve:${pendingJob.id}`)).limit(1)
      if (localTransaction) {
        await tx.update(creditTransactions).set({
          idempotencyKey: creemMirrorKey,
          metadata: { provider: 'creem', jobId: pendingJob.id, featureKey,
            breakdown: pendingJob.creditBreakdown, creemDebitId: creemDebitTxn.id },
        }).where(eq(creditTransactions.id, localTransaction.id))
      }
      return tx.update(aiJobs).set({ creemDebitId: creemDebitTxn.id, updatedAt: new Date() })
        .where(eq(aiJobs.id, pendingJob.id)).returning()
    })
    return { job, created: reservation.created }
  }

  // ── 本地积分扣除（非 Creem 用户 / 其他支付平台） ──
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [existing] = await tx.select().from(aiJobs).where(and(eq(aiJobs.userId, userId), eq(aiJobs.requestKey, requestKey)))
    if (existing) return { job: existing, created: false }
    await assertActiveJobCapacity(tx, userId, featureKey, feature.kind)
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
    if (chargeCredits > 0) {
      await tx.update(userCredits).set({ subscriptionCredits: account.subscriptionCredits - subscription,
        bonusCredits: account.bonusCredits - bonus, purchasedCredits: account.purchasedCredits - purchased,
        totalBalance: account.totalBalance - chargeCredits, totalSpent: account.totalSpent + chargeCredits,
        updatedAt: new Date() }).where(eq(userCredits.userId, userId))
      await tx.insert(creditTransactions).values({ id: nanoid(), userId, type: 'usage', amount: -chargeCredits,
        source: 'usage', balanceAfter: account.totalBalance - chargeCredits,
        idempotencyKey: `ai:reserve:${id}`, metadata: { jobId: id, featureKey, breakdown: job.creditBreakdown } })
    }
    return { job, created: true }
  })
}

async function retryPendingCreemDebits(limit = 20) {
  const staleBefore = new Date(Date.now() - 60_000)
  const pending = await db.select().from(aiJobs).where(and(
    isNull(aiJobs.creemDebitId),
    isNotNull(aiJobs.creemModerationId),
    isNull(aiJobs.predictionId),
    gt(aiJobs.credits, 0),
    inArray(aiJobs.status, ['reserved', 'validating', 'submitting', 'unknown']),
    lt(aiJobs.createdAt, staleBefore),
  )).orderBy(aiJobs.createdAt).limit(limit)

  let synchronized = 0
  let failed = 0
  for (const job of pending) {
    try {
      const [user] = await db.select({ creditAccountId: users.creemCreditAccountId })
        .from(users).where(eq(users.id, job.userId)).limit(1)
      if (!user?.creditAccountId || !job.creemModerationId) {
        throw new Error('Creem debit reservation is missing its wallet or moderation ID')
      }
      const operationId = createHash('sha256').update(`${job.userId}:${job.requestKey}`).digest('hex')
      const debit = await creemDebitAccount(user.creditAccountId, {
        amount: String(job.credits),
        reference: `ai:${operationId}`,
        idempotencyKey: `ai:reserve:${operationId}`,
        moderationId: job.creemModerationId,
      })
      const recoveredJob = await db.transaction(async tx => {
        const [current] = await tx.select().from(aiJobs).where(eq(aiJobs.id, job.id)).for('update')
        if (!current || current.creemDebitId) return null
        const [localTransaction] = await tx.select().from(creditTransactions)
          .where(eq(creditTransactions.idempotencyKey, `ai:reserve:${job.id}`)).limit(1)
        if (localTransaction) {
          await tx.update(creditTransactions).set({
            idempotencyKey: `creem:${debit.id}`,
            metadata: { provider: 'creem', jobId: job.id, featureKey: job.featureKey,
              breakdown: job.creditBreakdown, creemDebitId: debit.id },
          }).where(eq(creditTransactions.id, localTransaction.id))
        }
        const [updated] = await tx.update(aiJobs).set({
          creemDebitId: debit.id,
          status: 'unknown',
          errorCode: 'creem_debit_recovered_submission_interrupted',
          updatedAt: new Date(),
        }).where(eq(aiJobs.id, job.id)).returning()
        return updated ?? null
      })
      if (recoveredJob) await publishAiJobUpdate(recoveredJob)
      synchronized += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (message.includes('insufficient_balance')) {
        await releaseAiJob(job.id, 'creem_insufficient_balance')
      } else {
        failed += 1
      }
      console.error('[AI jobs] Pending Creem debit requires attention', { jobId: job.id, error: message })
    }
  }
  return { pending: pending.length, synchronized, failed }
}

const REFUND_MAX_ATTEMPTS = 8
const REFUND_CLAIM_LEASE_MS = 2 * 60_000

type RefundReview = { adminId: string; evidence: string }

/** 退款重试的退避间隔：1、2、4……分钟，最长 60 分钟。 */
function refundBackoffMs(attempts: number) {
  return Math.min(2 ** Math.max(attempts - 1, 0), 60) * 60_000
}

/**
 * 把任务标记为失败并退还积分。
 * - 非 Creem 用户：本地退款与状态更新在同一个事务里完成。
 * - Creem 用户：事务内只写失败状态与 refund_status=pending（不碰外部系统），随后在事务外
 *   调用 Creem reverse；失败时保持 pending，由对账任务按退避策略继续补偿。
 */
export async function releaseAiJob(id: string, reason: string,
  review?: RefundReview, detail?: string) {
  const released = await db.transaction(async tx => {
    const [candidate] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id))
    if (!candidate) return null
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${candidate.userId}))`)
    const [job] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id)).for('update')
    if (!job) return null
    if (terminal.includes(job.status)) {
      if (review) throw new Error('Job is already settled')
      return { job, settleCreem: false }
    }
    if (review && (job.predictionId || !['reserved', 'submitting', 'unknown'].includes(job.status)
      || job.createdAt > new Date(Date.now() - 10 * 60000))) {
      throw new Error('Job is not eligible for manual release')
    }

    // ── Creem 双轨：先落失败状态，退款在事务外执行 ──
    if (job.creemDebitId) {
      const [updated] = await tx.update(aiJobs).set({
        status: 'failed', errorCode: reason, errorDetail: detail ?? null,
        refundStatus: 'pending', refundReview: review ?? null,
        completedAt: new Date(), updatedAt: new Date(),
      }).where(eq(aiJobs.id, id)).returning()
      return { job: updated, settleCreem: true }
    }

    // ── 本地积分退还（非 Creem 用户） ──
    await CreditService.getOrCreateUserCredits(job.userId, tx)
    const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, job.userId)).for('update')
    const restoredSubscription = await restorableSubscriptionCredits(tx, job)
    const restored = restoredSubscription + job.creditBreakdown.bonus + job.creditBreakdown.purchased
    const [updated] = await tx.update(aiJobs).set({ status: 'failed', errorCode: reason,
      errorDetail: detail ?? null, refundStatus: 'done',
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
    return { job: updated, settleCreem: false }
  })
  if (!released) return null
  if (released.job.status === 'failed' && released.job.errorCode === reason) {
    logAiJobStage('failed', released.job, { reason, settleCreem: released.settleCreem })
  }
  if (!released.settleCreem) {
    await publishAiJobUpdate(released.job)
    return released.job
  }
  const settled = (await settleCreemRefund(id)) ?? released.job
  await publishAiJobUpdate(settled)
  return settled
}

/** 订阅积分只在仍处于同一个发放周期内才退回，避免把已过期的积分重新发出去。 */
async function restorableSubscriptionCredits(
  tx: DbExecutor,
  job: typeof aiJobs.$inferSelect,
) {
  const activeSubscriptions = await tx.select().from(userSubscriptions).where(and(eq(userSubscriptions.userId, job.userId),
    eq(userSubscriptions.status, 'active'), gt(userSubscriptions.currentPeriodEnd, new Date())))
  const latestGrant = activeSubscriptions.reduce<Date | null>((latest, subscription) =>
    subscription.lastCreditGrantAt && (!latest || subscription.lastCreditGrantAt > latest)
      ? subscription.lastCreditGrantAt : latest, null)
  const sameGrantPeriod = latestGrant !== null && latestGrant <= job.createdAt &&
    activeSubscriptions.some(subscription => subscription.currentPeriodStart <= job.createdAt)
  return sameGrantPeriod ? job.creditBreakdown.subscription : 0
}

function isCreemAlreadyReversed(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /\b4\d\d\b/.test(message) && /already[^.]*revers|revers[^.]*already/i.test(message)
}

/**
 * Creem 退款的可重入执行：
 * 1. 认领（乐观租约 + 计数），避免并发重复处理；
 * 2. 调用 Creem reverse，成功后立刻写 creem_reversed_at，之后无论本地镜像是否失败都不会再次 reverse；
 * 3. 短事务写本地积分镜像并把 refund_status 置为 done。
 * 任何失败都只记录并保持 pending，达到次数上限后标记 failed 等待人工处理；本函数不抛出异常。
 */
export async function settleCreemRefund(id: string) {
  const now = new Date()
  const [claimed] = await db.update(aiJobs).set({
    refundAttempts: sql`${aiJobs.refundAttempts} + 1`, refundClaimedAt: now,
  }).where(and(eq(aiJobs.id, id), eq(aiJobs.status, 'failed'), eq(aiJobs.refundStatus, 'pending'),
    or(isNull(aiJobs.refundClaimedAt), lt(aiJobs.refundClaimedAt, new Date(now.getTime() - REFUND_CLAIM_LEASE_MS)))))
    .returning()
  if (!claimed) return (await db.select().from(aiJobs).where(eq(aiJobs.id, id)))[0] ?? null

  try {
    await performCreemRefund(claimed)
  } catch (error) {
    const message = redactSensitiveText(error instanceof Error ? error.message : String(error), 300)
    const exhausted = claimed.refundAttempts >= REFUND_MAX_ATTEMPTS
    await db.update(aiJobs).set({
      refundError: message, refundStatus: exhausted ? 'failed' : 'pending', updatedAt: new Date(),
    }).where(and(eq(aiJobs.id, id), eq(aiJobs.refundStatus, 'pending')))
    console.error(exhausted ? '[AI jobs] Creem refund exhausted retries, manual action required'
      : '[AI jobs] Creem refund attempt failed, will retry', {
      jobId: id, attempt: claimed.refundAttempts, creemReversed: !!claimed.creemReversedAt, error: message,
    })
  }
  return (await db.select().from(aiJobs).where(eq(aiJobs.id, id)))[0] ?? null
}

async function performCreemRefund(job: typeof aiJobs.$inferSelect) {
  if (!job.creemDebitId) throw new Error('Job has no Creem debit to reverse')
  const [userRecord] = await db.select({ creemCreditAccountId: users.creemCreditAccountId })
    .from(users).where(eq(users.id, job.userId))
  const accountId = userRecord?.creemCreditAccountId
  if (!accountId) throw new Error('Creem credit account is unavailable for refund')

  if (!job.creemReversedAt) {
    try {
      await creemReverseTransaction(accountId, job.creemDebitId)
    } catch (error) {
      if (!isCreemAlreadyReversed(error)) throw error
    }
    await db.update(aiJobs).set({ creemReversedAt: new Date() }).where(eq(aiJobs.id, job.id))
  }

  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${job.userId}))`)
    const [current] = await tx.select().from(aiJobs).where(eq(aiJobs.id, job.id)).for('update')
    if (!current || current.refundStatus !== 'pending') return
    const idempotencyKey = `ai:release:${job.id}`
    const [existingMirror] = await tx.select({ id: creditTransactions.id }).from(creditTransactions)
      .where(eq(creditTransactions.idempotencyKey, idempotencyKey)).limit(1)
    if (!existingMirror) {
      await CreditService.getOrCreateUserCredits(job.userId, tx)
      const [account] = await tx.select().from(userCredits).where(eq(userCredits.userId, job.userId)).for('update')
      if (!account) throw new Error('Local credit account is unavailable after Creem reversal')
      const restoredSubscription = await restorableSubscriptionCredits(tx, current)
      const restored = restoredSubscription + current.creditBreakdown.bonus + current.creditBreakdown.purchased
      const review = current.refundReview ?? undefined
      if (restored > 0) {
        const buckets = normalizeCreditBuckets({
          subscription: account.subscriptionCredits + restoredSubscription,
          bonus: account.bonusCredits + current.creditBreakdown.bonus,
          purchased: account.purchasedCredits + current.creditBreakdown.purchased,
        }, account.totalBalance + restored)
        await tx.update(userCredits).set({
          subscriptionCredits: buckets.subscription,
          bonusCredits: buckets.bonus,
          purchasedCredits: buckets.purchased,
          paymentProvider: 'creem',
          totalBalance: account.totalBalance + restored,
          totalSpent: Math.max(0, account.totalSpent - restored),
          updatedAt: new Date(),
        }).where(eq(userCredits.userId, job.userId))
        await tx.insert(creditTransactions).values({ id: nanoid(), userId: job.userId, type: 'adjustment',
          amount: restored, source: 'usage', balanceAfter: account.totalBalance + restored, idempotencyKey,
          metadata: { provider: 'creem', jobId: job.id, reason: current.errorCode, review, creemReversed: true,
            expiredSubscriptionCredits: current.creditBreakdown.subscription - restoredSubscription } })
      } else if (review) {
        await tx.insert(creditTransactions).values({ id: nanoid(), userId: job.userId, type: 'adjustment',
          amount: 0, source: 'usage', balanceAfter: account.totalBalance, idempotencyKey,
          metadata: { provider: 'creem', jobId: job.id, reason: current.errorCode, review, creemReversed: true,
            expiredSubscriptionCredits: current.creditBreakdown.subscription } })
      }
    }
    await tx.update(aiJobs).set({ refundStatus: 'done', refundError: null, updatedAt: new Date() })
      .where(eq(aiJobs.id, job.id))
  })
}

/** 对账任务调用：按退避策略重试待退款任务。 */
export async function settlePendingCreemRefunds(limit = 20) {
  const now = Date.now()
  const pending = await db.select({ id: aiJobs.id, attempts: aiJobs.refundAttempts, claimedAt: aiJobs.refundClaimedAt })
    .from(aiJobs).where(and(eq(aiJobs.status, 'failed'), eq(aiJobs.refundStatus, 'pending')))
    .orderBy(aiJobs.updatedAt).limit(100)
  const due = pending.filter(job => !job.claimedAt || job.claimedAt.getTime() + refundBackoffMs(job.attempts) <= now)
    .slice(0, limit)
  let settled = 0, retrying = 0, exhausted = 0
  for (const job of due) {
    const result = await settleCreemRefund(job.id)
    if (result?.refundStatus === 'done') settled++
    else if (result?.refundStatus === 'failed') exhausted++
    else retrying++
  }
  return { settled, retrying, exhausted }
}

/** 后台手动重试：重置次数并立即执行一次。仅允许处理 pending 或已耗尽重试的失败任务。 */
export async function retryCreemRefund(id: string) {
  const [reset] = await db.update(aiJobs).set({ refundStatus: 'pending', refundAttempts: 0, refundClaimedAt: null,
    updatedAt: new Date() })
    .where(and(eq(aiJobs.id, id), eq(aiJobs.status, 'failed'), or(
      eq(aiJobs.refundStatus, 'failed'),
      and(eq(aiJobs.refundStatus, 'pending'), or(isNull(aiJobs.refundClaimedAt),
        lt(aiJobs.refundClaimedAt, new Date(Date.now() - REFUND_CLAIM_LEASE_MS)))))))
    .returning({ id: aiJobs.id })
  if (!reset) return null
  return settleCreemRefund(id)
}

export async function getAiJobsWithRefundIssues(limit = 100) {
  return db.select({ id: aiJobs.id, userId: aiJobs.userId, status: aiJobs.status,
    refundStatus: aiJobs.refundStatus, refundAttempts: aiJobs.refundAttempts, refundError: aiJobs.refundError,
    errorCode: aiJobs.errorCode, errorDetail: aiJobs.errorDetail, credits: aiJobs.credits,
    createdAt: aiJobs.createdAt, updatedAt: aiJobs.updatedAt })
    .from(aiJobs).where(inArray(aiJobs.refundStatus, ['pending', 'failed']))
    .orderBy(aiJobs.updatedAt).limit(limit)
}

/** 去掉仅后台可见的诊断字段，再返回给终端用户。 */
export function toPublicAiJob<T extends Partial<typeof aiJobs.$inferSelect>>(job: T) {
  const { errorDetail: _errorDetail, refundError: _refundError, refundReview: _refundReview,
    refundClaimedAt: _refundClaimedAt, creemReversedAt: _creemReversedAt, refundAttempts: _refundAttempts,
    ...rest } = job
  const feature = typeof rest.featureKey === 'string' ? getAiFeature(rest.featureKey) : null
  const output = rest.output as { contentType?: unknown } | null | undefined
  const mediaType = feature?.kind === 'image_single' || feature?.kind === 'image_pair'
    || (typeof output?.contentType === 'string' && output.contentType.startsWith('image/'))
    ? 'image'
    : feature?.kind === 'video_single' || feature?.kind === 'audio_single'
      || (typeof output?.contentType === 'string' && output.contentType.startsWith('video/'))
      ? 'video'
      : null
  const variantSlug = (rest.input as { variantSlug?: unknown } | null)?.variantSlug
  const modelLabel = feature && typeof variantSlug === 'string'
    ? resolveAiFeatureRun(feature, variantSlug).modelName ?? null
    : null
  return { ...rest, mediaType, modelLabel, isFavorited: 'isFavorited' in job ? job.isFavorited : undefined }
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
    const ignoredOptions = new Set(run.ignoredOptions ?? [])
    const mappedOptions = Object.fromEntries(Object.entries(stored.options ?? {}).flatMap(([option, value]) => {
      if (ignoredOptions.has(option)) return []
      const field = feature.optionFields?.[option]
      return field ? [[field, value]] : []
    }))
    const resolvedVideoField = run.videoField ?? feature.videoField
    const resolvedVideoFormat = run.videoInputFormat ?? feature.videoInputFormat
    return {
      ...run.params,
      ...mappedOptions,
      [feature.promptField]: stored.prompt || run.promptFallback || '',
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
  let videoMetadata: VideoProbe | undefined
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
    const { upload, sourceMetadata } = await validateVideoExtensionUpload(submitted.video, variantSlug)
    videoKey = upload.key
    videoMetadata = sourceMetadata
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
    videoMetadata,
    variantSlug,
    options,
  })
  if (created) await publishAiJobUpdate(job)
  if (!created) return job
  if (feature?.kind === 'video_single') {
    const dispatchStartedAt = Date.now()
    try {
      await tasks.trigger('video-extension-prepare', { jobId: job.id }, { idempotencyKey: `video-extension-prepare:${job.id}` })
      logAiJobStage('dispatched', job, { featureKey, dispatchMs: Date.now() - dispatchStartedAt })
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
  const [submittingJob] = await db.update(aiJobs).set({ status: 'submitting', updatedAt: new Date() })
    .where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'reserved'))).returning()
  if (submittingJob) await publishAiJobUpdate(submittingJob)
  try {
    prediction = await requestReplicatePrediction<Prediction>({ version: job.modelVersion,
      input: modelInput, webhook, webhook_events_filter: ['completed'] })
    if (!prediction.id) throw new Error('Missing prediction ID')
  } catch (error) {
    const failure = summarizeReplicateError(error)
    logReplicateSubmissionFailure({
      jobId: job.id, featureKey, variantSlug, version: job.modelVersion.slice(0, 8), phase: 'submit',
    }, failure)
    if (failure.definitive) {
      await releaseAiJob(job.id, failure.code, undefined, failure.errorDetail)
      throw new Error('app.ai.jobs.error.unavailable')
    }
    const [unknownJob] = await db.update(aiJobs).set({ status: 'unknown', errorCode: failure.code, errorDetail: failure.errorDetail,
      updatedAt: new Date() }).where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'submitting'))).returning()
    if (unknownJob) await publishAiJobUpdate(unknownJob)
    throw new Error('app.ai.jobs.error.pending')
  }
  const [updatedJob] = await db.update(aiJobs).set({ predictionId: prediction.id,
    status: terminal.includes(prediction.status) ? 'processing_output' : prediction.status,
    updatedAt: new Date() }).where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, 'submitting'))).returning()
  if (updatedJob) await publishAiJobUpdate(updatedJob)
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
  logAiJobStage('webhook_received', candidate, { status: prediction.status, ...replicateTimings(prediction) })
  if (prediction.status !== 'succeeded') return releaseAiJob(id, prediction.status)
  const feature = getAiFeature(candidate.featureKey)
  const persistStartedAt = Date.now()
  const output = await persistAiOutput(candidate.userId, id, prediction.output,
    feature?.kind === 'audio_single' || feature?.kind === 'video_single' ? 'video' : undefined)
  logAiJobStage('output_persisted', candidate, { persistMs: Date.now() - persistStartedAt, kind: output.kind })
  if (output.kind === 'invalid') return releaseAiJob(id, 'unsupported_video_output')
  if (feature?.kind === 'video_single') {
    const [job] = await db.update(aiJobs).set({ predictionId: prediction.id, status: 'assembling',
      output, updatedAt: new Date() }).where(and(eq(aiJobs.id, id), notInArray(aiJobs.status, terminal))).returning()
    if (job) {
      await publishAiJobUpdate(job)
      await tasks.trigger('video-extension-assemble', { jobId: id }, { idempotencyKey: `video-extension-assemble:${id}` })
    } else if (output.kind === 'asset' && output.key) {
      await deleteFromR2(output.key).catch((error) => console.error('[AI jobs] Could not clean discarded output', { jobId: id, error }))
    }
    return job ?? null
  }
  const completed = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${candidate.userId}))`)
    const [job] = await tx.select().from(aiJobs).where(eq(aiJobs.id, id)).for('update')
    if (!job || terminal.includes(job.status)) return job || null
    if (job.predictionId && job.predictionId !== prediction.id) throw new Error('Prediction identity mismatch')
    const [updated] = await tx.update(aiJobs).set({ predictionId: prediction.id, status: 'succeeded',
      output,
      completedAt: new Date(), updatedAt: new Date() }).where(eq(aiJobs.id, id)).returning()
    if (updated) await publishAiJobUpdate(updated)
    return updated
  })
  const persistedOutputKey = (output as { kind?: string; key?: string }).kind === 'asset'
    ? (output as { key?: string }).key
    : undefined
  const completedOutputKey = (completed?.output as { kind?: string; key?: string } | null)?.key
  if (persistedOutputKey && completedOutputKey !== persistedOutputKey) {
    await deleteFromR2(persistedOutputKey).catch((error) => console.error('[AI jobs] Could not clean discarded output', { jobId: id, error }))
  }
  return completed
}

/** Read-only reconciliation never creates a second prediction. */
export async function reconcileAiJobs(limit = 20) {
  // 退款补偿与 Replicate 是否可用无关，始终优先处理
  const refunds = await settlePendingCreemRefunds(limit)
  const creemDebits = await retryPendingCreemDebits(limit)
  if (!getEnv('REPLICATE_API_TOKEN')) return { disabled: true, refunds, creemDebits }
  const candidates = await db.select().from(aiJobs).where(and(isNotNull(aiJobs.predictionId),
    notInArray(aiJobs.status, terminal), lt(aiJobs.updatedAt, new Date(Date.now() - 2 * 60000))))
    .orderBy(aiJobs.updatedAt).limit(limit)
  let processed = 0, failed = 0
  for (const job of candidates) {
    try {
      const prediction = await getReplicatePrediction<Prediction>(job.predictionId!)
      if (prediction.id !== job.predictionId) throw new Error('Prediction identity mismatch')
      if (terminal.includes(prediction.status)) await completeAiJob(job.id, prediction)
      else {
        const [updated] = await db.update(aiJobs).set({ status: prediction.status, updatedAt: new Date() })
          .where(eq(aiJobs.id, job.id)).returning()
        if (updated) await publishAiJobUpdate(updated)
      }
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
    } else if (job.status !== 'unknown') {
      const [updated] = await db.update(aiJobs).set({ status: 'unknown',
        errorCode: 'remote_submission_unverified', updatedAt: new Date() })
        .where(and(eq(aiJobs.id, job.id), eq(aiJobs.status, job.status), isNull(aiJobs.predictionId))).returning()
      if (updated) await publishAiJobUpdate(updated)
    }
  }
  if (unresolved.length) console.error('[AI jobs] Remote submissions need manual verification', { jobIds: unresolved.map(job => job.id) })
  return { processed, failed: failed + creemDebits.failed, unresolved: unresolved.length, refunds, creemDebits }
}

export async function getAiJobsNeedingReview(limit = 100) {
  return db.select({ id: aiJobs.id, userId: aiJobs.userId, status: aiJobs.status,
    predictionId: aiJobs.predictionId, errorCode: aiJobs.errorCode, errorDetail: aiJobs.errorDetail,
    createdAt: aiJobs.createdAt, updatedAt: aiJobs.updatedAt })
    .from(aiJobs).where(and(inArray(aiJobs.status, ['reserved', 'submitting', 'unknown']),
      lt(aiJobs.createdAt, new Date(Date.now() - 10 * 60000))))
    .orderBy(aiJobs.updatedAt).limit(limit)
}
