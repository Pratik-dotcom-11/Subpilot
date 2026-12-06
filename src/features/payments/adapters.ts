import type { BillingCycle, PaymentIntegrationStatus, Subscription } from '@/types'
import { sanitizeExternalHttpUrl } from '../../utils/validation.ts'

export interface PaymentCapabilityDescriptor {
  mode: PaymentIntegrationStatus
  label: string
  description: string
  supportsInAppCheckout: boolean
  officialPortalUrl: string | null
}

export interface PaymentAdapter {
  readonly mode: PaymentIntegrationStatus
  describe(subscription: Subscription): PaymentCapabilityDescriptor
}

export const RazorpaySandboxAdapter: PaymentAdapter = {
  mode: 'direct_razorpay',
  describe(subscription) {
    return {
      mode: 'direct_razorpay',
      label: 'Razorpay / UPI Sandbox',
      description:
        'Supports server-verified Razorpay Sandbox checkout (UPI, Card, NetBanking) with HMAC signature verification.',
      supportsInAppCheckout: true,
      officialPortalUrl: sanitizeExternalHttpUrl(subscription.websiteUrl),
    }
  },
}

export const ExternalMerchantAdapter: PaymentAdapter = {
  mode: 'external_only',
  describe(subscription) {
    const portal = sanitizeExternalHttpUrl(subscription.websiteUrl)
    return {
      mode: 'external_only',
      label: 'External payment',
      description: portal
        ? 'Managed directly on the provider billing portal. Open official billing site to pay, then record confirmation if desired.'
        : 'Managed externally by the merchant. Add the official billing URL or record a manual payment receipt.',
      supportsInAppCheckout: false,
      officialPortalUrl: portal,
    }
  },
}

export function getPaymentAdapter(
  status: PaymentIntegrationStatus | undefined,
): PaymentAdapter {
  return status === 'direct_razorpay' ? RazorpaySandboxAdapter : ExternalMerchantAdapter
}

export function deriveNextBillingDateAfterPayment(
  currentDateIso: string,
  billingCycle: BillingCycle,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(currentDateIso)
  const base = match
    ? new Date(
        Date.UTC(
          Number.parseInt(match[1]!, 10),
          Number.parseInt(match[2]!, 10) - 1,
          Number.parseInt(match[3]!, 10),
        ),
      )
    : new Date()

  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString().slice(0, 10)
  }

  switch (billingCycle) {
    case 'weekly':
      base.setUTCDate(base.getUTCDate() + 7)
      break
    case 'monthly':
      base.setUTCMonth(base.getUTCMonth() + 1)
      break
    case 'quarterly':
      base.setUTCMonth(base.getUTCMonth() + 3)
      break
    case 'half_yearly':
      base.setUTCMonth(base.getUTCMonth() + 6)
      break
    case 'annual':
      base.setUTCFullYear(base.getUTCFullYear() + 1)
      break
    case 'one_time':
      break
  }

  return base.toISOString().slice(0, 10)
}

export function buildCheckoutIdempotencyKey(subscriptionId: string, dueDate: string): string {
  return `sub_${subscriptionId}_${dueDate}_${Math.floor(Date.now() / 60_000)}`
}

export function sanitizeWebhookPayloadSummary(payload: Record<string, unknown>): {
  eventType: string
  orderId: string | null
  paymentId: string | null
} {
  const eventType = typeof payload.event === 'string' ? payload.event : 'unknown'
  const paymentEntity = ((payload.payload as Record<string, unknown> | undefined)?.payment as
    | { entity?: Record<string, unknown> }
    | undefined)?.entity
  return {
    eventType,
    orderId: typeof paymentEntity?.order_id === 'string' ? paymentEntity.order_id : null,
    paymentId: typeof paymentEntity?.id === 'string' ? paymentEntity.id : null,
  }
}
