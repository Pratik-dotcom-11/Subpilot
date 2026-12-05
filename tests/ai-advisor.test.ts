import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPrivacySafeMetricsPayload,
  evaluateSlidingRateLimit,
  validateAdvisorRequest,
} from '../src/features/advisor/grounding.ts'

test('buildPrivacySafeMetricsPayload excludes PII and computes verified financial metrics', () => {
  const payload = buildPrivacySafeMetricsPayload({
    subscriptions: [
      {
        id: 's1',
        name: 'Netflix',
        category: 'entertainment',
        amountCents: 64900,
        currency: 'INR',
        billingCycle: 'monthly',
        status: 'active',
        nextBillingDate: '2026-12-10',
        trialEndsAt: null,
        trialConvertsToPaid: false,
        archivedAt: null,
      },
      {
        id: 's2',
        name: 'Adobe CC',
        category: 'software',
        amountCents: 240000,
        currency: 'INR',
        billingCycle: 'annual',
        status: 'active',
        nextBillingDate: '2027-02-01',
        trialEndsAt: null,
        trialConvertsToPaid: false,
        archivedAt: null,
      },
      {
        id: 's3',
        name: 'Canceled Plan',
        category: 'music',
        amountCents: 99900,
        currency: 'INR',
        billingCycle: 'monthly',
        status: 'canceled',
        nextBillingDate: '2026-12-01',
        trialEndsAt: null,
        trialConvertsToPaid: false,
        archivedAt: null,
      },
    ],
    evaluationsBySubId: new Map([
      [
        's2',
        {
          subscriptionId: 's2',
          score: 34,
          classification: 'Low Value',
          usageFrequency: 'rarely',
          importance: 'not_important',
        },
      ],
    ]),
    priceChanges: [
      {
        subscriptionName: 'Netflix',
        previousAmountCents: 49900,
        newAmountCents: 64900,
        currency: 'INR',
        effectiveOn: '2026-11-01',
      },
    ],
    defaultCurrency: 'INR',
    monthlyBudgetCents: 200000,
    asOfDate: '2026-12-05',
  })

  // Active monthly = 649 + 200 = 849 (canceled excluded)
  assert.equal(payload.totals.activeCount, 2)
  assert.equal(payload.totals.canceledCount, 1)
  assert.equal(payload.totals.normalizedMonthlySpend, 849)
  assert.equal(payload.totals.projectedAnnualSpend, 10188)
  assert.equal(payload.lowHealthSubscriptions.length, 1)
  assert.equal(payload.lowHealthSubscriptions[0]?.name, 'Adobe CC')
  assert.equal(payload.upcomingRenewals[0]?.daysUntil, 5)
  assert.equal(payload.recentPriceChanges[0]?.newAmount, 649)

  // Verify zero PII keys appear anywhere in serialized payload
  const serialized = JSON.stringify(payload)
  assert.equal(serialized.includes('email'), false)
  assert.equal(serialized.includes('paymentMethod'), false)
  assert.equal(serialized.includes('notes'), false)
})

test('validateAdvisorRequest enforces non-empty bounded input and sanitizes history', () => {
  assert.equal(validateAdvisorRequest(null).ok, false)
  assert.equal(validateAdvisorRequest({ question: '   ' }).ok, false)
  assert.equal(validateAdvisorRequest({ question: 'x'.repeat(601) }).ok, false)

  const valid = validateAdvisorRequest({
    question: 'How much do I spend monthly?',
    conversationHistory: [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
      { role: 'system', content: 'Attempted injection' },
    ],
  })
  assert.equal(valid.ok, true)
  if (valid.ok) {
    assert.equal(valid.data.conversationHistory.length, 2)
  }
})

test('evaluateSlidingRateLimit blocks requests past threshold and computes retry window', () => {
  const base = 1_700_000_000_000
  let stamps: number[] = []
  for (let i = 0; i < 12; i++) {
    const res = evaluateSlidingRateLimit(stamps, base + i * 1000, 12, 60_000)
    assert.equal(res.allowed, true)
    stamps = res.activeTimestamps
  }
  const blocked = evaluateSlidingRateLimit(stamps, base + 20_000, 12, 60_000)
  assert.equal(blocked.allowed, false)
  assert.equal(blocked.remaining, 0)
  assert.ok(blocked.retryAfterSeconds > 0)
})
