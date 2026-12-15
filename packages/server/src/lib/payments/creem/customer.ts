import { eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { users } from '@markless/server/src/lib/db/schema/users'
import { newCreemClient } from './index'
import { createCreditAccount, listCreditAccounts } from './credits'

/**
 * Creem 客户管理 — 确保每个用户在 Creem 平台上有对应的客户和钱包
 *
 * 在 checkout 时传入 customer.id 以关联用户身份，
 * 确保 Creem 的 Customer Credits 能正确归属。
 */

/** 在 Creem 平台上查找或创建客户，并确保有积分钱包 */
export async function ensureCreemCustomer(userId: string): Promise<{
  customerId: string
  creditAccountId: string
}> {
  // 1. 查询本地是否已有 Creem ID
  const [user] = await db.select({
    id: users.id,
    email: users.email,
    creemCustomerId: users.creemCustomerId,
    creemCreditAccountId: users.creemCreditAccountId,
  }).from(users).where(eq(users.id, userId))

  if (!user) throw new Error('User not found')

  // 如果已经有完整的 Creem 映射，直接返回
  if (user.creemCustomerId && user.creemCreditAccountId) {
    return {
      customerId: user.creemCustomerId,
      creditAccountId: user.creemCreditAccountId,
    }
  }

  const client = newCreemClient()
  const baseUrl = client.env() === 'production'
    ? 'https://api.creem.io'
    : 'https://test-api.creem.io'

  let customerId = user.creemCustomerId

  // 2. 如果没有 Creem 客户ID，通过搜索或创建获取
  if (!customerId) {
    // 尝试通过 email 查找已有客户
    const searchRes = await fetch(
      `${baseUrl}/v1/customers?email=${encodeURIComponent(user.email)}`,
      {
        headers: { 'x-api-key': client.apiKey() },
      },
    )

    if (searchRes.ok) {
      const searchData = await searchRes.json() as { items?: Array<{ id: string }> }
      if (searchData.items?.length) {
        customerId = searchData.items[0].id
      }
    }

    // 没找到，创建新客户
    if (!customerId) {
      const createRes = await fetch(`${baseUrl}/v1/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': client.apiKey(),
        },
        body: JSON.stringify({ email: user.email }),
      })

      if (!createRes.ok) {
        throw new Error(`Failed to create Creem customer: ${createRes.status}`)
      }

      const customerData = await createRes.json() as { id: string }
      customerId = customerData.id
    }

    // 保存到本地
    await db.update(users).set({
      creemCustomerId: customerId,
      updatedAt: new Date(),
    }).where(eq(users.id, userId))
  }

  // 3. 确保有积分钱包
  let creditAccountId = user.creemCreditAccountId

  if (!creditAccountId) {
    // 尝试查找已有钱包
    const accounts = await listCreditAccounts(customerId)
    const defaultAccount = accounts.items?.find(a => a.name === 'default')

    if (defaultAccount) {
      creditAccountId = defaultAccount.id
    } else {
      // 创建新钱包
      const account = await createCreditAccount(customerId, {
        name: 'default',
        unitLabel: 'credits',
      })
      creditAccountId = account.id
    }

    // 保存到本地
    await db.update(users).set({
      creemCreditAccountId: creditAccountId,
      updatedAt: new Date(),
    }).where(eq(users.id, userId))
  }

  return { customerId, creditAccountId }
}
