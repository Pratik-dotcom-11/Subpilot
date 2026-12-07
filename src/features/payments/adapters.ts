import type {
  BillingCycle,
  PaymentIntegrationStatus,
  PaymentTransactionStatus,
  Subscription,
} from '@/types'
import { sanitizeExternalHttpUrl } from '../../utils/validation.ts'

export interface PaymentCapabilityDescriptor {
  mode: PaymentIntegrationStatus
  providerId: string
  label: string
  description: string
  supportsInAppCheckout: boolean
  supportsRecurringMandate: boolean
  supportedMethods: readonly string[]
  officialPortalUrl: string | null
}

export interface PaymentAdapter {
  readonly mode: PaymentIntegrationStatus
  readonly providerId: string
  describe(subscription: Subscription): PaymentCapabilityDescriptor
}

export const RazorpaySandboxAdapter: PaymentAdapter = {
  mode: 'direct_razorpay',
  providerId: 'razorpay_india',
  describe(subscription) {
    return {
      mode: 'direct_razorpay',
      providerId: 'razorpay_india',
      label: 'Razorpay / UPI Sandbox',
      description:
        'Supports server-verified Razorpay Sandbox checkout (UPI AutoPay, Cards, NetBanking) with HMAC-SHA256 verification and webhook reconciliation.',
      supportsInAppCheckout: true,
      supportsRecurringMandate: true,
      supportedMethods: ['UPI / UPI AutoPay', 'Credit/Debit Card', 'NetBanking', 'Wallets'],
      officialPortalUrl: sanitizeExternalHttpUrl(subscription.websiteUrl),
    }
  },
}

export const ExternalMerchantAdapter: PaymentAdapter = {
  mode: 'external_only',
  providerId: 'external_merchant',
  describe(subscription) {
    const portal = sanitizeExternalHttpUrl(subscription.websiteUrl)
    return {
      mode: 'external_only',
      providerId: 'external_merchant',
      label: 'External Checkout',
      description: portal
        ? 'Direct in-app purchasing is unavailable without an official merchant partnership. Complete payment on the official merchant portal, then optionally record confirmation here.'
        : 'Completed externally by the merchant. Add an official billing link or record manual payment confirmation separately from verified gateway payments.',
      supportsInAppCheckout: false,
      supportsRecurringMandate: false,
      supportedMethods: [],
      officialPortalUrl: portal,
    }
  },
}

const PAYMENT_ADAPTER_REGISTRY: PaymentAdapter[] = [
  RazorpaySandboxAdapter,
  ExternalMerchantAdapter,
]

export function registerPaymentAdapter(adapter: PaymentAdapter): void {
  const idx = PAYMENT_ADAPTER_REGISTRY.findIndex((a) => a.providerId === adapter.providerId)
  if (idx >= 0) {
    PAYMENT_ADAPTER_REGISTRY[idx] = adapter
  } else {
    PAYMENT_ADAPTER_REGISTRY.unshift(adapter)
  }
}

export function getPaymentAdapter(
  status: PaymentIntegrationStatus | undefined,
): PaymentAdapter {
  return status === 'direct_razorpay' ? RazorpaySandboxAdapter : ExternalMerchantAdapter
}

export function isCheckoutSessionExpired(
  sessionExpiresAt: string | null | undefined,
  now = new Date(),
): boolean {
  if (!sessionExpiresAt) return false
  const expMs = new Date(sessionExpiresAt).getTime()
  if (Number.isNaN(expMs)) return false
  return expMs < now.getTime()
}

const ALLOWED_TRANSITIONS: Record<PaymentTransactionStatus, readonly PaymentTransactionStatus[]> = {
  upcoming: ['due', 'pending', 'processing', 'successful', 'completed', 'failed', 'cancelled'],
  due: ['pending', 'processing', 'successful', 'completed', 'failed', 'cancelled'],
  pending: ['processing', 'successful', 'completed', 'failed', 'cancelled'],
  processing: ['successful', 'completed', 'failed', 'cancelled'],
  successful: ['refunded'],
  completed: ['refunded'],
  failed: ['pending', 'processing'],
  cancelled: ['pending'],
  refunded: [],
}

export function isValidPaymentStateTransition(
  current: PaymentTransactionStatus,
  next: PaymentTransactionStatus,
): boolean {
  if (current === next) return true
  return ALLOWED_TRANSITIONS[current]?.includes(next) ?? false
}

export function deriveStatusAfterWebhookEvent(
  eventType: string,
): PaymentTransactionStatus | null {
  switch (eventType) {
    case 'payment.authorized':
      return 'processing'
    case 'payment.captured':
    case 'order.paid':
      return 'successful'
    case 'payment.failed':
      return 'failed'
    case 'refund.created':
    case 'payment.refunded':
      return 'refunded'
    default:
      return null
  }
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
  const refundEntity = ((payload.payload as Record<string, unknown> | undefined)?.refund as
    | { entity?: Record<string, unknown> }
    | undefined)?.entity
  return {
    eventType,
    orderId: typeof paymentEntity?.order_id === 'string' ? paymentEntity.order_id : null,
    paymentId:
      typeof paymentEntity?.id === 'string'
        ? paymentEntity.id
        : typeof refundEntity?.payment_id === 'string'
          ? refundEntity.payment_id
          : null,
  }
}
