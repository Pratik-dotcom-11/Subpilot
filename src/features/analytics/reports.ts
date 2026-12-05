import { addDaysIso, addMonthsPreservingAnchor, daysBetweenIsoDates } from '../calendar/schedule.ts'
import { calculatePriceChangeMetrics, formatSignedPercentage } from '../price-intelligence/calculations.ts'
import type {
  BillingCycle,
  HealthClassification,
  PriceHistoryEntry,
  Subscription,
} from '../../types/subscription.ts'

export type DateRangePreset = '30d' | '3m' | '6m' | '12m' | 'custom'

export interface AnalyticsDateRange {
  preset: DateRangePreset
  startIso: string
  endIso: string
  label: string
}

export interface RecordedRenewalItem {
  id: string
  subscriptionId: string
  billedOn: string
  amountCents: number
  currency: string
  status: 'scheduled' | 'paid' | 'skipped' | 'failed'
}

export interface ProviderSpendPoint {
  provider: string
  monthlyCents: number
  annualizedCents: number
  planCount: number
}

export interface FrequencyDistributionPoint {
  cycle: BillingCycle
  label: string
  count: number
  monthlyCents: number
}

export interface SubscriptionCountPoint {
  period: string
  periodIso: string
  activeCount: number
  addedCount: number
}

export interface HealthDistributionPoint {
  tier: HealthClassification | 'Unrated'
  count: number
}

export interface MonthlySubscriptionReport {
  generatedAtIso: string
  reportPeriodLabel: string
  currency: string
  authenticatedUserId: string
  actualRecordedExpensesCents: number
  actualPaidRecordsCount: number
  totalMonthlyExpensesCents: number
  annualizedRecurringExpensesCents: number
  activeSubscriptionsCount: number
  trialSubscriptionsCount: number
  potentialMonthlySavingsCents: number
  potentialAnnualSavingsCents: number
  categoryBreakdown: Array<{ category: string; monthlyCents: number; annualizedCents: number; sharePercent: number }>
  upcomingRenewals: Array<{
    name: string
    dateIso: string
    daysUntil: number
    amountCents: number
    billingCycle: string
    status: string
  }>
  healthSummary: {
    evaluatedCount: number
    averageScore: number | null
    distribution: HealthDistributionPoint[]
  }
  recordedPriceChanges: Array<{
    subscriptionName: string
    effectiveOn: string
    previousAmountCents: number
    newAmountCents: number
    differenceCents: number
    percentageLabel: string
  }>
}

const CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-yearly',
  annual: 'Yearly',
  one_time: 'One-time',
}

function getMonthlyCents(amountCents: number, cycle: BillingCycle): number {
  const safe = Math.max(0, Math.round(Number.isFinite(amountCents) ? amountCents : 0))
  switch (cycle) {
    case 'weekly':
      return Math.round((safe * 52) / 12)
    case 'monthly':
      return safe
    case 'quarterly':
      return Math.round(safe / 3)
    case 'half_yearly':
      return Math.round(safe / 6)
    case 'annual':
      return Math.round(safe / 12)
    case 'one_time':
      return 0
  }
}

function getAnnualCents(amountCents: number, cycle: BillingCycle): number {
  const safe = Math.max(0, Math.round(Number.isFinite(amountCents) ? amountCents : 0))
  switch (cycle) {
    case 'weekly':
      return safe * 52
    case 'monthly':
      return safe * 12
    case 'quarterly':
      return safe * 4
    case 'half_yearly':
      return safe * 2
    default:
      return safe
  }
}

export function resolveDateRange(
  preset: DateRangePreset,
  todayIso: string,
  customStartIso?: string,
  customEndIso?: string,
): AnalyticsDateRange {
  if (preset === 'custom' && customStartIso && customEndIso && customStartIso <= customEndIso) {
    return {
      preset: 'custom',
      startIso: customStartIso,
      endIso: customEndIso,
      label: `${customStartIso} to ${customEndIso}`,
    }
  }

  switch (preset) {
    case '30d':
      return {
        preset: '30d',
        startIso: addDaysIso(todayIso, -29) ?? todayIso,
        endIso: todayIso,
        label: 'Last 30 days',
      }
    case '3m':
      return {
        preset: '3m',
        startIso: addMonthsPreservingAnchor(todayIso, -3) ?? todayIso,
        endIso: todayIso,
        label: 'Last 3 months',
      }
    case '6m':
      return {
        preset: '6m',
        startIso: addMonthsPreservingAnchor(todayIso, -6) ?? todayIso,
        endIso: todayIso,
        label: 'Last 6 months',
      }
    case '12m':
    default:
      return {
        preset: preset === 'custom' ? '6m' : '12m',
        startIso: addMonthsPreservingAnchor(todayIso, -12) ?? todayIso,
        endIso: todayIso,
        label: preset === 'custom' ? 'Last 6 months' : 'Last 12 months',
      }
  }
}

export function computeSpendingByProvider(
  subscriptions: readonly Subscription[],
): ProviderSpendPoint[] {
  const map = new Map<string, ProviderSpendPoint>()

  for (const sub of subscriptions) {
    if (sub.archivedAt || (sub.status !== 'active' && sub.status !== 'trial')) continue
    const provider = sub.vendor?.trim() || sub.name
    const monthlyCents = getMonthlyCents(sub.amountCents, sub.billingCycle)
    const annualizedCents = getAnnualCents(sub.amountCents, sub.billingCycle)
    const existing = map.get(provider)
    if (existing) {
      existing.monthlyCents += monthlyCents
      existing.annualizedCents += annualizedCents
      existing.planCount += 1
    } else {
      map.set(provider, {
        provider,
        monthlyCents,
        annualizedCents,
        planCount: 1,
      })
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.monthlyCents - a.monthlyCents)
    .slice(0, 8)
}

export function computeBillingFrequencyDistribution(
  subscriptions: readonly Subscription[],
): FrequencyDistributionPoint[] {
  const counts = new Map<BillingCycle, { count: number; monthlyCents: number }>()

  for (const sub of subscriptions) {
    if (sub.archivedAt || (sub.status !== 'active' && sub.status !== 'trial')) continue
    const current = counts.get(sub.billingCycle) ?? { count: 0, monthlyCents: 0 }
    current.count += 1
    current.monthlyCents += getMonthlyCents(sub.amountCents, sub.billingCycle)
    counts.set(sub.billingCycle, current)
  }

  return Array.from(counts.entries())
    .map(([cycle, stats]) => ({
      cycle,
      label: CYCLE_LABELS[cycle] ?? cycle,
      count: stats.count,
      monthlyCents: stats.monthlyCents,
    }))
    .sort((a, b) => b.count - a.count)
}

export function computeSubscriptionCountTimeline(
  subscriptions: readonly Subscription[],
  range: AnalyticsDateRange,
): SubscriptionCountPoint[] {
  const unarchived = subscriptions.filter((s) => !s.archivedAt)
  if (unarchived.length === 0) return []

  const totalDays = Math.max(1, (daysBetweenIsoDates(range.startIso, range.endIso) ?? 30) + 1)
  const bucketCount = totalDays <= 45 ? 6 : totalDays <= 100 ? 6 : totalDays <= 200 ? 6 : 12
  const stepDays = Math.max(1, Math.floor(totalDays / bucketCount))

  const points: SubscriptionCountPoint[] = []

  for (let i = 0; i < bucketCount; i++) {
    const bucketStart =
      i === 0 ? range.startIso : (addDaysIso(range.startIso, i * stepDays) ?? range.startIso)
    const bucketEnd =
      i === bucketCount - 1
        ? range.endIso
        : (addDaysIso(range.startIso, (i + 1) * stepDays - 1) ?? range.endIso)

    let activeAtEnd = 0
    let addedInBucket = 0

    for (const sub of unarchived) {
      const startIso = (sub.startedAt ?? sub.createdAt).slice(0, 10)
      const canceledIso = sub.canceledAt ? sub.canceledAt.slice(0, 10) : null

      if (startIso <= bucketEnd && (!canceledIso || canceledIso > bucketEnd)) {
        activeAtEnd += 1
      }
      if (startIso >= bucketStart && startIso <= bucketEnd) {
        addedInBucket += 1
      }
    }

    const parsedEnd = new Date(`${bucketEnd}T00:00:00Z`)
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: totalDays <= 100 ? 'numeric' : undefined,
      timeZone: 'UTC',
    }).format(parsedEnd)

    points.push({
      period: label,
      periodIso: bucketEnd,
      activeCount: activeAtEnd,
      addedCount: addedInBucket,
    })
  }

  return points
}

export function computeHealthDistribution(
  subscriptions: readonly Subscription[],
): HealthDistributionPoint[] {
  const active = subscriptions.filter(
    (s) => !s.archivedAt && (s.status === 'active' || s.status === 'trial'),
  )
  const counts: Record<HealthClassification | 'Unrated', number> = {
    'High Value': 0,
    'Good Value': 0,
    Review: 0,
    'Low Value': 0,
    Unrated: 0,
  }

  for (const sub of active) {
    if (!sub.evaluation) {
      counts.Unrated += 1
    } else {
      counts[sub.evaluation.classification] += 1
    }
  }

  return (['High Value', 'Good Value', 'Review', 'Low Value', 'Unrated'] as const).map(
    (tier) => ({
      tier,
      count: counts[tier],
    }),
  )
}

export function filterPriceChangesInRange(
  entries: readonly PriceHistoryEntry[],
  range: AnalyticsDateRange,
): PriceHistoryEntry[] {
  return entries.filter(
    (entry) => entry.effectiveOn >= range.startIso && entry.effectiveOn <= range.endIso,
  )
}

export function computeActualRecordedExpenses(
  renewalRecords: readonly RecordedRenewalItem[],
  range: AnalyticsDateRange,
  currencyFilter?: string,
): { totalCents: number; count: number } {
  let totalCents = 0
  let count = 0
  for (const rec of renewalRecords) {
    if (rec.status !== 'paid') continue
    if (rec.billedOn < range.startIso || rec.billedOn > range.endIso) continue
    if (currencyFilter && rec.currency !== currencyFilter) continue
    totalCents += rec.amountCents
    count += 1
  }
  return { totalCents, count }
}

/**
 * Generates an authenticated-user-scoped Monthly Subscription Report.
 * Filters strictly to records matching `authenticatedUserId` so no external or mismatched user data is included.
 */
export function buildMonthlySubscriptionReport(params: {
  subscriptions: readonly Subscription[]
  priceHistory: readonly PriceHistoryEntry[]
  renewalRecords: readonly RecordedRenewalItem[]
  authenticatedUserId: string
  currency: string
  todayIso: string
  range: AnalyticsDateRange
  categoryLabels: Readonly<Record<string, string>>
}): MonthlySubscriptionReport {
  const userSubs = params.subscriptions.filter(
    (sub) => !sub.archivedAt && sub.userId === params.authenticatedUserId,
  )
  const userSubIds = new Set(userSubs.map((s) => s.id))
  const currencyScoped = userSubs.filter((s) => s.currency === params.currency)
  const scopedSubs = currencyScoped.length > 0 ? currencyScoped : userSubs
  const activeSubs = scopedSubs.filter((s) => s.status === 'active' || s.status === 'trial')

  let totalMonthlyExpensesCents = 0
  let annualizedRecurringExpensesCents = 0
  let potentialAnnualSavingsCents = 0
  let potentialMonthlySavingsCents = 0
  const categoryMap = new Map<string, { monthlyCents: number; annualizedCents: number }>()

  for (const sub of activeSubs) {
    const monthly = getMonthlyCents(sub.amountCents, sub.billingCycle)
    const annual = getAnnualCents(sub.amountCents, sub.billingCycle)
    totalMonthlyExpensesCents += monthly
    annualizedRecurringExpensesCents += annual

    const catLabel = params.categoryLabels[sub.category] ?? sub.category
    const catStats = categoryMap.get(catLabel) ?? { monthlyCents: 0, annualizedCents: 0 }
    catStats.monthlyCents += monthly
    catStats.annualizedCents += annual
    categoryMap.set(catLabel, catStats)

    const isSavingsCandidate =
      (sub.evaluation &&
        (sub.evaluation.classification === 'Low Value' ||
          sub.evaluation.classification === 'Review')) ||
      sub.status === 'trial'
    if (isSavingsCandidate) {
      potentialMonthlySavingsCents += monthly
      potentialAnnualSavingsCents += annual
    }
  }

  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      monthlyCents: stats.monthlyCents,
      annualizedCents: stats.annualizedCents,
      sharePercent:
        totalMonthlyExpensesCents > 0
          ? Math.round((stats.monthlyCents / totalMonthlyExpensesCents) * 100)
          : 0,
    }))
    .sort((a, b) => b.monthlyCents - a.monthlyCents)

  const upcomingRenewals = activeSubs
    .map((sub) => ({
      name: sub.name,
      dateIso: sub.nextBillingDate.slice(0, 10),
      daysUntil: daysBetweenIsoDates(params.todayIso, sub.nextBillingDate) ?? 0,
      amountCents: sub.amountCents,
      billingCycle: CYCLE_LABELS[sub.billingCycle] ?? sub.billingCycle,
      status: sub.status,
    }))
    .filter((item) => item.daysUntil >= 0 && item.daysUntil <= 30)
    .sort((a, b) => a.daysUntil - b.daysUntil)

  const evaluated = activeSubs.filter((s) => Boolean(s.evaluation))
  const averageScore =
    evaluated.length > 0
      ? Math.round(
          evaluated.reduce((sum, s) => sum + (s.evaluation?.score ?? 0), 0) / evaluated.length,
        )
      : null

  const scopedHistory = filterPriceChangesInRange(
    params.priceHistory.filter((entry) => userSubIds.has(entry.subscriptionId)),
    params.range,
  )

  const recordedPriceChanges = scopedHistory.map((entry) => {
    const metrics = calculatePriceChangeMetrics(entry.previousAmountCents, entry.newAmountCents)
    return {
      subscriptionName: entry.subscriptionName,
      effectiveOn: entry.effectiveOn,
      previousAmountCents: metrics.previousAmountCents,
      newAmountCents: metrics.newAmountCents,
      differenceCents: metrics.differenceCents,
      percentageLabel: formatSignedPercentage(metrics.percentageDifference),
    }
  })

  const actualStats = computeActualRecordedExpenses(
    params.renewalRecords,
    params.range,
    params.currency,
  )

  return {
    generatedAtIso: new Date().toISOString(),
    reportPeriodLabel: params.range.label,
    currency: params.currency,
    authenticatedUserId: params.authenticatedUserId,
    actualRecordedExpensesCents: actualStats.totalCents,
    actualPaidRecordsCount: actualStats.count,
    totalMonthlyExpensesCents,
    annualizedRecurringExpensesCents,
    activeSubscriptionsCount: activeSubs.length,
    trialSubscriptionsCount: activeSubs.filter((s) => s.status === 'trial').length,
    potentialMonthlySavingsCents,
    potentialAnnualSavingsCents,
    categoryBreakdown,
    upcomingRenewals,
    healthSummary: {
      evaluatedCount: evaluated.length,
      averageScore,
      distribution: computeHealthDistribution(scopedSubs),
    },
    recordedPriceChanges,
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value)
  // Guard against spreadsheet formula injection (=, +, -, @, tab, CR, leading whitespace)
  const neutralized = /^(\s*[=+\-@]|[\t\r])/.test(str) ? `'${str}` : str
  return `"${neutralized.replace(/"/g, '""')}"`
}

function centsToDecimal(cents: number): string {
  return (cents / 100).toFixed(2)
}

/**
 * Serializes a verified authenticated-user report into RFC-4180 CSV.
 * Refuses export unless `authenticatedUserId` matches the report owner.
 */
export function serializeMonthlyReportToCsv(
  report: MonthlySubscriptionReport,
  authenticatedUserId: string,
): string {
  if (!authenticatedUserId || report.authenticatedUserId !== authenticatedUserId) {
    throw new Error('Cannot export report: authenticated user mismatch.')
  }

  const lines: string[] = []
  const row = (cells: Array<string | number | null | undefined>) => {
    lines.push(cells.map(escapeCsvCell).join(','))
  }

  row(['Subpilot Monthly Subscription Report'])
  row(['Generated At', report.generatedAtIso])
  row(['Selected Range', report.reportPeriodLabel])
  row(['Currency', report.currency])
  lines.push('')

  row(['SECTION: SUMMARY METRICS', 'Amount / Count', 'Notes'])
  row([
    'Actual Recorded Paid Expenses (Range)',
    centsToDecimal(report.actualRecordedExpensesCents),
    `${report.actualPaidRecordsCount} recorded paid renewal(s)`,
  ])
  row([
    'Projected Monthly Recurring Expenses',
    centsToDecimal(report.totalMonthlyExpensesCents),
    'Normalized active & trial monthly equivalent (projected)',
  ])
  row([
    'Projected Annualized Recurring Expenses',
    centsToDecimal(report.annualizedRecurringExpensesCents),
    'Calculated annual projection (not money already spent)',
  ])
  row(['Active Subscriptions', report.activeSubscriptionsCount, `${report.trialSubscriptionsCount} trial(s)`])
  row([
    'Potential Monthly Savings',
    centsToDecimal(report.potentialMonthlySavingsCents),
    'From Review/Low Value plans and trials',
  ])
  row(['Potential Annual Savings', centsToDecimal(report.potentialAnnualSavingsCents), 'Annualized savings estimate'])
  row([
    'Average Health Score',
    report.healthSummary.averageScore !== null ? `${report.healthSummary.averageScore}/100` : 'Not rated',
    `${report.healthSummary.evaluatedCount} evaluated plan(s)`,
  ])
  lines.push('')

  row(['SECTION: CATEGORY BREAKDOWN', 'Monthly Equivalent', 'Annualized Projection', 'Share %'])
  if (report.categoryBreakdown.length === 0) {
    row(['No categorized expenses', '0.00', '0.00', '0%'])
  } else {
    for (const cat of report.categoryBreakdown) {
      row([
        cat.category,
        centsToDecimal(cat.monthlyCents),
        centsToDecimal(cat.annualizedCents),
        `${cat.sharePercent}%`,
      ])
    }
  }
  lines.push('')

  row(['SECTION: UPCOMING RENEWALS (30 DAYS)', 'Date', 'Days Remaining', 'Amount', 'Billing Frequency', 'Status'])
  if (report.upcomingRenewals.length === 0) {
    row(['No renewals due in next 30 days', '', '', '', '', ''])
  } else {
    for (const r of report.upcomingRenewals) {
      row([r.name, r.dateIso, r.daysUntil, centsToDecimal(r.amountCents), r.billingCycle, r.status])
    }
  }
  lines.push('')

  row(['SECTION: SUBSCRIPTION HEALTH SUMMARY', 'Plan Count'])
  for (const h of report.healthSummary.distribution) {
    row([h.tier, h.count])
  }
  lines.push('')

  row(['SECTION: RECORDED PRICE CHANGES', 'Effective Date', 'Previous Price', 'New Price', 'Difference', 'Percentage'])
  if (report.recordedPriceChanges.length === 0) {
    row(['No price changes recorded in selected range', '', '', '', '', ''])
  } else {
    for (const pc of report.recordedPriceChanges) {
      row([
        pc.subscriptionName,
        pc.effectiveOn,
        centsToDecimal(pc.previousAmountCents),
        centsToDecimal(pc.newAmountCents),
        centsToDecimal(pc.differenceCents),
        pc.percentageLabel,
      ])
    }
  }

  return lines.join('\r\n')
}
