import type { BillingCycle } from '@/types'

/**
 * Formats an integer cent value into a localized currency string.
 */
export function formatCurrencyFromCents(
  amountCents: number,
  currency = 'USD',
  locale = 'en-US',
): string {
  const safeAmount = Number.isFinite(amountCents) ? amountCents / 100 : 0
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount)
  } catch {
    return `${currency} ${safeAmount.toFixed(2)}`
  }
}

/**
 * Normalizes a billing cycle amount in cents to an equivalent monthly spend in cents.
 */
export function normalizeToMonthlyCents(
  amountCents: number,
  cycle: BillingCycle,
): number {
  switch (cycle) {
    case 'weekly':
      return Math.round((amountCents * 52) / 12)
    case 'monthly':
      return amountCents
    case 'quarterly':
      return Math.round(amountCents / 3)
    case 'half_yearly':
      return Math.round(amountCents / 6)
    case 'annual':
      return Math.round(amountCents / 12)
    case 'one_time':
      return 0
  }
}

/**
 * Normalizes a billing cycle amount in cents to an annualized projection in cents.
 */
export function normalizeToAnnualCents(
  amountCents: number,
  cycle: BillingCycle,
): number {
  switch (cycle) {
    case 'weekly':
      return amountCents * 52
    case 'monthly':
      return amountCents * 12
    case 'quarterly':
      return amountCents * 4
    case 'half_yearly':
      return amountCents * 2
    case 'annual':
      return amountCents
    case 'one_time':
      return amountCents
  }
}
