import type { CategorySpendPoint, SpendTrendPoint } from '@/components/charts'
import { DEFAULT_CURRENCY, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import type { Subscription, SubscriptionSummary } from '@/types'
import { normalizeToAnnualCents, normalizeToMonthlyCents } from '@/utils/currency'
import { daysUntilDate } from '@/utils/date'

export interface AdvisorRecommendation {
  id: string
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  estimatedAnnualSavingsCents: number
  categoryLabel: string
}

/**
 * Pure domain intelligence helpers for subscription spend calculations.
 */
export function computeSubscriptionSummary(
  subscriptions: readonly Subscription[],
  currency = DEFAULT_CURRENCY,
): SubscriptionSummary {
  const activeOrTrial = subscriptions.filter(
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

  const upcomingRenewalsCount = activeOrTrial.filter((sub) => {
    const days = daysUntilDate(sub.nextBillingDate)
    return days !== null && days >= 0 && days <= 14
  }).length

  return {
    monthlySpendCents,
    annualProjectedCents,
    activeCount: activeOrTrial.length,
    upcomingRenewalsCount,
    currency,
  }
}

export function computeSpendByCategory(
  subscriptions: readonly Subscription[],
): CategorySpendPoint[] {
  const totals = new Map<string, number>()

  for (const sub of subscriptions) {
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
): SpendTrendPoint[] {
  const activeOrTrial = subscriptions.filter(
    (sub) => sub.status === 'active' || sub.status === 'trial',
  )
  if (activeOrTrial.length === 0) return []

  const now = new Date()
  const months: SpendTrendPoint[] = []

  for (let offset = 0; offset < 6; offset++) {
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
    (sub) => sub.status === 'active' || sub.status === 'trial',
  )
  if (activeOrTrial.length === 0) return []

  const recommendations: AdvisorRecommendation[] = []

  // 1. Trials ending soon
  for (const sub of activeOrTrial) {
    if (sub.status === 'trial') {
      const days = daysUntilDate(sub.nextBillingDate)
      if (days !== null && days >= 0 && days <= 10) {
        recommendations.push({
          id: `trial-${sub.id}`,
          severity: 'high',
          title: `Trial converting soon: ${sub.name}`,
          description: `Trial converts in ${days} day(s). Review usage before automatic billing begins.`,
          estimatedAnnualSavingsCents: normalizeToAnnualCents(sub.amountCents, sub.billingCycle),
          categoryLabel: 'Trial Alert',
        })
      }
    }
  }

  // 2. Category overlaps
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

  // 3. Monthly-to-annual billing candidates (assume ~15% typical annual discount)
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
