import type { BillingCycle, Subscription } from '../../types/subscription.ts'

export type CalendarEventType = 'renewal' | 'trial' | 'payment_failed'

export interface CalendarEventItem {
  id: string
  subscription: Subscription
  dateIso: string
  eventType: CalendarEventType
  expectedAmountCents: number | null
  daysFromToday: number
  isProjectedOccurrence: boolean
}

export interface CalendarGridCell {
  isoDate: string | null
  day: number | null
}

export interface TrialCountdownEntry {
  subscription: Subscription
  startDateIso: string | null
  expirationIso: string
  daysRemaining: number
  expectedFirstPaymentCents: number | null
  hasConfirmedPaidConversion: boolean
  reminderDaysBefore: number
}

export interface UpcomingRenewalEntry {
  subscription: Subscription
  renewalIso: string
  daysRemaining: number
}

export const TRIAL_REMINDER_OPTIONS = [
  { value: 7, label: '7 days before' },
  { value: 3, label: '3 days before' },
  { value: 1, label: '1 day before' },
  { value: 0, label: 'On expiration date' },
] as const

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

export function daysInMonth(year: number, month1To12: number): number {
  switch (month1To12) {
    case 2:
      return isLeapYear(year) ? 29 : 28
    case 4:
    case 6:
    case 9:
    case 11:
      return 30
    default:
      return 31
  }
}

export function parseIsoDateParts(
  raw: string | null | undefined,
): { year: number; month: number; day: number; iso: string } | null {
  if (!raw) return null
  const datePart = raw.slice(0, 10)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart)
  if (!match) return null

  const year = Number.parseInt(match[1]!, 10)
  const month = Number.parseInt(match[2]!, 10)
  const day = Number.parseInt(match[3]!, 10)

  if (month < 1 || month > 12) return null
  const maxDay = daysInMonth(year, month)
  if (day < 1 || day > maxDay) return null

  return { year, month, day, iso: datePart }
}

export function formatIsoDateParts(year: number, month1To12: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1To12).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getTodayIsoInTimezone(timeZone = 'UTC', now = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now)
    if (parseIsoDateParts(formatted)) {
      return formatted
    }
  } catch {
    // Fallback below if invalid IANA timezone string
  }
  return now.toISOString().slice(0, 10)
}

export function daysBetweenIsoDates(fromIso: string, toIso: string): number | null {
  const from = parseIsoDateParts(fromIso)
  const to = parseIsoDateParts(toIso)
  if (!from || !to) return null
  const fromUtc = Date.UTC(from.year, from.month - 1, from.day)
  const toUtc = Date.UTC(to.year, to.month - 1, to.day)
  return Math.round((toUtc - fromUtc) / 86_400_000)
}

export function addDaysIso(isoDate: string, days: number): string | null {
  const parsed = parseIsoDateParts(isoDate)
  if (!parsed) return null
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days))
  return formatIsoDateParts(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate())
}

export function addMonthsPreservingAnchor(
  isoDate: string,
  monthsToAdd: number,
  anchorDay?: number,
): string | null {
  const parsed = parseIsoDateParts(isoDate)
  if (!parsed) return null
  const targetAnchor = anchorDay ?? parsed.day
  const totalMonths = parsed.year * 12 + (parsed.month - 1) + monthsToAdd
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12) + 1
  const clampedDay = Math.min(targetAnchor, daysInMonth(targetYear, targetMonth))
  return formatIsoDateParts(targetYear, targetMonth, clampedDay)
}

export function advanceBillingDate(
  currentIso: string,
  cycle: BillingCycle,
  anchorDay: number,
): string | null {
  switch (cycle) {
    case 'weekly':
      return addDaysIso(currentIso, 7)
    case 'monthly':
      return addMonthsPreservingAnchor(currentIso, 1, anchorDay)
    case 'quarterly':
      return addMonthsPreservingAnchor(currentIso, 3, anchorDay)
    case 'half_yearly':
      return addMonthsPreservingAnchor(currentIso, 6, anchorDay)
    case 'annual':
      return addMonthsPreservingAnchor(currentIso, 12, anchorDay)
    case 'one_time':
      return null
  }
}

export function buildMonthCalendarCells(year: number, month1To12: number): CalendarGridCell[] {
  const firstWeekday = new Date(Date.UTC(year, month1To12 - 1, 1)).getUTCDay()
  const totalDays = daysInMonth(year, month1To12)
  const cells: CalendarGridCell[] = []

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ isoDate: null, day: null })
  }
  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      isoDate: formatIsoDateParts(year, month1To12, day),
      day,
    })
  }
  return cells
}

export function buildWeekCalendarCells(anchorIso: string): CalendarGridCell[] {
  const parsed = parseIsoDateParts(anchorIso)
  if (!parsed) return []
  const weekday = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()
  const sundayIso = addDaysIso(anchorIso, -weekday)
  if (!sundayIso) return []

  const cells: CalendarGridCell[] = []
  for (let offset = 0; offset < 7; offset++) {
    const iso = addDaysIso(sundayIso, offset)
    const parts = parseIsoDateParts(iso)
    cells.push({
      isoDate: iso,
      day: parts?.day ?? null,
    })
  }
  return cells
}

export function getMonthRangeIso(year: number, month1To12: number): {
  startIso: string
  endIso: string
} {
  return {
    startIso: formatIsoDateParts(year, month1To12, 1),
    endIso: formatIsoDateParts(year, month1To12, daysInMonth(year, month1To12)),
  }
}

export function getWeekRangeIso(anchorIso: string): {
  startIso: string
  endIso: string
} {
  const cells = buildWeekCalendarCells(anchorIso)
  const first = cells[0]?.isoDate ?? anchorIso
  const last = cells[cells.length - 1]?.isoDate ?? anchorIso
  return { startIso: first, endIso: last }
}

export function projectCalendarEvents(
  subscriptions: readonly Subscription[],
  rangeStartIso: string,
  rangeEndIso: string,
  todayIso: string,
): CalendarEventItem[] {
  const events: CalendarEventItem[] = []

  for (const sub of subscriptions) {
    if (sub.archivedAt) continue

    if (sub.status === 'trial') {
      const trialEndIso = (sub.trialEndsAt ?? sub.nextBillingDate).slice(0, 10)
      if (!parseIsoDateParts(trialEndIso)) continue

      const hasExpectedPayment = sub.trialConvertsToPaid && sub.amountCents > 0
      if (trialEndIso >= rangeStartIso && trialEndIso <= rangeEndIso) {
        events.push({
          id: `${sub.id}:trial:${trialEndIso}`,
          subscription: sub,
          dateIso: trialEndIso,
          eventType: 'trial',
          expectedAmountCents: hasExpectedPayment ? sub.amountCents : null,
          daysFromToday: daysBetweenIsoDates(todayIso, trialEndIso) ?? 0,
          isProjectedOccurrence: false,
        })
      }

      // Never assume trial conversion unless user explicitly entered paid conversion info.
      if (!hasExpectedPayment || sub.billingCycle === 'one_time') continue

      const anchorParts = parseIsoDateParts(trialEndIso)
      if (!anchorParts) continue
      let cursor = advanceBillingDate(trialEndIso, sub.billingCycle, anchorParts.day)
      let guard = 0
      while (cursor && cursor <= rangeEndIso && guard < 60) {
        if (cursor >= rangeStartIso) {
          events.push({
            id: `${sub.id}:post-trial:${cursor}`,
            subscription: sub,
            dateIso: cursor,
            eventType: 'renewal',
            expectedAmountCents: sub.amountCents,
            daysFromToday: daysBetweenIsoDates(todayIso, cursor) ?? 0,
            isProjectedOccurrence: true,
          })
        }
        cursor = advanceBillingDate(cursor, sub.billingCycle, anchorParts.day)
        guard += 1
      }
      continue
    }

    if (sub.status === 'payment_failed') {
      const dueIso = sub.nextBillingDate.slice(0, 10)
      if (parseIsoDateParts(dueIso) && dueIso >= rangeStartIso && dueIso <= rangeEndIso) {
        events.push({
          id: `${sub.id}:payment_failed:${dueIso}`,
          subscription: sub,
          dateIso: dueIso,
          eventType: 'payment_failed',
          expectedAmountCents: sub.amountCents,
          daysFromToday: daysBetweenIsoDates(todayIso, dueIso) ?? 0,
          isProjectedOccurrence: false,
        })
      }
      continue
    }

    if (sub.status !== 'active') continue

    const baseIso = sub.nextBillingDate.slice(0, 10)
    const baseParts = parseIsoDateParts(baseIso)
    if (!baseParts) continue

    const anchorParts = parseIsoDateParts(sub.startedAt) ?? baseParts
    let cursor: string | null = baseIso
    let guard = 0

    while (cursor && cursor <= rangeEndIso && guard < 65) {
      if (cursor >= rangeStartIso) {
        events.push({
          id: `${sub.id}:renewal:${cursor}`,
          subscription: sub,
          dateIso: cursor,
          eventType: 'renewal',
          expectedAmountCents: sub.amountCents,
          daysFromToday: daysBetweenIsoDates(todayIso, cursor) ?? 0,
          isProjectedOccurrence: guard > 0,
        })
      }
      if (sub.billingCycle === 'one_time') break
      cursor = advanceBillingDate(cursor, sub.billingCycle, anchorParts.day)
      guard += 1
    }
  }

  return events.sort((a, b) => {
    const dateCompare = a.dateIso.localeCompare(b.dateIso)
    if (dateCompare !== 0) return dateCompare
    return a.subscription.name.localeCompare(b.subscription.name)
  })
}

export function getTrialCountdownEntries(
  subscriptions: readonly Subscription[],
  todayIso: string,
): TrialCountdownEntry[] {
  return subscriptions
    .filter((sub) => !sub.archivedAt && sub.status === 'trial')
    .map((sub) => {
      const expirationIso = (sub.trialEndsAt ?? sub.nextBillingDate).slice(0, 10)
      const daysRemaining = daysBetweenIsoDates(todayIso, expirationIso) ?? 0
      const hasConfirmedPaidConversion = sub.trialConvertsToPaid && sub.amountCents > 0
      return {
        subscription: sub,
        startDateIso: sub.startedAt ? sub.startedAt.slice(0, 10) : null,
        expirationIso,
        daysRemaining,
        expectedFirstPaymentCents: hasConfirmedPaidConversion ? sub.amountCents : null,
        hasConfirmedPaidConversion,
        reminderDaysBefore: sub.reminderDaysBefore,
      }
    })
    .sort((a, b) => a.expirationIso.localeCompare(b.expirationIso))
}

export function getUpcomingRenewalEntries(
  subscriptions: readonly Subscription[],
  todayIso: string,
): UpcomingRenewalEntry[] {
  return subscriptions
    .filter((sub) => !sub.archivedAt && sub.status === 'active')
    .map((sub) => {
      const renewalIso = sub.nextBillingDate.slice(0, 10)
      return {
        subscription: sub,
        renewalIso,
        daysRemaining: daysBetweenIsoDates(todayIso, renewalIso) ?? 0,
      }
    })
    .sort((a, b) => a.renewalIso.localeCompare(b.renewalIso))
}

export function formatReminderLeadLabel(daysBefore: number): string {
  switch (daysBefore) {
    case 0:
      return 'On expiration date'
    case 1:
      return '1 day before'
    case 3:
      return '3 days before'
    case 7:
      return '7 days before'
    default:
      return `${daysBefore} days before`
  }
}
