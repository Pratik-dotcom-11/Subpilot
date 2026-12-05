import type { BillingCycle, Subscription } from '../../types/subscription.ts'

export interface SimulatedSubscriptionItem {
  subscription: Subscription
  monthlyEquivalentCents: number
  annualSavingsCents: number
}

export interface SavingsSimulationResult {
  currency: string
  availableCurrencies: string[]
  activeSubscriptions: Subscription[]
  selectedItems: SimulatedSubscriptionItem[]
  selectedCount: number
  currentMonthlyCents: number
  currentAnnualizedCents: number
  selectedMonthlySavingsCents: number
  potentialAnnualizedSavingsCents: number
  projectedMonthlyCents: number
  projectedAnnualCents: number
  savingsPercent: number
  retentionPercent: number
}

export function getNormalizedMonthlyCents(
  amountCents: number,
  cycle: BillingCycle,
): number {
  const safeAmount = Math.max(0, Math.round(Number.isFinite(amountCents) ? amountCents : 0))
  switch (cycle) {
    case 'weekly':
      return Math.round((safeAmount * 52) / 12)
    case 'monthly':
      return safeAmount
    case 'quarterly':
      return Math.round(safeAmount / 3)
    case 'half_yearly':
      return Math.round(safeAmount / 6)
    case 'annual':
      return Math.round(safeAmount / 12)
    case 'one_time':
      return 0
  }
}

/**
 * Pure, deterministic Savings Simulator calculation.
 * Never mutates input arrays or subscription records.
 *
 * Formula:
 * - Projected monthly cost = Current monthly recurring cost - Selected monthly-equivalent costs
 * - Potential annualized savings = Selected monthly-equivalent costs * 12
 * - Projected annual cost = Projected monthly cost * 12
 */
export function computeSavingsSimulation(
  subscriptions: readonly Subscription[],
  selectedIds: ReadonlySet<string>,
  preferredCurrency = 'INR',
  selectedCurrencyOverride?: string,
): SavingsSimulationResult {
  const activeAll = subscriptions.filter(
    (sub) => !sub.archivedAt && (sub.status === 'active' || sub.status === 'trial'),
  )

  const currencySet = new Set(activeAll.map((sub) => sub.currency))
  const availableCurrencies = Array.from(currencySet).sort((a, b) => {
    if (a === preferredCurrency) return -1
    if (b === preferredCurrency) return 1
    return a.localeCompare(b)
  })

  const currency =
    selectedCurrencyOverride && currencySet.has(selectedCurrencyOverride)
      ? selectedCurrencyOverride
      : currencySet.has(preferredCurrency)
        ? preferredCurrency
        : (availableCurrencies[0] ?? preferredCurrency)

  const activeSubscriptions =
    availableCurrencies.length > 1
      ? activeAll.filter((sub) => sub.currency === currency)
      : activeAll

  let currentMonthlyCents = 0
  let selectedMonthlySavingsCents = 0
  const selectedItems: SimulatedSubscriptionItem[] = []

  for (const sub of activeSubscriptions) {
    const monthlyEquivalentCents = getNormalizedMonthlyCents(sub.amountCents, sub.billingCycle)
    currentMonthlyCents += monthlyEquivalentCents

    if (selectedIds.has(sub.id)) {
      selectedMonthlySavingsCents += monthlyEquivalentCents
      selectedItems.push({
        subscription: sub,
        monthlyEquivalentCents,
        annualSavingsCents: monthlyEquivalentCents * 12,
      })
    }
  }

  selectedItems.sort((a, b) => b.monthlyEquivalentCents - a.monthlyEquivalentCents)

  const currentAnnualizedCents = currentMonthlyCents * 12
  const potentialAnnualizedSavingsCents = selectedMonthlySavingsCents * 12
  const projectedMonthlyCents = Math.max(0, currentMonthlyCents - selectedMonthlySavingsCents)
  const projectedAnnualCents = projectedMonthlyCents * 12
  const savingsPercent =
    currentMonthlyCents > 0
      ? Math.min(100, Math.round((selectedMonthlySavingsCents / currentMonthlyCents) * 100))
      : 0
  const retentionPercent = Math.max(0, 100 - savingsPercent)

  return {
    currency,
    availableCurrencies,
    activeSubscriptions,
    selectedItems,
    selectedCount: selectedItems.length,
    currentMonthlyCents,
    currentAnnualizedCents,
    selectedMonthlySavingsCents,
    potentialAnnualizedSavingsCents,
    projectedMonthlyCents,
    projectedAnnualCents,
    savingsPercent,
    retentionPercent,
  }
}
