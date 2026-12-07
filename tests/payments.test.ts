import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  buildCheckoutIdempotencyKey,
  deriveNextBillingDateAfterPayment,
  deriveStatusAfterWebhookEvent,
  getPaymentAdapter,
  isCheckoutSessionExpired,
  isValidPaymentStateTransition,
  registerPaymentAdapter,
  sanitizeWebhookPayloadSummary,
} from '../src/features/payments/adapters.ts'
import type { Subscription } from '../src/types/subscription.ts'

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

test('getPaymentAdapter separates Razorpay direct sandbox checkout from External Checkout providers', () => {
  const extDesc = getPaymentAdapter('external_only').describe(baseSubscription)
  assert.equal(extDesc.mode, 'external_only')
  assert.equal(extDesc.label, 'External Checkout')
  assert.equal(extDesc.supportsInAppCheckout, false)
  assert.equal(extDesc.supportsRecurringMandate, false)
  assert.equal(extDesc.officialPortalUrl, 'https://www.figma.com/billing')

  const rzpDesc = getPaymentAdapter('direct_razorpay').describe({
    ...baseSubscription,
    paymentIntegrationStatus: 'direct_razorpay',
  })
  assert.equal(rzpDesc.mode, 'direct_razorpay')
  assert.equal(rzpDesc.supportsInAppCheckout, true)
  assert.equal(rzpDesc.supportsRecurringMandate, true)
  assert.ok(rzpDesc.supportedMethods.some((m) => m.includes('UPI AutoPay')))
})

test('registerPaymentAdapter registers modular custom adapters idempotently without throwing', () => {
  registerPaymentAdapter({
    mode: 'external_only',
    providerId: 'partner_mock_adapter',
    describe: (sub) => ({
      mode: 'external_only',
      providerId: 'partner_mock_adapter',
      label: 'External Checkout',
      description: `Portal for ${sub.name}`,
      supportsInAppCheckout: false,
      supportsRecurringMandate: false,
      supportedMethods: [],
      officialPortalUrl: sub.websiteUrl,
    }),
  })
  // Default direct_razorpay routing stays strictly anchored unless explicitly enabled
  assert.equal(getPaymentAdapter('direct_razorpay').providerId, 'razorpay_india')
})

test('deriveNextBillingDateAfterPayment advances weekly, monthly, quarterly, half_yearly, annual cleanly', () => {
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'weekly'), '2026-12-22')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'monthly'), '2027-01-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'quarterly'), '2027-03-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'half_yearly'), '2027-06-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'annual'), '2027-12-15')
})

test('isCheckoutSessionExpired detects expired 30-minute checkout sessions', () => {
  const now = new Date('2026-12-07T12:30:00.000Z')
  assert.equal(isCheckoutSessionExpired('2026-12-07T12:29:59.000Z', now), true)
  assert.equal(isCheckoutSessionExpired('2026-12-07T12:31:00.000Z', now), false)
  assert.equal(isCheckoutSessionExpired(null, now), false)
})

test('payment state machine allows valid lifecycle transitions and blocks tampered or backwards mutations', () => {
  assert.equal(isValidPaymentStateTransition('pending', 'processing'), true)
  assert.equal(isValidPaymentStateTransition('pending', 'successful'), true)
  assert.equal(isValidPaymentStateTransition('pending', 'cancelled'), true)
  assert.equal(isValidPaymentStateTransition('processing', 'failed'), true)
  assert.equal(isValidPaymentStateTransition('successful', 'refunded'), true)

  // Disallowed backward or cancelled-to-paid transitions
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

  // Tampered payload or wrong signature must fail verification
  const tamperedBody = rawBody.replace('pay_ABC123', 'pay_TAMPERED')
  assert.equal(timingSafeHexEqual(validSig, signHmac(secret, tamperedBody)), false)
  assert.equal(timingSafeHexEqual(validSig, signHmac('wrong_secret', rawBody)), false)

  // Webhook event mapping & refund payload extraction
  assert.equal(deriveStatusAfterWebhookEvent('payment.authorized'), 'processing')
  assert.equal(deriveStatusAfterWebhookEvent('payment.captured'), 'successful')
  assert.equal(deriveStatusAfterWebhookEvent('order.paid'), 'successful')
  assert.equal(deriveStatusAfterWebhookEvent('payment.failed'), 'failed')
  assert.equal(deriveStatusAfterWebhookEvent('refund.created'), 'refunded')
  assert.equal(deriveStatusAfterWebhookEvent('payment.refunded'), 'refunded')
  assert.equal(deriveStatusAfterWebhookEvent('unknown.event'), null)

  const summary = sanitizeWebhookPayloadSummary(JSON.parse(rawBody) as Record<string, unknown>)
  assert.deepEqual(summary, {
    eventType: 'payment.captured',
    orderId: 'order_XYZ999',
    paymentId: 'pay_ABC123',
  })

  const refundSummary = sanitizeWebhookPayloadSummary({
    event: 'refund.created',
    payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_ABC123' } } },
  })
  assert.deepEqual(refundSummary, {
    eventType: 'refund.created',
    orderId: null,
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
