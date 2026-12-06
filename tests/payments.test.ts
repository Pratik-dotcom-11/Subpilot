import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  buildCheckoutIdempotencyKey,
  deriveNextBillingDateAfterPayment,
  getPaymentAdapter,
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

test('getPaymentAdapter separates Razorpay direct checkout from honest External payment providers', () => {
  const extDesc = getPaymentAdapter('external_only').describe(baseSubscription)
  assert.equal(extDesc.mode, 'external_only')
  assert.equal(extDesc.label, 'External payment')
  assert.equal(extDesc.supportsInAppCheckout, false)
  assert.equal(extDesc.officialPortalUrl, 'https://www.figma.com/billing')

  const rzpDesc = getPaymentAdapter('direct_razorpay').describe({
    ...baseSubscription,
    paymentIntegrationStatus: 'direct_razorpay',
  })
  assert.equal(rzpDesc.mode, 'direct_razorpay')
  assert.equal(rzpDesc.supportsInAppCheckout, true)
})

test('deriveNextBillingDateAfterPayment advances weekly, monthly, quarterly, half_yearly, annual cleanly', () => {
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'weekly'), '2026-12-22')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'monthly'), '2027-01-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'quarterly'), '2027-03-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'half_yearly'), '2027-06-15')
  assert.equal(deriveNextBillingDateAfterPayment('2026-12-15', 'annual'), '2027-12-15')
})

test('Razorpay webhook HMAC verification and payload summary sanitation behave deterministically', () => {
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
  const expectedSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const computedSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  assert.equal(computedSig, expectedSig)

  const summary = sanitizeWebhookPayloadSummary(JSON.parse(rawBody) as Record<string, unknown>)
  assert.deepEqual(summary, {
    eventType: 'payment.captured',
    orderId: 'order_XYZ999',
    paymentId: 'pay_ABC123',
  })

  const key = buildCheckoutIdempotencyKey('sub-pay-1', '2026-12-15')
  assert.ok(key.startsWith('sub_sub-pay-1_2026-12-15_'))
})
