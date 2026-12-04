import type { CategorySpendPoint, SpendTrendPoint } from '@/components/charts'
import { DEFAULT_CURRENCY, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import type {
  AffordabilityLevel,
  HealthClassification,
  ImportanceLevel,
  Subscription,
  SubscriptionEvaluation,
  SubscriptionSummary,
  UsageFrequency,
} from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

export interface AdvisorRecommendation {
  id: string
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  estimatedAnnualSavingsCents: number
  categoryLabel: string
}

export interface EvaluationFactorsInput {
  usageFrequency: UsageFrequency
  importance: ImportanceLevel
  satisfaction: number
  affordability: AffordabilityLevel
}

export interface EvaluationFactorBreakdown {
  label: string
  valueLabel: string
  points: number
  maxPoints: number
}

const USAGE_POINTS: Record<UsageFrequency, number> = {
  daily: 35,
  weekly: 28,
  monthly: 18,
  rarely: 8,
  unused: 0,
}

const IMPORTANCE_POINTS: Record<ImportanceLevel, number> = {
  high: 25,
  medium: 16,
  low: 6,
}

const AFFORDABILITY_POINTS: Record<AffordabilityLevel, number> = {
  comfortable: 15,
  moderate: 9,
  tight: 3,
}

export function classifyHealthScore(score: number): HealthClassification {
  if (score >= 75) return 'High Value'
  if (score >= 55) return 'Good Value'
  if (score >= 35) return 'Review Recommended'
  return 'Low Value'
}

export function getEvaluationBreakdown(
  factors: EvaluationFactorsInput,
): EvaluationFactorBreakdown[] {
  const safeRating = Math.min(5, Math.max(1, Math.round(factors.satisfaction || 3)))
  return [
    {
      label: 'Usage frequency',
      valueLabel: factors.usageFrequency,
      points: USAGE_POINTS[factors.usageFrequency] ?? 18,
      maxPoints: 35,
    },
    {
      label: 'Importance',
      valueLabel: factors.importance,
      points: IMPORTANCE_POINTS[factors.importance] ?? 16,
      maxPoints: 25,
    },
    {
      label: 'Satisfaction',
      valueLabel: `${safeRating}/5`,
      points: safeRating * 5,
      maxPoints: 25,
    },
    {
      label: 'Affordability',
      valueLabel: factors.affordability,
      points: AFFORDABILITY_POINTS[factors.affordability] ?? 9,
      maxPoints: 15,
    },
  ]
}

export function computeHealthEvaluation(
  factors: EvaluationFactorsInput,
): SubscriptionEvaluation {
  const breakdown = getEvaluationBreakdown(factors)
  const score = Math.min(
    100,
    Math.max(
      0,
      breakdown.reduce((sum, item) => sum + item.points, 0),
    ),
  )
  const classification = classifyHealthScore(score)

  let rationale = ''
  let suggestedAction = ''

  if (classification === 'High Value') {
    rationale = `Strong alignment between ${factors.usageFrequency} usage, ${factors.importance} priority, and comfortable fit.`
    suggestedAction = 'Keep active; consider annual billing if paid monthly.'
  } else if (classification === 'Good Value') {
    rationale = `Solid ongoing utility based on your ${factors.usageFrequency} usage and satisfaction rating.`
    suggestedAction = 'Retain and monitor at next renewal window.'
  } else if (classification === 'Review Recommended') {
    rationale = `Moderate-to-low efficiency driven by ${factors.usageFrequency} usage or ${factors.affordability} affordability.`
    suggestedAction = 'Test removing in Savings Simulator or switch to a lighter tier.'
  } else {
    rationale = `Low return on spend (${factors.usageFrequency} usage, ${factors.importance} importance).`
    suggestedAction = 'Consider pausing or canceling before the next charge.'
  }

  return {
    usageFrequency: factors.usageFrequency,
    importance: factors.importance,
    satisfaction: Math.min(5, Math.max(1, Math.round(factors.satisfaction || 3))),
    affordability: factors.affordability,
    score,
    classification,
    rationale,
    suggestedAction,
    updatedAt: new Date().toISOString(),
  }
}

export function computeSubscriptionSummary(
  subscriptions: readonly Subscription[],
  currency = DEFAULT_CURRENCY,
): SubscriptionSummary {
  const unarchived = subscriptions.filter((sub) => !sub.archivedAt)
  const activeOrTrial = unarchived.filter(
    (sub) => sub.status === 'active' || sub.status === 'trial',
  )

  const monthlySpendCents = activeOrTrial.reduce(
    (sum, sub) => sum + normalizeToMonthlyCents(sub.amountCents, sub.billingCycle),
    0,
  )

  const annualProjectedCents = activeOrTrial.reduce(
    (sum, sub) => sum + normalizeToAnnualCents(sub.amountCents, sub.billingCycle),
    0,
  )

  const trialCount = activeOrTrial.filter((sub) => sub.status === 'trial').length

  const upcomingRenewalsCount = activeOrTrial.filter((sub) => {
    const days = daysUntilDate(sub.nextBillingDate)
    return days !== null && days >= 0 && days <= 14
  }).length

  // Potential annual savings from low/review-scored plans, or expiring trials if none are scored yet
  const potentialAnnualSavingsCents = activeOrTrial.reduce((sum, sub) => {
    const isReviewCandidate =
      sub.evaluation &&
      (sub.evaluation.classification === 'Low Value' ||
        sub.evaluation.classification === 'Review Recommended')
    if (isReviewCandidate) {
      return sum + normalizeToAnnualCents(sub.amountCents, sub.billingCycle)
    }
    if (sub.status === 'trial') {
      return sum + normalizeToAnnualCents(sub.amountCents, sub.billingCycle)
    }
    return sum
  }, 0)

  return {
    monthlySpendCents,
    annualProjectedCents,
    activeCount: activeOrTrial.length,
    trialCount,
    upcomingRenewalsCount,
    potentialAnnualSavingsCents,
    currency,
  }
}

export function computeSpendByCategory(
  subscriptions: readonly Subscription[],
): CategorySpendPoint[] {
  const totals = new Map<string, number>()

  for (const sub of subscriptions) {
    if (sub.archivedAt) continue
    if (sub.status !== 'active' && sub.status !== 'trial') continue
    const label = SUBSCRIPTION_CATEGORY_LABELS[sub.category] ?? sub.category
    const monthly = normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
    totals.set(label, (totals.get(label) ?? 0) + monthly)
  }

  return Array.from(totals.entries())
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents)
}

export function computeSpendTrajectory(
  subscriptions: readonly Subscription[],
  monthCount = 6,
): SpendTrendPoint[] {
  const activeOrTrial = subscriptions.filter(
    (sub) => !sub.archivedAt && (sub.status === 'active' || sub.status === 'trial'),
  )
  if (activeOrTrial.length === 0) return []

  const now = new Date()
  const months: SpendTrendPoint[] = []

  for (let offset = 0; offset < monthCount; offset++) {
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1))
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(
      target,
    )

    const projectedCents = activeOrTrial.reduce((sum, sub) => {
      if (sub.billingCycle === 'monthly') return sum + sub.amountCents
      if (sub.billingCycle === 'weekly') return sum + Math.round((sub.amountCents * 52) / 12)
      if (sub.billingCycle === 'quarterly') {
        const nextDate = new Date(sub.nextBillingDate)
        const monthDiff =
          (target.getUTCFullYear() - nextDate.getUTCFullYear()) * 12 +
          (target.getUTCMonth() - nextDate.getUTCMonth())
        return monthDiff >= 0 && monthDiff % 3 === 0 ? sum + sub.amountCents : sum
      }
      if (sub.billingCycle === 'half_yearly') {
        const nextDate = new Date(sub.nextBillingDate)
        const monthDiff =
          (target.getUTCFullYear() - nextDate.getUTCFullYear()) * 12 +
          (target.getUTCMonth() - nextDate.getUTCMonth())
        return monthDiff >= 0 && monthDiff % 6 === 0 ? sum + sub.amountCents : sum
      }
      if (sub.billingCycle === 'annual') {
        const nextDate = new Date(sub.nextBillingDate)
        return target.getUTCMonth() === nextDate.getUTCMonth() ? sum + sub.amountCents : sum
      }
      return sum
    }, 0)

    months.push({ period: label, amountCents: projectedCents })
  }

  return months
}

export function generateAdvisorRecommendations(
  subscriptions: readonly Subscription[],
): AdvisorRecommendation[] {
  const activeOrTrial = subscriptions.filter(
    (sub) => !sub.archivedAt && (sub.status === 'active' || sub.status === 'trial'),
  )
  if (activeOrTrial.length === 0) return []

  const recommendations: AdvisorRecommendation[] = []

  // 1. Low-value & review-recommended subscriptions from Value Engine
  for (const sub of activeOrTrial) {
    if (
      sub.evaluation &&
      (sub.evaluation.classification === 'Low Value' ||
        sub.evaluation.classification === 'Review Recommended')
    ) {
      recommendations.push({
        id: `health-${sub.id}`,
        severity: sub.evaluation.classification === 'Low Value' ? 'high' : 'medium',
        title: `${sub.evaluation.classification}: ${sub.name} (${sub.evaluation.score}/100)`,
        description: `${sub.evaluation.rationale} ${sub.evaluation.suggestedAction}`,
        estimatedAnnualSavingsCents: normalizeToAnnualCents(sub.amountCents, sub.billingCycle),
        categoryLabel: 'Value Engine',
      })
    }
  }

  // 2. Trials ending soon
  for (const sub of activeOrTrial) {
    if (sub.status === 'trial') {
      const days = daysUntilDate(sub.nextBillingDate)
      if (days !== null && days >= 0 && days <= 10) {
        recommendations.push({
          id: `trial-${sub.id}`,
          severity: 'high',
          title: `Trial converting soon: ${sub.name}`,
          description: `Trial converts in ${days} day(s) on ${formatShortDate(sub.nextBillingDate)}. Review usage before automatic billing begins.`,
          estimatedAnnualSavingsCents: normalizeToAnnualCents(sub.amountCents, sub.billingCycle),
          categoryLabel: 'Trial Alert',
        })
      }
    }
  }

  // 3. Category overlaps
  const byCategory = new Map<string, Subscription[]>()
  for (const sub of activeOrTrial) {
    const group = byCategory.get(sub.category) ?? []
    group.push(sub)
    byCategory.set(sub.category, group)
  }

  for (const [category, group] of byCategory.entries()) {
    if (group.length > 1) {
      const sorted = [...group].sort((a, b) => b.amountCents - a.amountCents)
      const smallest = sorted[sorted.length - 1]
      if (smallest) {
        recommendations.push({
          id: `overlap-${category}`,
          severity: 'medium',
          title: `Multiple plans in ${SUBSCRIPTION_CATEGORY_LABELS[smallest.category]}`,
          description: `You have ${group.length} active plans (${group.map((g) => g.name).join(', ')}). Consolidating could reduce overlap.`,
          estimatedAnnualSavingsCents: normalizeToAnnualCents(
            smallest.amountCents,
            smallest.billingCycle,
          ),
          categoryLabel: 'Redundancy',
        })
      }
    }
  }

  // 4. Monthly-to-annual candidates
  for (const sub of activeOrTrial) {
    if (sub.billingCycle === 'monthly' && sub.amountCents >= 1500) {
      recommendations.push({
        id: `annual-${sub.id}`,
        severity: 'low',
        title: `Annual switch candidate: ${sub.name}`,
        description: `Switching ${sub.name} from monthly to annual billing typically saves ~15% over 12 months.`,
        estimatedAnnualSavingsCents: Math.round(sub.amountCents * 12 * 0.15),
        categoryLabel: 'Billing Cadence',
      })
    }
  }

  return recommendations
}

export interface AdvisorAnswer {
  headline: string
  summary: string
  bullets: string[]
}

/**
 * Deterministic subscription intelligence responder using only the user's stored ledger.
 */
export function answerAdvisorQuery(
  rawQuery: string,
  subscriptions: readonly Subscription[],
  defaultCurrency = DEFAULT_CURRENCY,
): AdvisorAnswer {
  const activeSubs = subscriptions.filter(
    (s) => !s.archivedAt && (s.status === 'active' || s.status === 'trial'),
  )
  const summary = computeSubscriptionSummary(subscriptions, defaultCurrency)

  if (activeSubs.length === 0) {
    return {
      headline: 'Your subscription ledger is empty',
      summary:
        'Add your recurring services in Subscriptions so I can analyze monthly spend, renewals, category totals, and value scores from your real records.',
      bullets: ['No active or trial subscriptions found in your workspace.'],
    }
  }

  const q = rawQuery.trim().toLowerCase()

  // Category-wise spending
  if (q.includes('category') || q.includes('group') || q.includes('breakdown')) {
    const categories = computeSpendByCategory(activeSubs)
    return {
      headline: 'Category-wise Monthly Breakdown',
      summary: `Your ${activeSubs.length} active plan(s) span ${categories.length} category group(s), totaling ${formatCurrencyFromCents(summary.monthlySpendCents, defaultCurrency)}/mo.`,
      bullets: categories.map(
        (cat) =>
          `${cat.category}: ${formatCurrencyFromCents(cat.amountCents, defaultCurrency)}/mo`,
      ),
    }
  }

  // Upcoming renewals
  if (q.includes('renewal') || q.includes('next') || q.includes('coming') || q.includes('due')) {
    const upcoming = [...activeSubs]
      .map((s) => ({ sub: s, days: daysUntilDate(s.nextBillingDate) }))
      .filter((item) => item.days !== null && item.days >= 0)
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
      .slice(0, 5)

    return {
      headline: 'Next Upcoming Renewals',
      summary:
        upcoming.length > 0
          ? `You have ${upcoming.length} scheduled renewal(s) coming up next.`
          : 'No future renewal dates found among your active subscriptions.',
      bullets: upcoming.map(
        ({ sub, days }) =>
          `${sub.name} (${sub.status === 'trial' ? 'Trial ends' : 'Renews'} ${formatShortDate(sub.nextBillingDate)}, in ${days}d) — ${formatCurrencyFromCents(sub.amountCents, sub.currency)}`,
      ),
    }
  }

  // Most expensive
  if (q.includes('expensive') || q.includes('most') || q.includes('highest') || q.includes('top')) {
    const ranked = [...activeSubs]
      .sort(
        (a, b) =>
          normalizeToAnnualCents(b.amountCents, b.billingCycle) -
          normalizeToAnnualCents(a.amountCents, a.billingCycle),
      )
      .slice(0, 5)

    return {
      headline: 'Highest Annualized Cost Subscriptions',
      summary: `Top cost drivers across your ${activeSubs.length} active plans (normalized to annualized cost).`,
      bullets: ranked.map((sub, i) => {
        const annual = normalizeToAnnualCents(sub.amountCents, sub.billingCycle)
        const monthly = normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
        return `#${i + 1} ${sub.name}: ${formatCurrencyFromCents(annual, sub.currency)}/yr (${formatCurrencyFromCents(monthly, sub.currency)}/mo)`
      }),
    }
  }

  // Review candidates / health score
  if (q.includes('review') || q.includes('worth') || q.includes('health') || q.includes('low')) {
    const evaluatedLow = activeSubs.filter(
      (s) =>
        s.evaluation &&
        (s.evaluation.classification === 'Low Value' ||
          s.evaluation.classification === 'Review Recommended'),
    )
    const unevaluated = activeSubs.filter((s) => !s.evaluation)
    const recs = generateAdvisorRecommendations(activeSubs)

    const bullets: string[] = []
    for (const s of evaluatedLow) {
      bullets.push(
        `${s.name} — ${s.evaluation!.score}/100 (${s.evaluation!.classification}): ${s.evaluation!.suggestedAction}`,
      )
    }
    for (const rec of recs.slice(0, 4)) {
      if (!rec.id.startsWith('health-')) {
        bullets.push(`${rec.title} — ${rec.description}`)
      }
    }
    if (unevaluated.length > 0) {
      bullets.push(
        `${unevaluated.length} subscription(s) haven't been scored in the Value Engine yet (${unevaluated.slice(0, 3).map((u) => u.name).join(', ')}).`,
      )
    }

    return {
      headline: 'Subscriptions to Review',
      summary:
        evaluatedLow.length > 0
          ? `Found ${evaluatedLow.length} scored subscription(s) flagged for review plus ${recs.length} ledger observations.`
          : `No low-value scores recorded yet. Showing ${recs.length} rule-based review signal(s).`,
      bullets: bullets.length > 0 ? bullets : ['All evaluated subscriptions currently score Good or High Value.'],
    }
  }

  // Annual savings potential
  if (q.includes('save') || q.includes('saving') || q.includes('cut') || q.includes('reduce')) {
    const recs = generateAdvisorRecommendations(activeSubs)
    return {
      headline: 'Annual Savings Potential',
      summary: `Based on your Value Engine flags, expiring trials, overlaps, and monthly-to-annual billing candidates, estimated reviewable annual spend is ${formatCurrencyFromCents(summary.potentialAnnualSavingsCents, defaultCurrency)}/yr.`,
      bullets:
        recs.length > 0
          ? recs.slice(0, 5).map(
              (r) =>
                `${r.title}: up to ${formatCurrencyFromCents(r.estimatedAnnualSavingsCents, defaultCurrency)}/yr (${r.categoryLabel})`,
            )
          : [
              'Score your subscriptions in Insights -> Subscription Value Engine or test cuts in Savings Simulator to calculate custom savings.',
            ],
    }
  }

  // Default / monthly spending overview
  const topPlan = [...activeSubs].sort(
    (a, b) =>
      normalizeToMonthlyCents(b.amountCents, b.billingCycle) -
      normalizeToMonthlyCents(a.amountCents, a.billingCycle),
  )[0]

  return {
    headline: 'Monthly & Annual Spend Summary',
    summary: `Across ${activeSubs.length} active/trial subscription(s), your normalized monthly recurring spend is ${formatCurrencyFromCents(summary.monthlySpendCents, defaultCurrency)} (${formatCurrencyFromCents(summary.annualProjectedCents, defaultCurrency)} annualized).`,
    bullets: [
      `Active plans: ${summary.activeCount} (${summary.trialCount} trial${summary.trialCount === 1 ? '' : 's'})`,
      `Renewing within 14 days: ${summary.upcomingRenewalsCount}`,
      ...(topPlan
        ? [
            `Largest monthly plan: ${topPlan.name} at ${formatCurrencyFromCents(normalizeToMonthlyCents(topPlan.amountCents, topPlan.billingCycle), topPlan.currency)}/mo`,
          ]
        : []),
    ],
  }
}
