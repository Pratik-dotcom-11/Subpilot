/**
 * Formats an ISO date string into a concise human-readable date,
 * optionally honoring a specific IANA timezone.
 */
export function formatShortDate(
  isoDate: string,
  locale = 'en-US',
  timeZone?: string,
): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10))
  const parsed = dateOnly
    ? new Date(
        Date.UTC(
          Number.parseInt(dateOnly[1]!, 10),
          Number.parseInt(dateOnly[2]!, 10) - 1,
          Number.parseInt(dateOnly[3]!, 10),
        ),
      )
    : new Date(isoDate)

  if (Number.isNaN(parsed.getTime())) {
    return 'Invalid date'
  }

  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: dateOnly ? 'UTC' : timeZone,
  }).format(parsed)
}

/**
 * Returns whole days between today (optionally in a user-configured timezone) and a target ISO date.
 */
export function daysUntilDate(isoDate: string, timeZone?: string): number | null {
  const targetMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  let startOfTarget: number
  if (targetMatch) {
    startOfTarget = Date.UTC(
      Number.parseInt(targetMatch[1]!, 10),
      Number.parseInt(targetMatch[2]!, 10) - 1,
      Number.parseInt(targetMatch[3]!, 10),
    )
  } else {
    const target = new Date(isoDate)
    if (Number.isNaN(target.getTime())) return null
    startOfTarget = Date.UTC(
      target.getUTCFullYear(),
      target.getUTCMonth(),
      target.getUTCDate(),
    )
  }

  let todayIso: string
  if (timeZone) {
    try {
      todayIso = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date())
    } catch {
      todayIso = new Date().toISOString().slice(0, 10)
    }
  } else {
    todayIso = new Date().toISOString().slice(0, 10)
  }

  const todayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso)
  const now = new Date()
  const startOfToday = todayMatch
    ? Date.UTC(
        Number.parseInt(todayMatch[1]!, 10),
        Number.parseInt(todayMatch[2]!, 10) - 1,
        Number.parseInt(todayMatch[3]!, 10),
      )
    : Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

  return Math.round((startOfTarget - startOfToday) / 86_400_000)
}
