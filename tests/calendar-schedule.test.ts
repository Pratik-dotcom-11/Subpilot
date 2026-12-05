import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addMonthsPreservingAnchor,
  buildWeekCalendarCells,
  daysBetweenIsoDates,
  getTodayIsoInTimezone,
  getTrialCountdownEntries,
  isLeapYear,
  projectCalendarEvents,
} from '../src/features/calendar/schedule.ts'
import type { Subscription } from '../src/types/subscription.ts'

function makeSub(id: string, overrides: Partial<Subscription> = {}): Subscription {
  return {
    id,
    userId: 'u1',
    name: `Plan ${id}`,
    vendor: null,
    category: 'software',
    amountCents: 49900,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-15',
    startedAt: '2026-01-15',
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
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

test('handles leap years and clamps month boundaries without date drift', () => {
  assert.equal(isLeapYear(2024), true)
  assert.equal(isLeapYear(2025), false)
  assert.equal(isLeapYear(2000), true)
  assert.equal(isLeapYear(1900), false)

  // Monthly anchor on 31st clamps cleanly in Feb/Apr then restores to 31st
  const feb = addMonthsPreservingAnchor('2026-01-31', 1, 31)
  assert.equal(feb, '2026-02-28')
  const mar = addMonthsPreservingAnchor(feb!, 1, 31)
  assert.equal(mar, '2026-03-31')
  const apr = addMonthsPreservingAnchor(mar!, 1, 31)
  assert.equal(apr, '2026-04-30')

  // Yearly leap-day anchor (Feb 29, 2024 -> Feb 28 non-leap -> Feb 29, 2028)
  const y2025 = addMonthsPreservingAnchor('2024-02-29', 12, 29)
  assert.equal(y2025, '2025-02-28')
  const y2028 = addMonthsPreservingAnchor('2027-02-28', 12, 29)
  assert.equal(y2028, '2028-02-29')
})

test('uses configured user timezone for today calculation', () => {
  // 2026-12-05T20:00:00Z is Dec 6 in Asia/Kolkata (+05:30) and Dec 5 in America/Los_Angeles (-08:00)
  const instant = new Date('2026-12-05T20:00:00Z')
  assert.equal(getTodayIsoInTimezone('Asia/Kolkata', instant), '2026-12-06')
  assert.equal(getTodayIsoInTimezone('America/Los_Angeles', instant), '2026-12-05')
  assert.equal(daysBetweenIsoDates('2026-12-06', '2026-12-09'), 3)
})

test('week grid crosses year boundaries cleanly', () => {
  const cells = buildWeekCalendarCells('2026-12-31')
  assert.equal(cells.length, 7)
  assert.equal(cells[0]?.isoDate, '2026-12-27')
  assert.equal(cells[6]?.isoDate, '2027-01-02')
})

test('never assumes free trials convert into paid renewals without explicit user confirmation', () => {
  const unconfirmedTrial = makeSub('trial-1', {
    name: 'Notion AI Trial',
    status: 'trial',
    startedAt: '2026-12-01',
    trialEndsAt: '2026-12-10',
    nextBillingDate: '2026-12-10',
    amountCents: 0,
    trialConvertsToPaid: false,
    reminderDaysBefore: 7,
  })

  const confirmedTrial = makeSub('trial-2', {
    name: 'Figma Trial',
    status: 'trial',
    startedAt: '2026-12-01',
    trialEndsAt: '2026-12-10',
    nextBillingDate: '2026-12-10',
    amountCents: 120000,
    billingCycle: 'monthly',
    trialConvertsToPaid: true,
    reminderDaysBefore: 1,
  })

  const events = projectCalendarEvents(
    [unconfirmedTrial, confirmedTrial],
    '2026-12-01',
    '2027-01-31',
    '2026-12-05',
  )

  const trial1Events = events.filter((e) => e.subscription.id === 'trial-1')
  assert.equal(trial1Events.length, 1)
  assert.equal(trial1Events[0]?.eventType, 'trial')
  assert.equal(trial1Events[0]?.expectedAmountCents, null)

  const trial2Events = events.filter((e) => e.subscription.id === 'trial-2')
  assert.equal(trial2Events.length, 2) // 2026-12-10 expiration + 2027-01-10 confirmed conversion renewal
  assert.equal(trial2Events[0]?.expectedAmountCents, 120000)

  const countdowns = getTrialCountdownEntries([unconfirmedTrial, confirmedTrial], '2026-12-05')
  assert.equal(countdowns[0]?.daysRemaining, 5)
  assert.equal(countdowns[0]?.hasConfirmedPaidConversion, false)
  assert.equal(countdowns[1]?.hasConfirmedPaidConversion, true)
})
