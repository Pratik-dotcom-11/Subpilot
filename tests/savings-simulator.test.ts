import assert from 'node:assert/strict'
import test from 'node:test'
import {
  computeSavingsSimulation,
  getNormalizedMonthlyCents,
} from '../src/features/simulator/simulation.ts'
import type { Subscription } from '../src/types/subscription.ts'

function makeSub(
  id: string,
  overrides: Partial<Subscription> = {},
): Subscription {
  return {
    id,
    userId: 'u1',
    name: `Plan ${id}`,
    vendor: null,
    category: 'software',
    amountCents: 10000,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-20',
    startedAt: '2026-01-01',
    canceledAt: null,
    archivedAt: null,
    paymentMethod: 'UPI',
    autoRenew: true,
    reminderDaysBefore: 3,
    notes: null,
    websiteUrl: null,
    evaluation: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

test('normalizes weekly, quarterly, half-yearly, and annual billing to monthly equivalents', () => {
  assert.equal(getNormalizedMonthlyCents(10000, 'monthly'), 10000)
  assert.equal(getNormalizedMonthlyCents(120000, 'annual'), 10000)
  assert.equal(getNormalizedMonthlyCents(30000, 'quarterly'), 10000)
  assert.equal(getNormalizedMonthlyCents(60000, 'half_yearly'), 10000)
  assert.equal(getNormalizedMonthlyCents(10000, 'weekly'), 43333)
  assert.equal(getNormalizedMonthlyCents(50000, 'one_time'), 0)
})

test('computes projected monthly, projected annual, and annualized savings x12 deterministically', () => {
  const subs: Subscription[] = [
    makeSub('1', { name: 'Spotify', amountCents: 11900, billingCycle: 'monthly' }),
    makeSub('2', { name: 'Adobe', amountCents: 240000, billingCycle: 'annual' }), // 20000/mo
    makeSub('3', { name: 'Gym', amountCents: 30000, billingCycle: 'quarterly' }), // 10000/mo
    makeSub('4', { name: 'Paused', amountCents: 99900, status: 'paused' }),
    makeSub('5', { name: 'Archived', amountCents: 99900, archivedAt: '2026-05-01T00:00:00Z' }),
  ]

  const result = computeSavingsSimulation(subs, new Set(['2', '3']), 'INR')

  assert.equal(result.activeSubscriptions.length, 3)
  assert.equal(result.currentMonthlyCents, 41900)
  assert.equal(result.currentAnnualizedCents, 41900 * 12)
  assert.equal(result.selectedCount, 2)
  assert.equal(result.selectedMonthlySavingsCents, 30000)
  assert.equal(result.potentialAnnualizedSavingsCents, 30000 * 12)
  assert.equal(result.projectedMonthlyCents, 11900)
  assert.equal(result.projectedAnnualCents, 11900 * 12)
  assert.equal(result.savingsPercent, 72)
  assert.equal(result.retentionPercent, 28)
})

test('respects selected currency without mixing multi-currency totals', () => {
  const subs: Subscription[] = [
    makeSub('1', { currency: 'INR', amountCents: 50000 }),
    makeSub('2', { currency: 'USD', amountCents: 2000 }),
  ]

  const usdSim = computeSavingsSimulation(subs, new Set(['2']), 'INR', 'USD')
  assert.equal(usdSim.currency, 'USD')
  assert.deepEqual(usdSim.availableCurrencies, ['INR', 'USD'])
  assert.equal(usdSim.activeSubscriptions.length, 1)
  assert.equal(usdSim.currentMonthlyCents, 2000)
  assert.equal(usdSim.selectedMonthlySavingsCents, 2000)
  assert.equal(usdSim.potentialAnnualizedSavingsCents, 24000)
})
