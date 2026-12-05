import type { PriceHistoryEntry, Subscription } from '../../types/subscription.ts'

export const VALID_PRICE_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const

export interface PriceChangeMetrics {
  previousAmountCents: number
  newAmountCents: number
  differenceCents: number
  absoluteDifferenceCents: number
  percentageDifference: number | null
  direction: 'increase' | 'decrease' | 'unchanged'
}

export interface PriceTrendPoint {
  date: string
  label: string
  amountCents: number
  note: string
}

export function isValidCurrencyCode(currency: string): boolean {
  return (VALID_PRICE_CURRENCIES as readonly string[]).includes(currency)
}

/**
 * Deterministic price change difference calculation.
 * Example: 14900 (₹149) -> 19900 (₹199):
 * differenceCents = 5000 (₹50), percentageDifference = 33.56.
 */
export function calculatePriceChangeMetrics(
  previousAmountCents: number,
  newAmountCents: number,
): PriceChangeMetrics {
  const prev = Math.max(0, Math.round(Number.isFinite(previousAmountCents) ? previousAmountCents : 0))
  const next = Math.max(0, Math.round(Number.isFinite(newAmountCents) ? newAmountCents : 0))
  const differenceCents = next - prev
  const absoluteDifferenceCents = Math.abs(differenceCents)

  let percentageDifference: number | null = null
  if (prev === 0) {
    percentageDifference = next === 0 ? 0 : null
  } else {
    percentageDifference = Math.round((differenceCents / prev) * 10000) / 100
  }

  const direction: PriceChangeMetrics['direction'] =
    differenceCents > 0 ? 'increase' : differenceCents < 0 ? 'decrease' : 'unchanged'

  return {
    previousAmountCents: prev,
    newAmountCents: next,
    differenceCents,
    absoluteDifferenceCents,
    percentageDifference,
    direction,
  }
}

export function formatSignedPercentage(pct: number | null): string {
  if (pct === null) return 'New charge'
  const sign = pct > 0 ? '+' : pct < 0 ? '-' : ''
  return `${sign}${Math.abs(pct).toFixed(2)}%`
}

/**
 * Builds chronological pricing points for a single subscription from recorded user price updates.
 */
export function buildPriceTrendPoints(
  subscription: Subscription,
  historyEntries: readonly PriceHistoryEntry[],
): PriceTrendPoint[] {
  const matching = historyEntries
    .filter((entry) => entry.subscriptionId === subscription.id)
    .sort((a, b) => {
      const dateCmp = a.effectiveOn.localeCompare(b.effectiveOn)
      return dateCmp !== 0 ? dateCmp : a.createdAt.localeCompare(b.createdAt)
    })

  if (matching.length === 0) {
    const startIso = (subscription.startedAt ?? subscription.createdAt).slice(0, 10)
    return [
      {
        date: startIso,
        label: 'Current',
        amountCents: subscription.amountCents,
        note: 'Current recorded price',
      },
    ]
  }

  const points: PriceTrendPoint[] = []
  const firstEntry = matching[0]!
  const baselineDate = (subscription.startedAt ?? firstEntry.effectiveOn).slice(0, 10)

  points.push({
    date: baselineDate,
    label: baselineDate,
    amountCents: firstEntry.previousAmountCents,
    note: 'Initial recorded price',
  })

  for (const entry of matching) {
    const metrics = calculatePriceChangeMetrics(entry.previousAmountCents, entry.newAmountCents)
    points.push({
      date: entry.effectiveOn,
      label: entry.effectiveOn,
      amountCents: entry.newAmountCents,
      note: `${metrics.direction === 'increase' ? 'Increased' : 'Decreased'} (${formatSignedPercentage(metrics.percentageDifference)})`,
    })
  }

  return points
}
