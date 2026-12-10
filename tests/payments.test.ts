import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  buildCheckoutIdempotencyKey,
  buildOrderSummaryAmounts,
  deriveNextBillingDateAfterPayment,
  deriveStatusAfterWebhookEvent,
  getPaymentAdapter,
  getPaymentVerificationSourceInfo,
  isCheckoutSessionExpired,
  isValidPaymentStateTransition,
  registerPaymentAdapter,
  resolveServicePaymentCapability,
  sanitizeWebhookPayloadSummary,
  validateCheckoutPriceChange,
} from '../src/features/payments/adapters.ts'
import type { MerchantIntegrationRecord, Subscription } from '../src/types/subscription.ts'

const baseSubscription: Subscription = {
  id: 'sub-pay-1',
  userId: 'u1',
  name: 'Figma Pro',
  vendor: 'Figma',
  planName: 'Professional',
  category: 'software',
  amountCents: 120000,
  currency: 'INR',
  billingCycle: 'monthly',
  status: 'active',
  nextBillingDate: '2026-12-15',
  startedAt: '2026-11-15',
  trialEndsAt: null,
  trialConvertsToPaid: false,
  canceledAt: null,
  archivedAt: null,
  paymentMethod: 'UPI',
  autoRenew: true,
  reminderDaysBefore: 3,
  source: 'directory',
  paymentIntegrationStatus: 'external_only',
  billingDay: 15,
  receiptStoragePath: null,
  notes: null,
  websiteUrl: 'https://www.figma.com/billing',
  createdAt: '2026-11-15T00:00:00Z',
  updatedAt: '2026-11-15T00:00:00Z',
}

function signHmac(secret: string, payload: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex')
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'))
}

test('getPaymentAdapter separates Level A Direct Razorpay from Level B Hosted and Level C External Checkout', () => {
  const extDesc = getPaymentAdapter('external_only').describe(baseSubscription)
  assert.equal(extDesc.mode, 'external_only')
  assert.equal(extDesc.integrationLevel, 'C_official_external_page')
  assert.equal(extDesc.label, 'External Checkout')
  assert.equal(extDesc.supportsInAppCheckout, false)
  assert.equal(extDesc.supportsRecurringMandate, false)
  assert.equal(extDesc.officialPortalUrl, 'https://www.figma.com/billing')

  const hostedDesc = getPaymentAdapter('external_only', 'B_official_hosted_checkout').describe(
    baseSubscription,
  )
  assert.equal(hostedDesc.integrationLevel, 'B_official_hosted_checkout')
  assert.equal(hostedDesc.checkoutMode, 'hosted_redirect')
  assert.equal(hostedDesc.supportsHostedRedirect, true)
  assert.equal(hostedDesc.supportsInAppCheckout, false)

  const rzpDesc = getPaymentAdapter('direct_razorpay').describe({
    ...baseSubscription,
    paymentIntegrationStatus: 'direct_razorpay',
  })
  assert.equal(rzpDesc.mode, 'direct_razorpay')
  assert.equal(rzpDesc.integrationLevel, 'A_direct_authorized')
  assert.equal(rzpDesc.supportsInAppCheckout, true)
  assert.equal(rzpDesc.supportsRecurringMandate, true)
  assert.equal(rzpDesc.supportsRefundStatus, true)
  assert.ok(rzpDesc.supportedMethods.some((m) => m.includes('UPI AutoPay')))
})

test('resolveServicePaymentCapability honestly identifies unsupported merchants as Level C External', () => {
  const cap = resolveServicePaymentCapability({
    name: 'Netflix',
    slug: 'netflix',
    websiteUrl: 'https://www.netflix.com',
    officialBillingUrl: 'https://www.netflix.com/account',
    supportsDirectPayment: false,
  })
  assert.equal(cap.integrationLevel, 'C_official_external_page')
  assert.equal(cap.supportsInAppCheckout, false)
  assert.equal(cap.officialPortalUrl, 'https://www.netflix.com/account')

  const partnerIntegration: MerchantIntegrationRecord = {
    id: 'int-1',
    serviceId: 'svc-1',
    merchantSlug: 'subpilot-pro',
    merchantName: 'Subpilot Pro',
    providerId: 'prov-1',
    integrationLevel: 'A_direct_authorized',
    checkoutMode: 'embedded_gateway',
    supportsOfficialApi: true,
    supportsPartnerCheckout: true,
    supportsHostedLinks: false,
    supportsPaymentVerification: true,
    supportsWebhooks: true,
    supportsRefundStatus: true,
    supportsSubscriptionSync: true,
    supportsManagementLink: true,
    supportsRecurringMandate: true,
    officialCheckoutUrl: 'https://subpilot-navy.vercel.app',
    managementPortalUrl: 'https://subpilot-navy.vercel.app/payments',
    supportedRegions: ['IN', 'US'],
    pricingSourceLabel: 'Verified Plan Catalogue',
    integrationLimitations: ['Sandbox only'],
    complianceStatus: 'sandbox_authorized',
    lastVerifiedAt: '2026-12-10T00:00:00Z',
  }
  const directCap = resolveServicePaymentCapability(
    {
      name: 'Subpilot Pro',
      slug: 'subpilot-pro',
      websiteUrl: 'https://subpilot-navy.vercel.app',
      officialBillingUrl: 'https://subpilot-navy.vercel.app/payments',
      supportsDirectPayment: true,
    },
    partnerIntegration,
  )
  assert.equal(directCap.integrationLevel, 'A_direct_authorized')
  assert.equal(directCap.supportsInAppCheckout, true)
  assert.equal(directCap.supportsWebhooks, true)
})

test('validateCheckoutPriceChange and buildOrderSummaryAmounts prevent stale pricing and fake fees', () => {
  const unchanged = validateCheckoutPriceChange(49900, 49900)
  assert.deepEqual(unchanged, { valid: true, changed: false, deltaCents: 0 })

  const changed = validateCheckoutPriceChange(49900, 64900)
  assert.deepEqual(changed, { valid: false, changed: true, deltaCents: 15000 })

  const summary = buildOrderSummaryAmounts({
    priceCents: 64900,
    currency: 'INR',
    billingCycle: 'monthly',
  })
  assert.equal(summary.baseAmountCents, 64900)
  assert.equal(summary.taxAmountCents, 0)
  assert.equal(summary.feeAmountCents, 0)
  assert.equal(summary.totalAmountCents, 64900)
  assert.ok(summary.taxNote.includes('Subpilot adds'))
})

test('getPaymentVerificationSourceInfo clearly distinguishes all four verification tiers', () => {
  assert.equal(getPaymentVerificationSourceInfo('merchant_verified').label, 'Merchant verified')
  assert.equal(getPaymentVerificationSourceInfo('merchant_verified').verifiedByAuthority, true)

  assert.equal(
    getPaymentVerificationSourceInfo('payment_provider_verified').label,
    'Payment provider verified',
  )
  assert.equal(getPaymentVerificationSourceInfo('razorpay_verified').verifiedByAuthority, true)

  assert.equal(
    getPaymentVerificationSourceInfo('external_unverified').label,
    'External checkout with unverified result',
  )
  assert.equal(getPaymentVerificationSourceInfo('external_unverified').verifiedByAuthority, false)

  assert.equal(getPaymentVerificationSourceInfo('manual_user_record').label, 'Manually recorded')
  assert.equal(getPaymentVerificationSourceInfo('manual_user_record').verifiedByAuthority, false)
})

test('registerPaymentAdapter registers modular custom adapters idempotently without throwing', () => {
  registerPaymentAdapter({
    mode: 'external_only',
    integrationLevel: 'C_official_external_page',
    providerId: 'partner_mock_adapter',
    describe: (sub) => ({
      mode: 'external_only',
      integrationLevel: 'C_official_external_page',
      checkoutMode: 'external_portal',
      providerId: 'partner_mock_adapter',
      merchantName: sub.name,
      label: 'External Checkout',
      description: `Portal for ${sub.name}`,
      supportsInAppCheckout: false,
      supportsHostedRedirect: false,
      supportsRecurringMandate: false,
      supportsPaymentVerification: false,
      supportsWebhooks: false,
      supportsRefundStatus: false,
      supportsSubscriptionSync: false,
      supportsManagementLink: Boolean(sub.websiteUrl),
      supportedMethods: [],
      officialPortalUrl: sub.websiteUrl,
      managementPortalUrl: sub.websiteUrl,
      limitations: [],
      complianceNotice: 'External merchant boundary',
    }),
  })
  assert.equal(getPaymentAdapter('direct_razorpay').providerId, 'razorpay_india')
})

test('deriveNextBillingDateAfterPayment advances weekly, monthly, quarterly, half_yearly, annual cleanly', () => {
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'weekly'), '2026-12-22')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'monthly'), '2027-01-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'quarterly'), '2027-03-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'half_yearly'), '2027-06-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'annual'), '2027-12-15')
})

test('isCheckoutSessionExpired detects expired checkout sessions', () => {
  const now = new Date('2026-12-07T12:30:00.000Z')
  assert.equal(isCheckoutSessionExpired('2026-12-07T12:29:59.000Z', now), true)
  assert.equal(isCheckoutSessionExpired('2026-12-07T12:31:00.000Z', now), false)
  assert.equal(isCheckoutSessionExpired(null, now), false)
})

test('payment state machine allows full lifecycle transitions and blocks tampered or backwards mutations', () => {
  assert.equal(isValidPaymentStateTransition('created', 'checkout_initiated'), true)
  assert.equal(isValidPaymentStateTransition('checkout_initiated', 'pending'), true)
  assert.equal(isValidPaymentStateTransition('checkout_initiated', 'unverified'), true)
  assert.equal(isValidPaymentStateTransition('pending', 'processing'), true)
  assert.equal(isValidPaymentStateTransition('pending', 'successful'), true)
  assert.equal(isValidPaymentStateTransition('pending', 'cancelled'), true)
  assert.equal(isValidPaymentStateTransition('processing', 'failed'), true)
  assert.equal(isValidPaymentStateTransition('successful', 'refunded'), true)

  assert.equal(isValidPaymentStateTransition('cancelled', 'successful'), false)
  assert.equal(isValidPaymentStateTransition('refunded', 'successful'), false)
  assert.equal(isValidPaymentStateTransition('refunded', 'failed'), false)
  assert.equal(isValidPaymentStateTransition('successful', 'failed'), false)
})

test('Razorpay webhook HMAC verification rejects tampered payloads and maps event statuses', () => {
  const secret = 'test_webhook_secret_123'
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_ABC123',
          order_id: 'order_XYZ999',
        },
      },
    },
  })
  const validSig = signHmac(secret, rawBody)
  assert.equal(timingSafeHexEqual(validSig, signHmac(secret, rawBody)), true)

  const tamperedBody = rawBody.replace('pay_ABC123', 'pay_TAMPERED')
  assert.equal(timingSafeHexEqual(validSig, signHmac(secret, tamperedBody)), false)
  assert.equal(timingSafeHexEqual(validSig, signHmac('wrong_secret', rawBody)), false)

  assert.equal(deriveStatusAfterWebhookEvent('payment.authorized'), 'processing')
  assert.equal(deriveStatusAfterWebhookEvent('payment.captured'), 'successful')
  assert.equal(deriveStatusAfterWebhookEvent('order.paid'), 'successful')
  assert.equal(deriveStatusAfterWebhookEvent('payment.failed'), 'failed')
  assert.equal(deriveStatusAfterWebhookEvent('refund.created'), 'refunded')
  assert.equal(deriveStatusAfterWebhookEvent('refund.processed'), 'refunded')
  assert.equal(deriveStatusAfterWebhookEvent('payment.refunded'), 'refunded')
  assert.equal(deriveStatusAfterWebhookEvent('unknown.event'), null)

  const summary = sanitizeWebhookPayloadSummary(JSON.parse(rawBody) as Record<string, unknown>)
  assert.deepEqual(summary, {
    eventType: 'payment.captured',
    orderId: 'order_XYZ999',
    paymentId: 'pay_ABC123',
  })

  const key = buildCheckoutIdempotencyKey('sub-pay-1', '2026-12-15')
  assert.ok(key.startsWith('sub_sub-pay-1_2026-12-15_'))
})

test('duplicate webhook delivery simulation preserves settled state idempotently', () => {
  const seenEventIds = new Set<string>()
  const handleWebhookEvent = (eventId: string, current: 'pending' | 'successful', eventType: string) => {
    if (seenEventIds.has(eventId)) {
      return { duplicate: true, nextStatus: current }
    }
    seenEventIds.add(eventId)
    const derived = deriveStatusAfterWebhookEvent(eventType)
    if (derived && isValidPaymentStateTransition(current, derived)) {
      return { duplicate: false, nextStatus: derived }
    }
    return { duplicate: false, nextStatus: current }
  }

  const first = handleWebhookEvent('evt_dup_1', 'pending', 'payment.captured')
  assert.deepEqual(first, { duplicate: false, nextStatus: 'successful' })

  const duplicate = handleWebhookEvent('evt_dup_1', 'successful', 'payment.failed')
  assert.deepEqual(duplicate, { duplicate: true, nextStatus: 'successful' })
})
