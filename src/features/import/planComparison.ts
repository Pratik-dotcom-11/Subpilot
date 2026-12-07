import type { BillingCycle, ServicePlanRecord, Subscription } from '@/types'
import { normalizeToMonthlyCents } from '../../utils/currency.ts'

export type RegionCode = ServicePlanRecord['regionCode']

export interface PlanBaseline {
  id?: string | null
  planName: string | null
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  features: readonly string[]
  tierRank?: number
  pricingUnavailable?: boolean
}

export interface PlanComparisonResult {
  candidate: ServicePlanRecord
  monthlyBaselineCents: number
  monthlyCandidateCents: number | null
  monthlyDiffCents: number | null
  monthlyDiffPercent: number | null
  currencyMismatch: boolean
  addedFeatures: string[]
  removedFeatures: string[]
  changeDirection: 'current' | 'upgrade' | 'downgrade' | 'lateral' | 'unavailable'
}

export interface IdentifiedPlanMatch {
  matchedPlan: ServicePlanRecord | null
  confidence: 'exact' | 'inferred' | 'unmatched'
  reason: string
}

export function detectDefaultUserRegion(
  defaultCurrency?: string,
  timezone?: string,
): RegionCode {
  if (defaultCurrency === 'INR' || timezone === 'Asia/Kolkata' || timezone === 'Asia/Calcutta') {
    return 'IN'
  }
  switch (defaultCurrency) {
    case 'USD':
      return 'US'
    case 'GBP':
      return 'GB'
    case 'EUR':
      return 'EU'
    case 'CAD':
      return 'CA'
    case 'AUD':
      return 'AU'
    default:
      return 'IN'
  }
}

export function sortPlansWithRegionPriority(
  plans: readonly ServicePlanRecord[],
  preferredRegion: RegionCode = 'IN',
): ServicePlanRecord[] {
  return [...plans].sort((a, b) => {
    const aPreferred = a.regionCode === preferredRegion ? 0 : 1
    const bPreferred = b.regionCode === preferredRegion ? 0 : 1
    if (aPreferred !== bPreferred) return aPreferred - bPreferred

    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    if (a.pricingUnavailable !== b.pricingUnavailable) return a.pricingUnavailable ? 1 : -1

    if (a.tierRank !== b.tierRank) return a.tierRank - b.tierRank
    return a.priceCents - b.priceCents
  })
}

export function identifyMatchingPlan(
  servicePlans: readonly ServicePlanRecord[],
  criteria: {
    planId?: string | null
    planName?: string | null
    amountCents?: number | null
    currency?: string | null
    billingCycle?: BillingCycle | null
  },
): IdentifiedPlanMatch {
  const activePlans = servicePlans.filter((p) => p.isActive)
  if (activePlans.length === 0) {
    return {
      matchedPlan: null,
      confidence: 'unmatched',
      reason: 'No verified catalogue plans exist for this service yet. Please confirm details manually.',
    }
  }

  if (criteria.planId) {
    const byId = activePlans.find((p) => p.id === criteria.planId)
    if (byId) {
      return {
        matchedPlan: byId,
        confidence: 'exact',
        reason: `Linked directly to verified catalogue plan "${byId.planName}".`,
      }
    }
  }

  if (criteria.planName?.trim()) {
    const targetName = criteria.planName.trim().toLowerCase()
    const exactName = activePlans.find(
      (p) =>
        p.planName.toLowerCase() === targetName ||
        p.planSlug.toLowerCase() === targetName,
    )
    if (exactName) {
      return {
        matchedPlan: exactName,
        confidence: 'exact',
        reason: `Matched plan name "${exactName.planName}" (${exactName.regionCode}).`,
      }
    }
    const partialName = activePlans.find(
      (p) =>
        p.planName.toLowerCase().includes(targetName) ||
        targetName.includes(p.planName.toLowerCase()),
    )
    if (partialName) {
      return {
        matchedPlan: partialName,
        confidence: 'inferred',
        reason: `Inferred plan "${partialName.planName}" from detected tier name.`,
      }
    }
  }

  if (
    typeof criteria.amountCents === 'number' &&
    criteria.amountCents > 0 &&
    criteria.currency
  ) {
    const priceMatch = activePlans.find(
      (p) =>
        !p.pricingUnavailable &&
        p.currency === criteria.currency &&
        p.priceCents === criteria.amountCents &&
        (!criteria.billingCycle || p.billingCycle === criteria.billingCycle),
    )
    if (priceMatch) {
      return {
        matchedPlan: priceMatch,
        confidence: 'inferred',
        reason: `Matched verified ${priceMatch.currency} price & billing frequency for "${priceMatch.planName}".`,
      }
    }
  }

  return {
    matchedPlan: null,
    confidence: 'unmatched',
    reason: 'Could not reliably identify the exact plan from email or subscription records. Please confirm your plan below.',
  }
}

export function buildBaselineFromSubscription(
  subscription: Pick<Subscription, 'planId' | 'planName' | 'amountCents' | 'currency' | 'billingCycle'>,
  plans: readonly ServicePlanRecord[],
): PlanBaseline {
  const matched = subscription.planId ? plans.find((p) => p.id === subscription.planId) : undefined
  if (matched) {
    return {
      id: matched.id,
      planName: matched.planName,
      amountCents: matched.priceCents,
      currency: matched.currency,
      billingCycle: matched.billingCycle,
      features: matched.features,
      tierRank: matched.tierRank,
      pricingUnavailable: matched.pricingUnavailable,
    }
  }
  return {
    id: null,
    planName: subscription.planName || 'Current Subscription',
    amountCents: subscription.amountCents,
    currency: subscription.currency,
    billingCycle: subscription.billingCycle,
    features: [],
  }
}

export function comparePlanWithBaseline(
  baseline: PlanBaseline,
  candidate: ServicePlanRecord,
): PlanComparisonResult {
  const monthlyBaselineCents = normalizeToMonthlyCents(baseline.amountCents, baseline.billingCycle)

  if (candidate.pricingUnavailable) {
    return {
      candidate,
      monthlyBaselineCents,
      monthlyCandidateCents: null,
      monthlyDiffCents: null,
      monthlyDiffPercent: null,
      currencyMismatch: false,
      addedFeatures: candidate.features.filter((f) => !baseline.features.includes(f)),
      removedFeatures: baseline.features.filter((f) => !candidate.features.includes(f)),
      changeDirection: 'unavailable',
    }
  }

  const monthlyCandidateCents = normalizeToMonthlyCents(candidate.priceCents, candidate.billingCycle)
  const currencyMismatch = baseline.currency !== candidate.currency
  const monthlyDiffCents = currencyMismatch ? null : monthlyCandidateCents - monthlyBaselineCents
  const monthlyDiffPercent =
    !currencyMismatch && monthlyBaselineCents > 0 && monthlyDiffCents !== null
      ? Math.round((monthlyDiffCents / monthlyBaselineCents) * 1000) / 10
      : null

  const addedFeatures = candidate.features.filter(
    (f) => !baseline.features.some((bf) => bf.toLowerCase() === f.toLowerCase()),
  )
  const removedFeatures = baseline.features.filter(
    (bf) => !candidate.features.some((f) => f.toLowerCase() === bf.toLowerCase()),
  )

  let changeDirection: PlanComparisonResult['changeDirection'] = 'lateral'
  if (baseline.id && baseline.id === candidate.id) {
    changeDirection = 'current'
  } else if (typeof baseline.tierRank === 'number' && baseline.tierRank !== candidate.tierRank) {
    changeDirection = candidate.tierRank > baseline.tierRank ? 'upgrade' : 'downgrade'
  } else if (monthlyDiffCents !== null && monthlyDiffCents !== 0) {
    changeDirection = monthlyDiffCents > 0 ? 'upgrade' : 'downgrade'
  }

  return {
    candidate,
    monthlyBaselineCents,
    monthlyCandidateCents,
    monthlyDiffCents,
    monthlyDiffPercent,
    currencyMismatch,
    addedFeatures,
    removedFeatures,
    changeDirection,
  }
}
