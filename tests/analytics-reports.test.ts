import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMonthlySubscriptionReport,
  computeActualRecordedExpenses,
  computeBillingFrequencyDistribution,
  computeHealthDistribution,
  computeSpendingByProvider,
  computeSubscriptionCountTimeline,
  resolveDateRange,
  serializeMonthlyReportToCsv,
} from '../src/features/analytics/reports.ts'
import type { PriceHistoryEntry, Subscription } from '../src/types/subscription.ts'

function makeSub(id: string, overrides: Partial<Subscription> = {}): Subscription {
  return {
    id,
    userId: 'user-1',
    name: `Plan ${id}`,
    vendor: null,
    category: 'software',
    amountCents: 50000,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-15',
    startedAt: '2026-06-01',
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
    createdAt: '2026-06-01T00:00:00Z',
    updatedAt: '2026-06-01T00:00:00Z',
    ...overrides,
  }
}

test('resolves all 5 date range presets cleanly including custom range', () => {
  const r30 = resolveDateRange('30d', '2026-12-05')
  assert.equal(r30.startIso, '2026-11-06')
  assert.equal(r30.endIso, '2026-12-05')

  const r3m = resolveDateRange('3m', '2026-12-05')
  assert.equal(r3m.startIso, '2026-09-05')

  const rCustom = resolveDateRange('custom', '2026-12-05', '2026-01-01', '2026-06-30')
  assert.equal(rCustom.startIso, '2026-01-01')
  assert.equal(rCustom.endIso, '2026-06-30')
})

test('computes provider, billing frequency, health distribution, and count timeline', () => {
  const subs: Subscription[] = [
    makeSub('1', { name: 'Netflix', vendor: 'Netflix', amountCents: 64900, billingCycle: 'monthly' }),
    makeSub('2', {
      name: 'Figma',
      vendor: 'Figma Inc',
      amountCents: 120000,
      billingCycle: 'annual',
      evaluation: {
        usageFrequency: 'daily',
        importance: 'essential',
        satisfaction: 'very_satisfied',
        monthlyCostCents: 10000,
        annualizedCostCents: 120000,
        monthlyBudgetCents: null,
        score: 96,
        classification: 'High Value',
        rationale: 'High usage',
        insights: [],
        suggestedAction: 'Keep',
        breakdown: [],
        affordabilityNote: '',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    }),
  ]

  const providers = computeSpendingByProvider(subs)
  assert.equal(providers[0]?.provider, 'Netflix')
  assert.equal(providers[0]?.monthlyCents, 64900)

  const freq = computeBillingFrequencyDistribution(subs)
  assert.equal(freq.length, 2)

  const health = computeHealthDistribution(subs)
  assert.equal(health.find((h) => h.tier === 'High Value')?.count, 1)
  assert.equal(health.find((h) => h.tier === 'Unrated')?.count, 1)

  const range = resolveDateRange('6m', '2026-12-05')
  const timeline = computeSubscriptionCountTimeline(subs, range)
  assert.equal(timeline.length, 6)
  assert.equal(timeline[timeline.length - 1]?.activeCount, 2)
})

test('buildMonthlySubscriptionReport & CSV export enforce strict authenticated user scoping', () => {
  const ownSub = makeSub('own-1', { userId: 'user-1', name: '=FormulaTest', amountCents: 19900 })
  const otherUserSub = makeSub('other-1', { userId: 'user-2', name: 'OtherSecret', amountCents: 99900 })

  const history: PriceHistoryEntry[] = [
    {
      id: 'ph-1',
      subscriptionId: 'own-1',
      subscriptionName: '=FormulaTest',
      previousAmountCents: 14900,
      newAmountCents: 19900,
      currency: 'INR',
      effectiveOn: '2026-11-15',
      createdAt: '2026-11-15T00:00:00Z',
    },
  ]

  const range = resolveDateRange('30d', '2026-12-05')
  const actualStats = computeActualRecordedExpenses(
    [
      {
        id: 'r1',
        subscriptionId: 'own-1',
        billedOn: '2026-11-20',
        amountCents: 19900,
        currency: 'INR',
        status: 'paid',
      },
      {
        id: 'r2',
        subscriptionId: 'own-1',
        billedOn: '2026-12-20',
        amountCents: 19900,
        currency: 'INR',
        status: 'scheduled',
      },
    ],
    range,
    'INR',
  )
  assert.equal(actualStats.totalCents, 19900)
  assert.equal(actualStats.count, 1)

  const report = buildMonthlySubscriptionReport({
    subscriptions: [ownSub, otherUserSub],
    priceHistory: history,
    renewalRecords: [
      {
        id: 'r1',
        subscriptionId: 'own-1',
        billedOn: '2026-11-20',
        amountCents: 19900,
        currency: 'INR',
        status: 'paid',
      },
    ],
    authenticatedUserId: 'user-1',
    currency: 'INR',
    todayIso: '2026-12-05',
    range,
    categoryLabels: { software: 'Software' },
  })

  assert.equal(report.activeSubscriptionsCount, 1)
  assert.equal(report.totalMonthlyExpensesCents, 19900)
  assert.equal(report.annualizedRecurringExpensesCents, 19900 * 12)
  assert.equal(report.actualRecordedExpensesCents, 19900)
  assert.equal(report.recordedPriceChanges.length, 1)

  const csv = serializeMonthlyReportToCsv(report, 'user-1')
  assert.equal(csv.includes('OtherSecret'), false)
  assert.equal(csv.includes("'=FormulaTest"), true)
  assert.throws(() => serializeMonthlyReportToCsv(report, 'wrong-user'))
})
