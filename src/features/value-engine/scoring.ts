import type {
  HealthClassification,
  ImportanceLevel,
  SatisfactionLevel,
  SubscriptionEvaluation,
  UsageFrequency,
  ValueFactorBreakdown,
} from '../../types/subscription.ts'

export interface ValueEvaluationInput {
  usageFrequency: UsageFrequency | string
  importance: ImportanceLevel | string
  satisfaction: SatisfactionLevel | number | string
  monthlyCostCents: number
  annualizedCostCents?: number
  monthlyBudgetCents?: number | null
  updatedAt?: string
}

export const VALUE_ENGINE_WEIGHTS = {
  usage: 0.4,
  importance: 0.25,
  satisfaction: 0.2,
  affordability: 0.15,
} as const

export const USAGE_SCORE_MAP: Record<UsageFrequency, number> = {
  daily: 100,
  several_times_a_week: 85,
  weekly: 65,
  monthly: 40,
  rarely: 20,
  never: 0,
}

export const IMPORTANCE_SCORE_MAP: Record<ImportanceLevel, number> = {
  essential: 100,
  important: 75,
  optional: 40,
  not_important: 0,
}

export const SATISFACTION_SCORE_MAP: Record<SatisfactionLevel, number> = {
  very_satisfied: 100,
  satisfied: 75,
  neutral: 50,
  unsatisfied: 0,
}

/**
 * Missing optional budget defaults to 70/100 so users without a configured budget
 * are treated neutrally rather than penalized.
 */
export const NEUTRAL_BUDGET_AFFORDABILITY_SCORE = 70

const USAGE_LABELS: Record<UsageFrequency, string> = {
  daily: 'Daily',
  several_times_a_week: 'Several times a week',
  weekly: 'Weekly',
  monthly: 'Monthly',
  rarely: 'Rarely',
  never: 'Never',
}

const IMPORTANCE_LABELS: Record<ImportanceLevel, string> = {
  essential: 'Essential',
  important: 'Important',
  optional: 'Optional',
  not_important: 'Not important',
}

const SATISFACTION_LABELS: Record<SatisfactionLevel, string> = {
  very_satisfied: 'Very satisfied',
  satisfied: 'Satisfied',
  neutral: 'Neutral',
  unsatisfied: 'Unsatisfied',
}

export function normalizeUsageFrequency(raw: UsageFrequency | string | null | undefined): UsageFrequency {
  switch (raw) {
    case 'daily':
    case 'several_times_a_week':
    case 'weekly':
    case 'monthly':
    case 'rarely':
    case 'never':
      return raw
    case 'unused':
      return 'never'
    default:
      return 'weekly'
  }
}

export function normalizeImportanceLevel(raw: ImportanceLevel | string | null | undefined): ImportanceLevel {
  switch (raw) {
    case 'essential':
    case 'important':
    case 'optional':
    case 'not_important':
      return raw
    case 'high':
      return 'essential'
    case 'medium':
      return 'important'
    case 'low':
      return 'not_important'
    default:
      return 'important'
  }
}

export function normalizeSatisfactionLevel(
  raw: SatisfactionLevel | number | string | null | undefined,
): SatisfactionLevel {
  if (typeof raw === 'number') {
    if (raw >= 5) return 'very_satisfied'
    if (raw >= 4) return 'satisfied'
    if (raw >= 3) return 'neutral'
    return 'unsatisfied'
  }

  switch (raw) {
    case 'very_satisfied':
    case 'satisfied':
    case 'neutral':
    case 'unsatisfied':
      return raw
    case '5':
      return 'very_satisfied'
    case '4':
      return 'satisfied'
    case '3':
      return 'neutral'
    case '2':
    case '1':
      return 'unsatisfied'
    default:
      return 'satisfied'
  }
}

export function satisfactionToLegacyRating(level: SatisfactionLevel): number {
  switch (level) {
    case 'very_satisfied':
      return 5
    case 'satisfied':
      return 4
    case 'neutral':
      return 3
    case 'unsatisfied':
      return 1
  }
}

/**
 * Classifies a 0..100 Value Engine score using exact deterministic bands:
 * 80–100: High Value
 * 60–79: Good Value
 * 40–59: Review
 * 0–39: Low Value
 */
export function classifyHealthScore(score: number): HealthClassification {
  const safe = Math.max(0, Math.min(100, Math.round(score)))
  if (safe >= 80) return 'High Value'
  if (safe >= 60) return 'Good Value'
  if (safe >= 40) return 'Review'
  return 'Low Value'
}

export interface AffordabilityComputation {
  score: number
  budgetSharePercent: number | null
  valueLabel: string
  detail: string
  formulaNote: string
}

/**
 * Deterministic affordability calculation:
 * - Missing/unset budget -> Neutral score of 70/100 (does not penalize the user).
 * - Zero cost -> 100/100.
 * - With positive budget: computes percentage share = (monthlyCost / monthlyBudget) * 100.
 *   <= 5% of monthly budget scores 100; scales linearly down to 0 at >= 60% of budget.
 */
export function computeAffordabilityScore(
  monthlyCostCents: number,
  monthlyBudgetCents?: number | null,
): AffordabilityComputation {
  const safeCostCents = Math.max(0, Math.round(Number.isFinite(monthlyCostCents) ? monthlyCostCents : 0))
  const hasBudget =
    typeof monthlyBudgetCents === 'number' &&
    Number.isFinite(monthlyBudgetCents) &&
    monthlyBudgetCents > 0

  if (!hasBudget) {
    return {
      score: NEUTRAL_BUDGET_AFFORDABILITY_SCORE,
      budgetSharePercent: null,
      valueLabel: 'Neutral (no budget set)',
      detail: 'No monthly budget configured, so affordability stays neutral (70/100).',
      formulaNote:
        'Missing optional budget is treated neutrally at 70/100 so incomplete profile data never penalizes your score.',
    }
  }

  if (safeCostCents === 0) {
    return {
      score: 100,
      budgetSharePercent: 0,
      valueLabel: '0% of monthly budget',
      detail: 'No recurring monthly charge against your configured budget.',
      formulaNote:
        'Normalized from monthly cost divided by your optional monthly budget (<=5% = 100, scaling linearly to 0 at >=60%).',
    }
  }

  const sharePercent = (safeCostCents / monthlyBudgetCents) * 100
  const roundedShare = Math.round(sharePercent * 10) / 10
  const rawScore =
    sharePercent <= 5 ? 100 : Math.round(100 - ((sharePercent - 5) * 100) / 55)
  const score = Math.max(0, Math.min(100, rawScore))

  return {
    score,
    budgetSharePercent: roundedShare,
    valueLabel: `${roundedShare}% of budget`,
    detail: `Uses ${roundedShare}% of your configured monthly subscription budget.`,
    formulaNote:
      'Normalized from monthly cost divided by your optional monthly budget (<=5% = 100, scaling linearly to 0 at >=60%).',
  }
}

export function buildEvaluationBreakdown(input: ValueEvaluationInput): ValueFactorBreakdown[] {
  const usageFrequency = normalizeUsageFrequency(input.usageFrequency)
  const importance = normalizeImportanceLevel(input.importance)
  const satisfaction = normalizeSatisfactionLevel(input.satisfaction)

  const usageScore = USAGE_SCORE_MAP[usageFrequency]
  const importanceScore = IMPORTANCE_SCORE_MAP[importance]
  const satisfactionScore = SATISFACTION_SCORE_MAP[satisfaction]
  const affordability = computeAffordabilityScore(input.monthlyCostCents, input.monthlyBudgetCents)

  return [
    {
      key: 'usage',
      label: 'Usage frequency',
      weightPercent: 40,
      normalizedScore: usageScore,
      weightedPoints: Math.round(usageScore * VALUE_ENGINE_WEIGHTS.usage * 10) / 10,
      valueLabel: USAGE_LABELS[usageFrequency],
      detail: `Self-reported ${USAGE_LABELS[usageFrequency].toLowerCase()} usage (40% weight).`,
    },
    {
      key: 'importance',
      label: 'Perceived importance',
      weightPercent: 25,
      normalizedScore: importanceScore,
      weightedPoints: Math.round(importanceScore * VALUE_ENGINE_WEIGHTS.importance * 10) / 10,
      valueLabel: IMPORTANCE_LABELS[importance],
      detail: `Marked as ${IMPORTANCE_LABELS[importance].toLowerCase()} in your workflow (25% weight).`,
    },
    {
      key: 'satisfaction',
      label: 'Satisfaction',
      weightPercent: 20,
      normalizedScore: satisfactionScore,
      weightedPoints: Math.round(satisfactionScore * VALUE_ENGINE_WEIGHTS.satisfaction * 10) / 10,
      valueLabel: SATISFACTION_LABELS[satisfaction],
      detail: `Reported as ${SATISFACTION_LABELS[satisfaction].toLowerCase()} (20% weight).`,
    },
    {
      key: 'affordability',
      label: 'Affordability vs budget',
      weightPercent: 15,
      normalizedScore: affordability.score,
      weightedPoints: Math.round(affordability.score * VALUE_ENGINE_WEIGHTS.affordability * 10) / 10,
      valueLabel: affordability.valueLabel,
      detail: affordability.detail,
    },
  ]
}

function buildValueRationale(
  usage: UsageFrequency,
  importance: ImportanceLevel,
  satisfaction: SatisfactionLevel,
  affordability: AffordabilityComputation,
  classification: HealthClassification,
): string {
  const highUsage = usage === 'daily' || usage === 'several_times_a_week'
  const lowUsage = usage === 'rarely' || usage === 'never'
  const highImportance = importance === 'essential' || importance === 'important'
  const lowImportance = importance === 'not_important'

  if (highUsage && highImportance && satisfaction !== 'unsatisfied') {
    return 'Frequently used and considered important.'
  }

  if (lowUsage && lowImportance) {
    return 'Rarely used and reported as unimportant.'
  }

  if (usage === 'never') {
    return 'Reported as never used despite ongoing recurring charges.'
  }

  if (lowUsage) {
    return importance === 'optional'
      ? 'Used infrequently and marked as optional relative to its recurring cost.'
      : 'Low reported usage frequency compared with your other active services.'
  }

  if (satisfaction === 'unsatisfied') {
    return 'Reported dissatisfaction reduces overall perceived value even with active billing.'
  }

  if (affordability.budgetSharePercent !== null && affordability.score < 45) {
    return `Accounts for ${affordability.budgetSharePercent}% of your monthly budget relative to moderate usage.`
  }

  if (classification === 'High Value' || classification === 'Good Value') {
    return `Balanced ${USAGE_LABELS[usage].toLowerCase()} usage, ${IMPORTANCE_LABELS[importance].toLowerCase()} priority, and ${SATISFACTION_LABELS[satisfaction].toLowerCase()} experience.`
  }

  return `Mixed signals across ${USAGE_LABELS[usage].toLowerCase()} usage and ${IMPORTANCE_LABELS[importance].toLowerCase()} priority.`
}

function buildValueInsights(
  usage: UsageFrequency,
  importance: ImportanceLevel,
  satisfaction: SatisfactionLevel,
  affordability: AffordabilityComputation,
  classification: HealthClassification,
): string[] {
  const suggestions: string[] = []

  if (classification === 'Review' || classification === 'Low Value') {
    suggestions.push('You may want to review this subscription.')
  }

  if (usage === 'rarely' || usage === 'never' || usage === 'monthly') {
    suggestions.push('Your usage is relatively low.')
  }

  if (importance === 'not_important' || importance === 'optional') {
    suggestions.push('Consider comparing its value against its cost.')
  }

  if (satisfaction === 'unsatisfied' || satisfaction === 'neutral') {
    suggestions.push('Check whether a lower tier or alternative better fits what you need.')
  }

  if (affordability.budgetSharePercent !== null && affordability.budgetSharePercent >= 20) {
    suggestions.push(
      `This plan represents ${affordability.budgetSharePercent}% of your monthly subscription budget.`,
    )
  } else if (affordability.budgetSharePercent === null) {
    suggestions.push(
      'Add an optional monthly subscription budget in Settings if you want cost-share weighting included.',
    )
  }

  if (suggestions.length === 0) {
    suggestions.push('Your self-reported usage and satisfaction align well with its monthly cost.')
    suggestions.push('Revisit this evaluation anytime your routine or pricing changes.')
  }

  return suggestions
}

function buildSuggestedAction(classification: HealthClassification): string {
  switch (classification) {
    case 'High Value':
      return 'Strong fit based on your inputs — keep tracking renewals normally.'
    case 'Good Value':
      return 'Solid value overall; re-evaluate if your usage drops or pricing rises.'
    case 'Review':
      return 'Review before the next renewal or test excluding it in Savings Simulator.'
    case 'Low Value':
      return 'Strong candidate to pause or cancel directly with the provider if no longer needed.'
  }
}

export function computeValueEvaluation(input: ValueEvaluationInput): SubscriptionEvaluation {
  const usageFrequency = normalizeUsageFrequency(input.usageFrequency)
  const importance = normalizeImportanceLevel(input.importance)
  const satisfaction = normalizeSatisfactionLevel(input.satisfaction)
  const safeMonthlyCostCents = Math.max(
    0,
    Math.round(Number.isFinite(input.monthlyCostCents) ? input.monthlyCostCents : 0),
  )
  const safeAnnualizedCostCents = Math.max(
    0,
    Math.round(
      input.annualizedCostCents !== undefined && Number.isFinite(input.annualizedCostCents)
        ? input.annualizedCostCents
        : safeMonthlyCostCents * 12,
    ),
  )
  const safeBudgetCents =
    typeof input.monthlyBudgetCents === 'number' &&
    Number.isFinite(input.monthlyBudgetCents) &&
    input.monthlyBudgetCents > 0
      ? Math.round(input.monthlyBudgetCents)
      : null

  const affordability = computeAffordabilityScore(safeMonthlyCostCents, safeBudgetCents)
  const breakdown = buildEvaluationBreakdown({
    usageFrequency,
    importance,
    satisfaction,
    monthlyCostCents: safeMonthlyCostCents,
    annualizedCostCents: safeAnnualizedCostCents,
    monthlyBudgetCents: safeBudgetCents,
  })

  const rawWeightedSum =
    breakdown[0]!.normalizedScore * VALUE_ENGINE_WEIGHTS.usage +
    breakdown[1]!.normalizedScore * VALUE_ENGINE_WEIGHTS.importance +
    breakdown[2]!.normalizedScore * VALUE_ENGINE_WEIGHTS.satisfaction +
    breakdown[3]!.normalizedScore * VALUE_ENGINE_WEIGHTS.affordability

  const score = Math.max(0, Math.min(100, Math.round(rawWeightedSum)))
  const classification = classifyHealthScore(score)
  const rationale = buildValueRationale(
    usageFrequency,
    importance,
    satisfaction,
    affordability,
    classification,
  )
  const insights = buildValueInsights(
    usageFrequency,
    importance,
    satisfaction,
    affordability,
    classification,
  )

  return {
    usageFrequency,
    importance,
    satisfaction,
    monthlyCostCents: safeMonthlyCostCents,
    annualizedCostCents: safeAnnualizedCostCents,
    monthlyBudgetCents: safeBudgetCents,
    score,
    classification,
    rationale,
    insights,
    suggestedAction: buildSuggestedAction(classification),
    breakdown,
    affordabilityNote: affordability.formulaNote,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  }
}
