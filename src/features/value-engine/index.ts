export {
  buildEvaluationBreakdown,
  classifyHealthScore,
  computeAffordabilityScore,
  computeValueEvaluation,
  IMPORTANCE_SCORE_MAP,
  NEUTRAL_BUDGET_AFFORDABILITY_SCORE,
  normalizeImportanceLevel,
  normalizeSatisfactionLevel,
  normalizeUsageFrequency,
  SATISFACTION_SCORE_MAP,
  satisfactionToLegacyRating,
  USAGE_SCORE_MAP,
  VALUE_ENGINE_WEIGHTS,
} from './scoring'
export type { AffordabilityComputation, ValueEvaluationInput } from './scoring'
export { ValueEngineWorkspace } from './components/ValueEngineWorkspace'
