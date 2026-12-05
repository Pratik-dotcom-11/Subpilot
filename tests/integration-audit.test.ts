import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMonthlySubscriptionReport,
  resolveDateRange,
  serializeMonthlyReportToCsv,
} from '../src/features/analytics/reports.ts'
import { projectCalendarEvents, getTrialCountdownEntries } from '../src/features/calendar/schedule.ts'
import { calculatePriceChangeMetrics } from '../src/features/price-intelligence/calculations.ts'
import { buildSubscriptionsExportCsv } from '../src/features/settings/helpers.ts'
import { computeSavingsSimulation } from '../src/features/simulator/simulation.ts'
import { computeValueEvaluation } from '../src/features/value-engine/scoring.ts'
import { normalizeToAnnualCents, normalizeToMonthlyCents } from '../src/utils/currency.ts'
import { validateSubscriptionMutationInput } from '../src/utils/validation.ts'
import type { Subscription } from '../src/types/subscription.ts'

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: overrides.id ?? 'sub-1',
    userId: overrides.userId ?? 'user-a',
    name: overrides.name ?? 'Notion Plus',
    vendor: overrides.vendor ?? 'Notion',
    category: overrides.category ?? 'productivity',
    amountCents: overrides.amountCents ?? 100000,
    currency: overrides.currency ?? 'INR',
    billingCycle: overrides.billingCycle ?? 'monthly',
    status: overrides.status ?? 'active',
    nextBillingDate: overrides.nextBillingDate ?? '2026-12-20',
    startedAt: overrides.startedAt ?? '2026-01-01',
    trialEndsAt: overrides.trialEndsAt ?? null,
    trialConvertsToPaid: overrides.trialConvertsToPaid ?? false,
    canceledAt: overrides.canceledAt ?? null,
    archivedAt: overrides.archivedAt ?? null,
    paymentMethod: overrides.paymentMethod ?? 'UPI',
    autoRenew: overrides.autoRenew ?? true,
    reminderDaysBefore: overrides.reminderDaysBefore ?? 3,
    notes: overrides.notes ?? null,
    websiteUrl: overrides.websiteUrl ?? null,
    evaluation: overrides.evaluation ?? null,
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-01-01T00:00:00.000Z',
  }
}

test('validateSubscriptionMutationInput blocks negative amounts, invalid calendar dates, and inverted ranges', () => {
  assert.doesNotThrow(() => validateSubscriptionMutationInput(0, '2026-12-20', '2026-12-01'))
  assert.throws(() => validateSubscriptionMutationInput(-100, '2026-12-20', '2026-12-01'))
  assert.throws(() => validateSubscriptionMutationInput(1000, '2026-02-30', '2026-02-01'))
  assert.throws(() => validateSubscriptionMutationInput(1000, '2026-12-01', '2026-12-10'))
})

test('billing normalization & monthly report exclude canceled/archived plans across all 5 cycles', () => {
  const subs: Subscription[] = [
    makeSubscription({ id: 'w', name: 'Weekly Gym', amountCents: 12000, billingCycle: 'weekly' }),
    makeSubscription({ id: 'm', name: 'Monthly Music', amountCents: 19900, billingCycle: 'monthly' }),
    makeSubscription({ id: 'q', name: 'Quarterly Cloud', amountCents: 90000, billingCycle: 'quarterly' }),
    makeSubscription({ id: 'h', name: 'Half-Yearly Box', amountCents: 180000, billingCycle: 'half_yearly' }),
    makeSubscription({ id: 'y', name: 'Annual Suite', amountCents: 120000, billingCycle: 'annual' }),
    makeSubscription({ id: 'c', name: 'Canceled Stream', amountCents: 99900, status: 'canceled' }),
    makeSubscription({ id: 'a', name: 'Archived Tool', amountCents: 99900, archivedAt: '2026-11-01T00:00:00Z' }),
  ]

  assert.equal(normalizeToMonthlyCents(12000, 'weekly'), 52000)
  assert.equal(normalizeToMonthlyCents(19900, 'monthly'), 19900)
  assert.equal(normalizeToMonthlyCents(90000, 'quarterly'), 30000)
  assert.equal(normalizeToMonthlyCents(180000, 'half_yearly'), 30000)
  assert.equal(normalizeToMonthlyCents(120000, 'annual'), 10000)
  assert.equal(normalizeToAnnualCents(120000, 'annual'), 120000)

  const range = resolveDateRange('30d', '2026-12-05')
  const report = buildMonthlySubscriptionReport({
    subscriptions: subs,
    priceHistory: [],
    renewalRecords: [],
    authenticatedUserId: 'user-a',
    currency: 'INR',
    todayIso: '2026-12-05',
    range,
    categoryLabels: { productivity: 'Productivity' },
  })
  assert.equal(report.activeSubscriptionsCount, 5)
  assert.equal(report.totalMonthlyExpensesCents, 52000 + 19900 + 30000 + 30000 + 10000)
  assert.equal(report.annualizedRecurringExpensesCents, report.totalMonthlyExpensesCents * 12)
})

test('value engine, price increase, savings simulation, and user-scoped exports stay consistent end-to-end', () => {
  const initialEval = computeValueEvaluation({
    usageFrequency: 'rarely',
    importance: 'not_important',
    satisfaction: 'unsatisfied',
    monthlyCostCents: 14900,
    monthlyBudgetCents: 100000,
  })
  const sub = makeSubscription({
    id: 'sub-spotify',
    userId: 'user-a',
    name: 'Streaming Pro',
    amountCents: 14900,
    evaluation: initialEval,
  })
  const otherUserSub = makeSubscription({
    id: 'sub-other',
    userId: 'user-b',
    name: 'Other User Secret',
    amountCents: 50000,
  })

  const priceDelta = calculatePriceChangeMetrics(14900, 19900)
  assert.equal(priceDelta.differenceCents, 5000)
  assert.equal(priceDelta.percentageDifference, 33.56)

  const sim = computeSavingsSimulation([sub], new Set(['sub-spotify']), 'INR')
  assert.equal(sim.selectedMonthlySavingsCents, 14900)
  assert.equal(sim.potentialAnnualizedSavingsCents, 14900 * 12)
  assert.equal(sim.projectedMonthlyCents, 0)

  const csv = buildSubscriptionsExportCsv([sub, otherUserSub], 'user-a')
  assert.ok(csv.includes('Streaming Pro'))
  assert.ok(!csv.includes('Other User Secret'))

  const range = resolveDateRange('30d', '2026-12-05')
  const report = buildMonthlySubscriptionReport({
    subscriptions: [sub, otherUserSub],
    priceHistory: [],
    renewalRecords: [],
    authenticatedUserId: 'user-a',
    currency: 'INR',
    todayIso: '2026-12-05',
    range,
    categoryLabels: { productivity: 'Productivity' },
  })
  const reportCsv = serializeMonthlyReportToCsv(report, 'user-a')
  assert.ok(!reportCsv.includes('Other User Secret'))
})

test('calendar and free trial protection project trials accurately without unpaid conversion drift', () => {
  const trialSub = makeSubscription({
    id: 'trial-1',
    name: 'Figma Trial',
    status: 'trial',
    amountCents: 0,
    trialConvertsToPaid: false,
    startedAt: '2026-12-01',
    nextBillingDate: '2026-12-12',
    trialEndsAt: '2026-12-12',
    reminderDaysBefore: 3,
  })
  const events = projectCalendarEvents([trialSub], '2026-12-01', '2026-12-31', '2026-12-05')
  assert.equal(events.length, 1)
  assert.equal(events[0]?.eventType, 'trial')
  assert.equal(events[0]?.dateIso, '2026-12-12')

  const countdowns = getTrialCountdownEntries([trialSub], '2026-12-05')
  assert.equal(countdowns.length, 1)
  assert.equal(countdowns[0]?.daysRemaining, 7)
  assert.equal(countdowns[0]?.hasConfirmedPaidConversion, false)
  assert.equal(countdowns[0]?.expectedFirstPaymentCents, null)
})
