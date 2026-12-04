/**
 * Formats an ISO date string into a concise human-readable date.
 */
export function formatShortDate(isoDate: string, locale = 'en-US'): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return 'Invalid date'
  }
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed)
}

/**
 * Returns whole days between today (UTC midnight) and a target ISO date.
 */
export function daysUntilDate(isoDate: string): number | null {
  const target = new Date(isoDate)
  if (Number.isNaN(target.getTime())) {
    return null
  }
  const now = new Date()
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const startOfTarget = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate(),
  )
  return Math.round((startOfTarget - startOfToday) / 86_400_000)
}
