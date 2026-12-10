import type {
  BillingCycle,
  DirectoryService,
  MerchantCheckoutMode,
  MerchantIntegrationLevel,
  MerchantIntegrationRecord,
  PaymentIntegrationStatus,
  PaymentTransactionStatus,
  PaymentVerificationSource,
  ServicePlanRecord,
  Subscription,
} from '@/types'
import { sanitizeExternalHttpUrl } from '../../utils/validation.ts'

export interface PaymentCapabilityDescriptor {
  mode: PaymentIntegrationStatus
  integrationLevel: MerchantIntegrationLevel
  checkoutMode: MerchantCheckoutMode
  providerId: string
  merchantName: string
  label: string
  description: string
  supportsInAppCheckout: boolean
  supportsHostedRedirect: boolean
  supportsRecurringMandate: boolean
  supportsPaymentVerification: boolean
  supportsWebhooks: boolean
  supportsRefundStatus: boolean
  supportsSubscriptionSync: boolean
  supportsManagementLink: boolean
  supportedMethods: readonly string[]
  officialPortalUrl: string | null
  managementPortalUrl: string | null
  limitations: readonly string[]
  complianceNotice: string
}

export interface PaymentAdapter {
  readonly mode: PaymentIntegrationStatus
  readonly integrationLevel: MerchantIntegrationLevel
  readonly providerId: string
  describe: (
    subscription: Pick<
      Subscription,
      'name' | 'websiteUrl' | 'paymentIntegrationStatus' | 'vendor'
    >,
    integration?: MerchantIntegrationRecord | null,
  ) => PaymentCapabilityDescriptor
}

export const RazorpaySandboxAdapter: PaymentAdapter = {
  mode: 'direct_razorpay',
  integrationLevel: 'A_direct_authorized',
  providerId: 'razorpay_india',
  describe(subscription, integration) {
    const officialPortal =
      sanitizeExternalHttpUrl(integration?.officialCheckoutUrl) ??
      sanitizeExternalHttpUrl(subscription.websiteUrl)
    const managementPortal =
      sanitizeExternalHttpUrl(integration?.managementPortalUrl) ?? officialPortal
    return {
      mode: 'direct_razorpay',
      integrationLevel: 'A_direct_authorized',
      checkoutMode: 'embedded_gateway',
      providerId: 'razorpay_india',
      merchantName: integration?.merchantName ?? subscription.vendor ?? subscription.name,
      label: 'Direct Authorized Checkout (Razorpay Sandbox)',
      description:
        'Supports server-verified Razorpay India Sandbox checkout (UPI AutoPay, Cards, NetBanking) with HMAC-SHA256 verification and webhook reconciliation.',
      supportsInAppCheckout: true,
      supportsHostedRedirect: false,
      supportsRecurringMandate: integration?.supportsRecurringMandate ?? true,
      supportsPaymentVerification: true,
      supportsWebhooks: true,
      supportsRefundStatus: integration?.supportsRefundStatus ?? true,
      supportsSubscriptionSync: integration?.supportsSubscriptionSync ?? true,
      supportsManagementLink: Boolean(managementPortal),
      supportedMethods: ['UPI / UPI AutoPay', 'Credit/Debit Card', 'NetBanking', 'Wallets'],
      officialPortalUrl: officialPortal,
      managementPortalUrl: managementPortal,
      limitations: integration?.integrationLimitations?.length
        ? integration.integrationLimitations
        : [
            'Operates strictly in Sandbox/Test mode during development.',
            'Production live processing requires merchant KYC and RBI Payment Aggregator compliance.',
          ],
      complianceNotice:
        'Sandbox Mode Active: Subpilot never holds merchant funds or stores raw PAN/CVV. Live merchant settlement requires completed RBI PA & Razorpay onboarding.',
    }
  },
}

export const HostedCheckoutAdapter: PaymentAdapter = {
  mode: 'external_only',
  integrationLevel: 'B_official_hosted_checkout',
  providerId: 'official_hosted_checkout',
  describe(subscription, integration) {
    const portal =
      sanitizeExternalHttpUrl(integration?.officialCheckoutUrl) ??
      sanitizeExternalHttpUrl(subscription.websiteUrl)
    const mgmt = sanitizeExternalHttpUrl(integration?.managementPortalUrl) ?? portal
    return {
      mode: 'external_only',
      integrationLevel: 'B_official_hosted_checkout',
      checkoutMode: 'hosted_redirect',
      providerId: 'official_hosted_checkout',
      merchantName: integration?.merchantName ?? subscription.vendor ?? subscription.name,
      label: 'Official Hosted Checkout',
      description:
        'Redirects to a verified merchant-hosted payment session. Subpilot coordinates order tracking without collecting merchant credentials.',
      supportsInAppCheckout: false,
      supportsHostedRedirect: Boolean(portal),
      supportsRecurringMandate: Boolean(integration?.supportsRecurringMandate),
      supportsPaymentVerification: Boolean(integration?.supportsPaymentVerification),
      supportsWebhooks: Boolean(integration?.supportsWebhooks),
      supportsRefundStatus: Boolean(integration?.supportsRefundStatus),
      supportsSubscriptionSync: Boolean(integration?.supportsSubscriptionSync),
      supportsManagementLink: Boolean(mgmt),
      supportedMethods: ['Official Merchant Hosted Checkout'],
      officialPortalUrl: portal,
      managementPortalUrl: mgmt,
      limitations: integration?.integrationLimitations?.length
        ? integration.integrationLimitations
        : ['Completed on the official merchant-hosted payment page.'],
      complianceNotice:
        'Payment is processed directly by the merchant-hosted provider; Subpilot records order status only after authoritative confirmation.',
    }
  },
}

export const ExternalMerchantAdapter: PaymentAdapter = {
  mode: 'external_only',
  integrationLevel: 'C_official_external_page',
  providerId: 'merchant_external_portal',
  describe(subscription, integration) {
    const portal =
      sanitizeExternalHttpUrl(integration?.officialCheckoutUrl) ??
      sanitizeExternalHttpUrl(subscription.websiteUrl)
    const mgmt = sanitizeExternalHttpUrl(integration?.managementPortalUrl) ?? portal
    const level: MerchantIntegrationLevel = portal
      ? 'C_official_external_page'
      : 'D_manual_tracking'
    return {
      mode: 'external_only',
      integrationLevel: level,
      checkoutMode: portal ? 'external_portal' : 'manual_only',
      providerId: portal ? 'merchant_external_portal' : 'manual_tracking',
      merchantName: integration?.merchantName ?? subscription.vendor ?? subscription.name,
      label: portal ? 'External Checkout' : 'Manual Tracking Only',
      description: portal
        ? 'Direct third-party checkout API is unavailable without an official merchant partnership. Complete payment on the official merchant website, then record or verify it here.'
        : 'Custom service without an official checkout portal. Record manual billing confirmations separately from gateway-verified payments.',
      supportsInAppCheckout: false,
      supportsHostedRedirect: false,
      supportsRecurringMandate: false,
      supportsPaymentVerification: false,
      supportsWebhooks: false,
      supportsRefundStatus: false,
      supportsSubscriptionSync: false,
      supportsManagementLink: Boolean(mgmt),
      supportedMethods: [],
      officialPortalUrl: portal,
      managementPortalUrl: mgmt,
      limitations: integration?.integrationLimitations?.length
        ? integration.integrationLimitations
        : [
            `${subscription.name} does not expose a public third-party purchasing API.`,
            'Subpilot never scrapes merchant checkouts or requests third-party account passwords.',
          ],
      complianceNotice:
        'Merchant-Direct Boundary: Subpilot never collects money on behalf of unpartnered merchants. Purchases happen strictly on the merchant site.',
    }
  },
}

const PAYMENT_ADAPTER_REGISTRY: PaymentAdapter[] = [
  RazorpaySandboxAdapter,
  HostedCheckoutAdapter,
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
  level?: MerchantIntegrationLevel,
): PaymentAdapter {
  if (level === 'A_direct_authorized' || status === 'direct_razorpay') {
    return RazorpaySandboxAdapter
  }
  if (level === 'B_official_hosted_checkout') {
    return HostedCheckoutAdapter
  }
  return ExternalMerchantAdapter
}

export function resolveServicePaymentCapability(
  service: Pick<DirectoryService, 'name' | 'slug' | 'websiteUrl' | 'officialBillingUrl' | 'supportsDirectPayment'>,
  integration?: MerchantIntegrationRecord | null,
): PaymentCapabilityDescriptor {
  const level =
    integration?.integrationLevel ??
    (service.supportsDirectPayment ? 'A_direct_authorized' : 'C_official_external_page')
  const mode: PaymentIntegrationStatus =
    level === 'A_direct_authorized' || service.supportsDirectPayment
      ? 'direct_razorpay'
      : 'external_only'
  return getPaymentAdapter(mode, level).describe(
    {
      name: service.name,
      vendor: service.name,
      websiteUrl: service.officialBillingUrl ?? service.websiteUrl,
      paymentIntegrationStatus: mode,
    },
    integration,
  )
}

export function validateCheckoutPriceChange(
  expectedPriceCents: number | null | undefined,
  currentPlanPriceCents: number,
): { valid: boolean; changed: boolean; deltaCents: number } {
  if (typeof expectedPriceCents !== 'number' || !Number.isFinite(expectedPriceCents)) {
    return { valid: true, changed: false, deltaCents: 0 }
  }
  const delta = currentPlanPriceCents - expectedPriceCents
  return {
    valid: delta === 0,
    changed: delta !== 0,
    deltaCents: delta,
  }
}

export function buildOrderSummaryAmounts(
  plan: Pick<ServicePlanRecord, 'priceCents' | 'currency' | 'billingCycle'>,
): {
  baseAmountCents: number
  taxAmountCents: number
  feeAmountCents: number
  totalAmountCents: number
  taxNote: string
  renewalTerms: string
} {
  const baseAmountCents = Math.max(0, plan.priceCents)
  return {
    baseAmountCents,
    taxAmountCents: 0,
    feeAmountCents: 0,
    totalAmountCents: baseAmountCents,
    taxNote: 'Subpilot adds ₹0 platform fees. Any applicable GST/taxes are determined directly by the merchant at checkout.',
    renewalTerms:
      plan.billingCycle === 'one_time'
        ? 'One-time purchase — no automatic recurring renewal.'
        : `Recurring ${plan.billingCycle.replace('_', ' ')} cadence. Auto-renewal applies only if authorized by you with the merchant or Razorpay UPI AutoPay / e-Mandate.`,
  }
}

export function getPaymentVerificationSourceInfo(source: PaymentVerificationSource): {
  label: string
  shortLabel: string
  verifiedByAuthority: boolean
  badgeVariant: 'success' | 'warning' | 'secondary' | 'outline'
} {
  switch (source) {
    case 'merchant_verified':
      return {
        label: 'Merchant verified',
        shortLabel: 'Merchant verified',
        verifiedByAuthority: true,
        badgeVariant: 'success',
      }
    case 'payment_provider_verified':
    case 'razorpay_verified':
      return {
        label: 'Payment provider verified',
        shortLabel: 'Provider verified',
        verifiedByAuthority: true,
        badgeVariant: 'success',
      }
    case 'external_unverified':
      return {
        label: 'External checkout with unverified result',
        shortLabel: 'External unverified',
        verifiedByAuthority: false,
        badgeVariant: 'warning',
      }
    case 'gmail_detected':
      return {
        label: 'Gmail receipt evidence',
        shortLabel: 'Gmail evidence',
        verifiedByAuthority: false,
        badgeVariant: 'secondary',
      }
    case 'manual_user_record':
    default:
      return {
        label: 'Manually recorded',
        shortLabel: 'Manual record',
        verifiedByAuthority: false,
        badgeVariant: 'outline',
      }
  }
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
  created: ['checkout_initiated', 'pending', 'unverified', 'cancelled', 'failed'],
  checkout_initiated: ['pending', 'processing', 'successful', 'failed', 'cancelled', 'unverified'],
  upcoming: ['due', 'created', 'checkout_initiated', 'pending', 'processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  due: ['created', 'checkout_initiated', 'pending', 'processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  pending: ['processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  processing: ['successful', 'completed', 'failed', 'cancelled'],
  unverified: ['successful', 'failed', 'cancelled', 'pending'],
  successful: ['refunded'],
  completed: ['refunded'],
  failed: ['created', 'checkout_initiated', 'pending', 'processing'],
  cancelled: ['created', 'checkout_initiated', 'pending'],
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
    case 'refund.processed':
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
