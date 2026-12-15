import { getEnv } from '@markless/shared/src/lib/config/env'
import { isActivePaymentProvider, type CheckoutProvider } from './provider-registry'

export { type CheckoutProvider } from './provider-registry'

export function resolveCheckoutProvider(_type: 'one_time' | 'subscription'): CheckoutProvider {
  const provider = (getEnv('PAYMENT_PROVIDER', 'creem') || 'creem').trim().toLowerCase()
  if (!isActivePaymentProvider(provider)) throw new Error('app.payments.checkout.error.unavailable')
  return provider
}
