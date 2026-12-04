export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isNonEmptyString(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

export function isPositiveAmount(amountCents: number): boolean {
  return Number.isInteger(amountCents) && amountCents > 0
}
