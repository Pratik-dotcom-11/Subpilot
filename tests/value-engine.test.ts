import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifyHealthScore,
  computeAffordabilityScore,
  computeValueEvaluation,
  NEUTRAL_BUDGET_AFFORDABILITY_SCORE,
  normalizeImportanceLevel,
  normalizeSatisfactionLevel,
  normalizeUsageFrequency,
} from '../src/features/value-engine/scoring.ts'

test('classifyHealthScore follows exact classification boundaries', () => {
  assert.equal(classifyHealthScore(100), 'High Value')
  assert.equal(classifyHealthScore(80), 'High Value')
  assert.equal(classifyHealthScore(79), 'Good Value')
  assert.equal(classifyHealthScore(60), 'Good Value')
  assert.equal(classifyHealthScore(59), 'Review')
  assert.equal(classifyHealthScore(40), 'Review')
  assert.equal(classifyHealthScore(39), 'Low Value')
  assert.equal(classifyHealthScore(0), 'Low Value')
})

test('missing optional budget is treated neutrally without penalizing score', () => {
  const noBudget = computeAffordabilityScore(59900, null)
  assert.equal(noBudget.score, NEUTRAL_BUDGET_AFFORDABILITY_SCORE)
  assert.equal(noBudget.budgetSharePercent, null)

  const zeroBudget = computeAffordabilityScore(59900, 0)
  assert.equal(zeroBudget.score, NEUTRAL_BUDGET_AFFORDABILITY_SCORE)
})

test('affordability scales deterministically against optional monthly budget', () => {
  const lightweight = computeAffordabilityScore(20000, 500000) // 4% of budget
  assert.equal(lightweight.score, 100)
  assert.equal(lightweight.budgetSharePercent, 4)

  const moderate = computeAffordabilityScore(150000, 500000) // 30% of budget
  assert.equal(moderate.score, 55)

  const heavy = computeAffordabilityScore(350000, 500000) // 70% of budget
  assert.equal(heavy.score, 0)
})

test('weighted scoring reproduces high-value Spotify example and low-value example', () => {
  const spotify = computeValueEvaluation({
    usageFrequency: 'several_times_a_week',
    importance: 'essential',
    satisfaction: 'satisfied',
    monthlyCostCents: 11900,
    monthlyBudgetCents: null,
  })
  // 85*0.40 (34) + 100*0.25 (25) + 75*0.20 (15) + 70*0.15 (10.5) = 84.5 -> 85
  assert.equal(spotify.score, 85)
  assert.equal(spotify.classification, 'High Value')
  assert.equal(spotify.rationale, 'Frequently used and considered important.')

  const unusedPlan = computeValueEvaluation({
    usageFrequency: 'rarely',
    importance: 'not_important',
    satisfaction: 'neutral',
    monthlyCostCents: 199900,
    monthlyBudgetCents: 500000, // ~40% of budget -> affordability ~36
  })
  assert.ok(unusedPlan.score < 40)
  assert.equal(unusedPlan.classification, 'Low Value')
  assert.equal(unusedPlan.rationale, 'Rarely used and reported as unimportant.')
  assert.ok(unusedPlan.insights.includes('You may want to review this subscription.'))
  assert.ok(unusedPlan.insights.includes('Your usage is relatively low.'))
  assert.ok(unusedPlan.insights.includes('Consider comparing its value against its cost.'))
})

test('legacy factor values normalize safely without crashing', () => {
  assert.equal(normalizeUsageFrequency('unused'), 'never')
  assert.equal(normalizeImportanceLevel('high'), 'essential')
  assert.equal(normalizeImportanceLevel('medium'), 'important')
  assert.equal(normalizeImportanceLevel('low'), 'not_important')
  assert.equal(normalizeSatisfactionLevel(5), 'very_satisfied')
  assert.equal(normalizeSatisfactionLevel(3), 'neutral')
  assert.equal(normalizeSatisfactionLevel(1), 'unsatisfied')
})
