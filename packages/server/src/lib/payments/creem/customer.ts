import { eq } from 'drizzle-orm'
import { db } from '@markless/server/src/lib/db/client'
import { users } from '@markless/server/src/lib/db/schema/users'
import { newCreemClient } from './index'
import { createCreditAccount, getCreditAccount, getCreditAccountBalance, getCreditAccountsFromPage, listCreditAccounts } from './credits'

export async function ensureCreemCustomer(userId: string): Promise<{
  customerId: string
  creditAccountId: string
}> {
  const [user] = await db.select({
    id: users.id,
    email: users.email,
    creemCustomerId: users.creemCustomerId,
    creemCreditAccountId: users.creemCreditAccountId,
  }).from(users).where(eq(users.id, userId))
  if (!user) throw new Error('User not found')

  const client = newCreemClient()
  const baseUrl = client.env() === 'production'
    ? 'https://api.creem.io'
    : 'https://test-api.creem.io'
  let customerId = user.creemCustomerId

  if (!customerId) {
    const searchResponse = await fetch(
      `${baseUrl}/v1/customers?email=${encodeURIComponent(user.email)}`,
      { headers: { 'x-api-key': client.apiKey() } },
    )
    if (searchResponse.ok) {
      const searchResult = await searchResponse.json() as { items?: Array<{ id: string }> }
      customerId = searchResult.items?.[0]?.id ?? null
    }

    if (!customerId) {
      const createResponse = await fetch(`${baseUrl}/v1/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': client.apiKey(),
        },
        body: JSON.stringify({ email: user.email, external_id: userId }),
      })
      if (!createResponse.ok) {
        throw new Error(`Failed to create Creem customer: ${createResponse.status}`)
      }
      const customer = await createResponse.json() as { id: string }
      customerId = customer.id
    }
  }

  const accounts = await listCreditAccounts(customerId)
  const customerAccounts = getCreditAccountsFromPage(accounts)
  const generationAccount = customerAccounts.find(account => account.name === 'generation')
  let creditAccountId = generationAccount?.id

  if (generationAccount && user.creemCreditAccountId && user.creemCreditAccountId !== generationAccount.id) {
    const legacyAccount = await getCreditAccount(user.creemCreditAccountId).catch(() => null)
    if (legacyAccount && await getCreditAccountBalance(legacyAccount.id) > 0) {
      throw new Error('A non-empty legacy Creem credits account requires migration before enabling the generation wallet')
    }
  }

  if (!creditAccountId) {
    const legacyAccount = user.creemCreditAccountId
      ? await getCreditAccount(user.creemCreditAccountId).catch(() => null)
      : customerAccounts.find(account => account.name === 'default') ?? null
    if (legacyAccount && await getCreditAccountBalance(legacyAccount.id) > 0) {
      throw new Error('A non-empty legacy Creem credits account requires migration before enabling the generation wallet')
    }
    const account = await createCreditAccount(customerId, {
      name: 'generation',
      unitLabel: 'credits',
    })
    creditAccountId = account.id
  }

  if (user.creemCustomerId !== customerId || user.creemCreditAccountId !== creditAccountId) {
    await db.update(users).set({
      creemCustomerId: customerId,
      creemCreditAccountId: creditAccountId,
      updatedAt: new Date(),
    }).where(eq(users.id, userId))
  }

  return { customerId, creditAccountId }
}
