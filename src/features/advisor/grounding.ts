import type { BillingCycle } from '../../types/subscription.ts'

export interface SanitizedSubscriptionInput {
  id: string
  name: string
  category: string
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  status: 'active' | 'trial' | 'paused' | 'canceled'
  nextBillingDate: string
  trialEndsAt: string | null
  trialConvertsToPaid: boolean
  archivedAt: string | null
  // Intentionally excluded from AI payload: email, fullName, paymentMethod, notes, websiteUrl, userId
}

export interface SanitizedEvaluationInput {
  subscriptionId: string
  score: number
  classification: string
  usageFrequency: string
  importance: string
}

export interface SanitizedPriceChangeInput {
  subscriptionName: string
  previousAmountCents: number
  newAmountCents: number
  currency: string
  effectiveOn: string
}

export interface AdvisorMetricsPayload {
  asOfDate: string
  defaultCurrency: string
  monthlyBudget: number | null
  totals: {
    activeCount: number
    trialCount: number
    pausedCount: number
    canceledCount: number
    normalizedMonthlySpend: number
    projectedAnnualSpend: number
    potentialAnnualSavings: number
  }
  categoryMonthlySpend: Array<{ category: string; monthlyAmount: number; currency: string }>
  mostExpensiveSubscriptions: Array<{
    name: string
    category: string
    billingCycle: string
    monthlyEquivalent: number
    annualizedCost: number
    currency: string
    status: string
  }>
  lowHealthSubscriptions: Array<{
    name: string
    score: number
    classification: string
    usageFrequency: string
    importance: string
    monthlyEquivalent: number
    currency: string
  }>
  upcomingRenewals: Array<{
    name: string
    date: string
    daysUntil: number
    amount: number
    currency: string
    status: string
  }>
  expiringTrials: Array<{
    name: string
    expirationDate: string
    daysRemaining: number
    confirmedConversionAmount: number | null
    currency: string
  }>
  recentPriceChanges: Array<{
    name: string
    previousAmount: number
    newAmount: number
    currency: string
    effectiveOn: string
  }>
}

function toUnits(cents: number): number {
  return Math.round((cents / 100) * 100) / 100
}

function normalizeMonthlyCents(amountCents: number, cycle: BillingCycle): number {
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

function normalizeAnnualCents(amountCents: number, cycle: BillingCycle): number {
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
    case 'annual':
      return safe
    case 'one_time':
      return safe
  }
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime()
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.round((b - a) / 86_400_000)
}

/**
 * Computes deterministic, privacy-safe subscription metrics strictly from user-scoped records.
 * Never includes PII (emails, full names, card labels, notes, or raw user IDs).
 */
export function buildPrivacySafeMetricsPayload(params: {
  subscriptions: readonly SanitizedSubscriptionInput[]
  evaluationsBySubId: ReadonlyMap<string, SanitizedEvaluationInput>
  priceChanges: readonly SanitizedPriceChangeInput[]
  defaultCurrency: string
  monthlyBudgetCents: number | null
  asOfDate: string
}): AdvisorMetricsPayload {
  const unarchived = params.subscriptions.filter((s) => !s.archivedAt)
  const activeOrTrial = unarchived.filter((s) => s.status === 'active' || s.status === 'trial')
  const pausedCount = unarchived.filter((s) => s.status === 'paused').length
  const canceledCount = unarchived.filter((s) => s.status === 'canceled').length

  let monthlySpendCents = 0
  let annualSpendCents = 0
  let potentialAnnualSavingsCents = 0
  const categoryTotals = new Map<string, number>()

  for (const sub of activeOrTrial) {
    const monthlyCents = normalizeMonthlyCents(sub.amountCents, sub.billingCycle)
    const annualCents = normalizeAnnualCents(sub.amountCents, sub.billingCycle)
    monthlySpendCents += monthlyCents
    annualSpendCents += annualCents

    categoryTotals.set(sub.category, (categoryTotals.get(sub.category) ?? 0) + monthlyCents)

    const evalEntry = params.evaluationsBySubId.get(sub.id)
    if (
      (evalEntry && (evalEntry.classification === 'Low Value' || evalEntry.classification === 'Review')) ||
      sub.status === 'trial'
    ) {
      potentialAnnualSavingsCents += annualCents
    }
  }

  const mostExpensiveSubscriptions = [...activeOrTrial]
    .sort(
      (a, b) =>
        normalizeAnnualCents(b.amountCents, b.billingCycle) -
        normalizeAnnualCents(a.amountCents, a.billingCycle),
    )
    .slice(0, 6)
    .map((sub) => ({
      name: sub.name,
      category: sub.category,
      billingCycle: sub.billingCycle,
      monthlyEquivalent: toUnits(normalizeMonthlyCents(sub.amountCents, sub.billingCycle)),
      annualizedCost: toUnits(normalizeAnnualCents(sub.amountCents, sub.billingCycle)),
      currency: sub.currency,
      status: sub.status,
    }))

  const lowHealthSubscriptions = activeOrTrial
    .map((sub) => ({ sub, ev: params.evaluationsBySubId.get(sub.id) }))
    .filter((item): item is { sub: SanitizedSubscriptionInput; ev: SanitizedEvaluationInput } =>
      Boolean(item.ev && item.ev.score < 60),
    )
    .sort((a, b) => a.ev.score - b.ev.score)
    .map(({ sub, ev }) => ({
      name: sub.name,
      score: ev.score,
      classification: ev.classification,
      usageFrequency: ev.usageFrequency,
      importance: ev.importance,
      monthlyEquivalent: toUnits(normalizeMonthlyCents(sub.amountCents, sub.billingCycle)),
      currency: sub.currency,
    }))

  const upcomingRenewals = activeOrTrial
    .filter((sub) => sub.status === 'active')
    .map((sub) => ({
      name: sub.name,
      date: sub.nextBillingDate.slice(0, 10),
      daysUntil: daysBetween(params.asOfDate, sub.nextBillingDate),
      amount: toUnits(sub.amountCents),
      currency: sub.currency,
      status: sub.status,
    }))
    .filter((item) => item.daysUntil >= 0)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 8)

  const expiringTrials = activeOrTrial
    .filter((sub) => sub.status === 'trial')
    .map((sub) => {
      const exp = (sub.trialEndsAt ?? sub.nextBillingDate).slice(0, 10)
      return {
        name: sub.name,
        expirationDate: exp,
        daysRemaining: daysBetween(params.asOfDate, exp),
        confirmedConversionAmount:
          sub.trialConvertsToPaid && sub.amountCents > 0 ? toUnits(sub.amountCents) : null,
        currency: sub.currency,
      }
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining)

  return {
    asOfDate: params.asOfDate,
    defaultCurrency: params.defaultCurrency,
    monthlyBudget: params.monthlyBudgetCents !== null ? toUnits(params.monthlyBudgetCents) : null,
    totals: {
      activeCount: activeOrTrial.length,
      trialCount: expiringTrials.length,
      pausedCount,
      canceledCount,
      normalizedMonthlySpend: toUnits(monthlySpendCents),
      projectedAnnualSpend: toUnits(annualSpendCents),
      potentialAnnualSavings: toUnits(potentialAnnualSavingsCents),
    },
    categoryMonthlySpend: Array.from(categoryTotals.entries())
      .map(([category, cents]) => ({
        category,
        monthlyAmount: toUnits(cents),
        currency: params.defaultCurrency,
      }))
      .sort((a, b) => b.monthlyAmount - a.monthlyAmount),
    mostExpensiveSubscriptions,
    lowHealthSubscriptions,
    upcomingRenewals,
    expiringTrials,
    recentPriceChanges: params.priceChanges.slice(0, 10).map((pc) => ({
      name: pc.subscriptionName,
      previousAmount: toUnits(pc.previousAmountCents),
      newAmount: toUnits(pc.newAmountCents),
      currency: pc.currency,
      effectiveOn: pc.effectiveOn,
    })),
  }
}

export interface ValidatedAdvisorRequest {
  question: string
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
}

export function validateAdvisorRequest(raw: unknown):
  | { ok: true; data: ValidatedAdvisorRequest }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid request body.' }
  }
  const obj = raw as Record<string, unknown>
  const question = typeof obj.question === 'string' ? obj.question.trim() : ''

  if (!question) {
    return { ok: false, error: 'Question cannot be empty.' }
  }
  if (question.length > 600) {
    return { ok: false, error: 'Keep your question under 600 characters.' }
  }

  const historyRaw = Array.isArray(obj.conversationHistory) ? obj.conversationHistory : []
  const conversationHistory: ValidatedAdvisorRequest['conversationHistory'] = []

  for (const item of historyRaw.slice(-6)) {
    if (!item || typeof item !== 'object') continue
    const turn = item as Record<string, unknown>
    const role = turn.role === 'assistant' ? 'assistant' : turn.role === 'user' ? 'user' : null
    const content = typeof turn.content === 'string' ? turn.content.trim().slice(0, 800) : ''
    if (role && content) {
      conversationHistory.push({ role, content })
    }
  }

  return {
    ok: true,
    data: { question, conversationHistory },
  }
}

export function evaluateSlidingRateLimit(
  recentTimestampsMs: readonly number[],
  nowMs: number,
  maxRequests = 12,
  windowMs = 60_000,
): { allowed: boolean; remaining: number; retryAfterSeconds: number; activeTimestamps: number[] } {
  const cutoff = nowMs - windowMs
  const activeTimestamps = recentTimestampsMs.filter((t) => t > cutoff)

  if (activeTimestamps.length >= maxRequests) {
    const oldest = activeTimestamps[0] ?? nowMs
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000))
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      activeTimestamps,
    }
  }

  const updated = [...activeTimestamps, nowMs]
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - updated.length),
    retryAfterSeconds: 0,
    activeTimestamps: updated,
  }
}
