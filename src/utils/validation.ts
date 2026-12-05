export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isNonEmptyString(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

export function isPositiveAmount(amountCents: number): boolean {
  return Number.isInteger(amountCents) && amountCents > 0
}

export function normalizeWebsiteUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(withProtocol)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    if (!parsed.hostname.includes('.')) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function sanitizeExternalHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null
  return normalizeWebsiteUrl(raw)
}

export function isValidOptionalUrl(raw: string): boolean {
  if (!raw.trim()) return true
  return normalizeWebsiteUrl(raw) !== null
}

export function sanitizeInternalRedirect(
  rawPath: string | null | undefined,
  fallback = '/overview',
): string {
  if (!rawPath) return fallback
  const trimmed = rawPath.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback
  }
  return trimmed
}

export function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map((part) => Number.parseInt(part, 10))
  if (!y || !m || !d) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function validateSubscriptionMutationInput(
  amountCents: number | undefined,
  nextBillingDate: string | undefined,
  startedAt?: string | null,
  websiteUrl?: string | null,
): void {
  if (amountCents !== undefined && (!Number.isFinite(amountCents) || amountCents < 0)) {
    throw { code: 'INVALID_AMOUNT', message: 'Subscription amount must be zero or greater.' }
  }
  if (nextBillingDate !== undefined && !isValidIsoCalendarDate(nextBillingDate)) {
    throw { code: 'INVALID_DATE', message: 'Next renewal date must be a valid YYYY-MM-DD date.' }
  }
  if (startedAt && !isValidIsoCalendarDate(startedAt)) {
    throw { code: 'INVALID_DATE', message: 'Start date must be a valid YYYY-MM-DD date.' }
  }
  if (startedAt && nextBillingDate && startedAt > nextBillingDate) {
    throw {
      code: 'INVALID_DATE_RANGE',
      message: 'Next renewal date cannot be earlier than the start date.',
    }
  }
  if (websiteUrl && websiteUrl.trim() && !sanitizeExternalHttpUrl(websiteUrl)) {
    throw {
      code: 'INVALID_URL',
      message: 'Website URL must be a valid http:// or https:// link.',
    }
  }
}
