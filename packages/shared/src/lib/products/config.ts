/**
 * Current offers mirror the selected Zeovid pricing structure.
 * Legacy subscription products remain in the catalog for existing accounts.
 */

import type { ProductType, SubscriptionInterval } from '@markless/shared/src/lib/payments'
import { getEnv } from '@markless/shared/src/lib/config/env'
import enDictionary from '@markless/shared/src/i18n/locales/en.json'

const catalogCopy = enDictionary.app.billing.catalog
const fillCredits = (template: string, credits: number) => template.replace('{credits}', String(credits))
const planPeriod = (interval: SubscriptionInterval) => catalogCopy.period[interval === 'year' ? 'yearly' : 'monthly']
const planName = (credits: number, interval: SubscriptionInterval) =>
    fillCredits(catalogCopy.plan.name, credits).replace('{period}', planPeriod(interval))
const planDescription = (credits: number, interval: SubscriptionInterval) =>
    fillCredits(catalogCopy.plan.description, credits).replace('{period}', planPeriod(interval))
const packName = (credits: number) => fillCredits(catalogCopy.pack.name, credits)
const packDescription = (credits: number) => fillCredits(catalogCopy.pack.description, credits)

/** 基础产品配置 */
export interface BaseProduct {
    id: string
    type: ProductType
    name: string
    description?: string
    price: number
    currency: string
    isActive: boolean
}

/** 订阅产品配置 */
export interface SubscriptionProduct extends BaseProduct {
    type: 'subscription'
    tierName: string          // 套餐层级名称（如 "Starter", "Pro"）
    interval: SubscriptionInterval
    creditsPerPeriod: number  // 每周期发放的积分
    features: string[]        // 功能列表
    discountRate: number      // 折扣率（相对于基准价$0.1/积分）
}

/** 充值产品配置 */
export interface CreditPackage extends BaseProduct {
    type: 'one_time'
    credits: number           // 积分数量
    bonusCredits: number      // 赠送积分
    badge?: string            // 标签（如 "POPULAR", "BEST VALUE"）
    // 差异化定价（按用户等级）
    pricing: {
        free: number                    // Free用户价格
        monthly_subscriber: number      // 月付订阅用户价格
        yearly_subscriber: number       // 年付订阅用户价格
    }
}

/** 所有产品类型 */
export type Product = SubscriptionProduct | CreditPackage

/**
 * 用户定价等级（用于充值包差异化定价）
 * - free: 无订阅用户，充值包价格最高（基准价或小幅折扣）
 * - monthly_subscriber: 月付订阅用户，充值包价格中等（任何档位的 monthly 订阅）
 * - yearly_subscriber: 年付订阅用户，充值包价格优惠（任何档位的 yearly 订阅）
 *
 * 注意：这是基于订阅周期的用户身份标识，不是套餐名称
 */
export type UserPricingTier = 'free' | 'monthly_subscriber' | 'yearly_subscriber'

// 功能列表常量 - 与 i18n-config.ts 保持一致
// 所有订阅计划共享的核心功能
const getFeatures = (creditsPerMonth: number): string[] => [
    fillCredits(catalogCopy.feature.monthlyCredits, creditsPerMonth),
]

/** Subscription prices and allowances are aligned with the current VideoEffectTemplate offer. */
export const subscriptionPlans: SubscriptionProduct[] = [
    // Basic includes 300 credits each month.
    {
        id: 'tier4:yearly',
        type: 'subscription',
        tierName: 'Basic',
        name: planName(300, 'year'),
        description: planDescription(300, 'year'),
        price: 144,
        currency: 'USD',
        interval: 'year',
        creditsPerPeriod: 3600,
        discountRate: 0.60,
        features: getFeatures(300),
        isActive: true,
    },
    {
        id: 'tier4:monthly',
        type: 'subscription',
        tierName: 'Basic',
        name: planName(300, 'month'),
        description: planDescription(300, 'month'),
        price: 15,
        currency: 'USD',
        interval: 'month',
        creditsPerPeriod: 300,
        discountRate: 0.50,
        features: getFeatures(300),
        isActive: true,
    },

    // Pro includes 800 credits each month.
    {
        id: 'tier5:yearly',
        type: 'subscription',
        tierName: 'Pro',
        name: planName(800, 'year'),
        description: planDescription(800, 'year'),
        price: 278.4,
        currency: 'USD',
        interval: 'year',
        creditsPerPeriod: 9600,
        discountRate: 0.71,
        features: getFeatures(800),
        isActive: true,
    },
    {
        id: 'tier5:monthly',
        type: 'subscription',
        tierName: 'Pro',
        name: planName(800, 'month'),
        description: planDescription(800, 'month'),
        price: 29,
        currency: 'USD',
        interval: 'month',
        creditsPerPeriod: 800,
        discountRate: 0.6375,
        features: getFeatures(800),
        isActive: true,
    },

    // Ultra includes 2,000 credits each month.
    {
        id: 'tier6:yearly',
        type: 'subscription',
        tierName: 'Ultra',
        name: planName(2000, 'year'),
        description: planDescription(2000, 'year'),
        price: 566.4,
        currency: 'USD',
        interval: 'year',
        creditsPerPeriod: 24000,
        discountRate: 0.764,
        features: getFeatures(2000),
        isActive: true,
    },
    {
        id: 'tier6:monthly',
        type: 'subscription',
        tierName: 'Ultra',
        name: planName(2000, 'month'),
        description: planDescription(2000, 'month'),
        price: 59,
        currency: 'USD',
        interval: 'month',
        creditsPerPeriod: 2000,
        discountRate: 0.705,
        features: getFeatures(2000),
        isActive: true,
    },
]

/** Credit pack prices follow Zeovid. Activate after this account's tiered Creem SKUs are mapped. */
export const creditPackages: CreditPackage[] = [
    {
        id: 'credit_pack_1000',
        type: 'one_time',
        name: packName(1000),
        description: packDescription(1000),
        price: 100,
        currency: 'USD',
        credits: 1000,
        bonusCredits: 0,
        pricing: {
            free: 100,
            monthly_subscriber: 38,
            yearly_subscriber: 34,
        },
        isActive: false,
    },
    {
        id: 'credit_pack_2000',
        type: 'one_time',
        name: packName(2000),
        description: packDescription(2000),
        price: 180,
        currency: 'USD',
        credits: 2000,
        bonusCredits: 0,
        pricing: {
            free: 180,
            monthly_subscriber: 74,
            yearly_subscriber: 57,
        },
        isActive: false,
    },
    {
        id: 'credit_pack_5000',
        type: 'one_time',
        name: packName(5000),
        description: packDescription(5000),
        price: 400,
        currency: 'USD',
        credits: 5000,
        bonusCredits: 0,
        pricing: { free: 400, monthly_subscriber: 162, yearly_subscriber: 125 },
        isActive: false,
    },
    {
        id: 'credit_pack_10000',
        type: 'one_time',
        name: packName(10000),
        description: packDescription(10000),
        price: 700,
        currency: 'USD',
        credits: 10000,
        bonusCredits: 0,
        pricing: { free: 700, monthly_subscriber: 260, yearly_subscriber: 200 },
        isActive: false,
    },
    {
        id: 'credit_pack_20000',
        type: 'one_time',
        name: packName(20000),
        description: packDescription(20000),
        price: 1300,
        currency: 'USD',
        credits: 20000,
        bonusCredits: 0,
        pricing: { free: 1300, monthly_subscriber: 462, yearly_subscriber: 355 },
        isActive: false,
    },
]

/** 所有产品列表（统一） */
export const allProducts: Product[] = [
    ...subscriptionPlans,
    ...creditPackages,
]

/**
 * 根据产品ID和用户等级获取价格
 */
export function getProductPrice(
    productId: string,
    userPlan: UserPricingTier = 'free'
): number {
    const product = allProducts.find(p => p.id === productId)
    if (!product) return 0

    // 订阅产品价格固定
    if (product.type === 'subscription') {
        return product.price
    }

    // 充值包根据用户等级返回差异化价格
    return product.pricing[userPlan]
}

/**
 * 根据产品ID查找产品
 */
export function getProductById(productId: string): Product | null {
    return allProducts.find(p => p.id === productId) || null
}

/**
 * 获取 Creem 产品映射（从环境变量）
 */
function getCreemProductMapping(): Record<string, string> {
    if (typeof window !== 'undefined') {
        // 客户端：无法访问环境变量，返回空对象
        return {}
    }

    const envProducts = getEnv("CREEM_SUBSCRIPTIONS")
    if (!envProducts) return {}

    try {
        return JSON.parse(envProducts)
    } catch (error) {
        console.error('Failed to parse Creem products:', error)
        return {}
    }
}

/**
 * 获取所有活跃的订阅计划
 * 只返回在 Creem 中已配置的计划（服务器端会过滤）
 */
export function getActiveSubscriptionPlans(): SubscriptionProduct[] {
    const activePlans = subscriptionPlans.filter(p => p.isActive)

    // 服务器端：过滤掉未配置 Creem 产品 ID 的计划
    if (typeof window === 'undefined' && getEnv("CREEM_ENABLED") === 'true') {
        const creemMapping = getCreemProductMapping()
        if (Object.keys(creemMapping).length > 0) {
            return activePlans.filter(plan => creemMapping[plan.id])
        }
    }

    return activePlans
}

/**
 * 获取所有活跃的充值包（根据用户等级）
 */
export function getActiveCreditPackages(
    userPlan: UserPricingTier = 'free'
): Array<CreditPackage & { adjustedPrice: number }> {
    return creditPackages
        .filter(p => p.isActive)
        .map(pkg => ({
            ...pkg,
            adjustedPrice: pkg.pricing[userPlan],
        }))
}

/**
 * 计算充值包的折扣率
 */
export function calculateDiscountRate(
    credits: number,
    price: number
): number {
    const basePrice = credits * 0.1 // $0.1/credit
    return Math.round(((basePrice - price) / basePrice) * 100)
}

/**
 * 获取用户的订阅等级（用于定价）
 * - free: 无订阅用户
 * - monthly_subscriber: 月付订阅用户（任何档位的monthly计划）
 * - yearly_subscriber: 年付订阅用户（任何档位的yearly计划）
 */
export function getUserPricingTier(
    subscriptionPlanId: string | null
): UserPricingTier {
    if (!subscriptionPlanId) return 'free'
    if (subscriptionPlanId.endsWith(':monthly')) return 'monthly_subscriber'
    if (subscriptionPlanId.endsWith(':yearly')) return 'yearly_subscriber'
    return 'free'
}

/**
 * 计算年付节省的金额
 */
export function calculateYearlySavings(
    monthlyPrice: number,
    yearlyPrice: number
): number {
    return monthlyPrice * 12 - yearlyPrice
}

/**
 * 获取订阅计划的月度等价价格
 */
export function getMonthlyEquivalentPrice(plan: SubscriptionProduct): number {
    if (plan.interval === 'month') {
        return plan.price
    }
    // 年付计划，返回月度等价价格
    return plan.price / 12
}
