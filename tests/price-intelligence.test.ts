import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPriceTrendPoints,
  calculatePriceChangeMetrics,
  formatSignedPercentage,
  isValidCurrencyCode,
} from '../src/features/price-intelligence/calculations.ts'
import type { PriceHistoryEntry, Subscription } from '../src/types/subscription.ts'

test('calculatePriceChangeMetrics reproduces exact ₹149 -> ₹199 example (₹50, +33.56%)', () => {
  const metrics = calculatePriceChangeMetrics(14900, 19900)
  assert.equal(metrics.previousAmountCents, 14900)
  assert.equal(metrics.newAmountCents, 19900)
  assert.equal(metrics.differenceCents, 5000)
  assert.equal(metrics.absoluteDifferenceCents, 5000)
  assert.equal(metrics.percentageDifference, 33.56)
  assert.equal(metrics.direction, 'increase')
  assert.equal(formatSignedPercentage(metrics.percentageDifference), '+33.56%')
})

test('calculatePriceChangeMetrics handles decreases and zero-baseline edge cases safely', () => {
  const decrease = calculatePriceChangeMetrics(100000, 75000)
  assert.equal(decrease.differenceCents, -25000)
  assert.equal(decrease.absoluteDifferenceCents, 25000)
  assert.equal(decrease.percentageDifference, -25)
  assert.equal(decrease.direction, 'decrease')
  assert.equal(formatSignedPercentage(decrease.percentageDifference), '-25.00%')

  const fromZero = calculatePriceChangeMetrics(0, 19900)
  assert.equal(fromZero.differenceCents, 19900)
  assert.equal(fromZero.percentageDifference, null)
  assert.equal(formatSignedPercentage(fromZero.percentageDifference), 'New charge')
})

test('isValidCurrencyCode enforces supported ISO currency codes', () => {
  assert.equal(isValidCurrencyCode('INR'), true)
  assert.equal(isValidCurrencyCode('USD'), true)
  assert.equal(isValidCurrencyCode('INVALID'), false)
})

test('buildPriceTrendPoints produces chronological timeline preserving historical entries', () => {
  const sub: Subscription = {
    id: 'sub-1',
    userId: 'u1',
    name: 'Spotify',
    vendor: 'Spotify',
    category: 'music',
    amountCents: 19900,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-20',
    startedAt: '2026-01-01',
    trialEndsAt: null,
    trialConvertsToPaid: false,
    canceledAt: null,
    archivedAt: null,
    paymentMethod: 'UPI',
    autoRenew: true,
    reminderDaysBefore: 3,
    notes: null,
    websiteUrl: null,
    evaluation: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  }

  const history: PriceHistoryEntry[] = [
    {
      id: 'h2',
      subscriptionId: 'sub-1',
      subscriptionName: 'Spotify',
      previousAmountCents: 14900,
      newAmountCents: 19900,
      currency: 'INR',
      effectiveOn: '2026-09-01',
      createdAt: '2026-09-01T00:00:00Z',
    },
    {
      id: 'h1',
      subscriptionId: 'sub-1',
      subscriptionName: 'Spotify',
      previousAmountCents: 11900,
      newAmountCents: 14900,
      currency: 'INR',
      effectiveOn: '2026-05-01',
      createdAt: '2026-05-01T00:00:00Z',
    },
  ]

  const points = buildPriceTrendPoints(sub, history)
  assert.equal(points.length, 3)
  assert.equal(points[0]?.amountCents, 11900)
  assert.equal(points[1]?.amountCents, 14900)
  assert.equal(points[2]?.amountCents, 19900)
})
