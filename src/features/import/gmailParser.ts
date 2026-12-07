import type {
  BillingCycle,
  DetectedSubscription,
  DetectionCategoryStatus,
  DetectionConfidence,
  EmailCategory,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
} from '@/types'

export interface ParsedEmailCandidate {
  serviceName: string
  logoDomain: string | null
  planName: string | null
  amountCents: number | null
  currency: 'INR' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | null
  billingCycle: BillingCycle | null
  nextBillingDate: string | null
  lastPaymentDate: string | null
  detectedStatus: SubscriptionStatus
  detectionCategoryStatus: DetectionCategoryStatus
  paymentMethod: string | null
  category: SubscriptionCategory
  emailCategory: EmailCategory
  confidence: DetectionConfidence
  confidenceScore: number
  evidenceDate: string
  rawExcerpt: string
}

interface KnownMerchantRule {
  name: string
  domain: string
  category: SubscriptionCategory
  keywords: string[]
}

const KNOWN_MERCHANTS: readonly KnownMerchantRule[] = [
  { name: 'Netflix', domain: 'netflix.com', category: 'entertainment', keywords: ['netflix'] },
  { name: 'Spotify', domain: 'spotify.com', category: 'music', keywords: ['spotify'] },
  { name: 'YouTube Premium', domain: 'youtube.com', category: 'entertainment', keywords: ['youtube premium', 'youtube music', 'youtube'] },
  { name: 'Amazon Prime', domain: 'amazon.in', category: 'shopping', keywords: ['amazon prime', 'prime membership'] },
  { name: 'Google One', domain: 'one.google.com', category: 'cloud_storage', keywords: ['google one', 'google storage'] },
  { name: 'Microsoft 365', domain: 'microsoft.com', category: 'productivity', keywords: ['microsoft 365', 'office 365'] },
  { name: 'Adobe Creative Cloud', domain: 'adobe.com', category: 'software', keywords: ['adobe', 'creative cloud'] },
  { name: 'Notion', domain: 'notion.so', category: 'productivity', keywords: ['notion'] },
  { name: 'ChatGPT Plus', domain: 'openai.com', category: 'productivity', keywords: ['openai', 'chatgpt'] },
  { name: 'Figma', domain: 'figma.com', category: 'software', keywords: ['figma'] },
  { name: 'iCloud+', domain: 'apple.com', category: 'cloud_storage', keywords: ['icloud+', 'icloud storage', 'apple.com/bill'] },
  { name: 'JioHotstar', domain: 'hotstar.com', category: 'entertainment', keywords: ['hotstar', 'jiohotstar'] },
  { name: 'GitHub Copilot', domain: 'github.com', category: 'software', keywords: ['github copilot', 'github billing'] },
  { name: 'Canva Pro', domain: 'canva.com', category: 'software', keywords: ['canva'] },
]

export function detectEmailCategory(textLower: string): {
  emailCategory: EmailCategory
  detectedStatus: SubscriptionStatus
} {
  if (/(payment failed|card declined|billing failed|unable to process|action required.*payment)/i.test(textLower)) {
    return { emailCategory: 'billing_failure', detectedStatus: 'payment_failed' }
  }
  if (/(trial ends|trial ending|free trial.*expir|before your trial)/i.test(textLower)) {
    return { emailCategory: 'trial_ending', detectedStatus: 'trial' }
  }
  if (/(subscription cancel|cancelled your subscription|canceled your membership|membership ended)/i.test(textLower)) {
    return { emailCategory: 'cancellation', detectedStatus: 'canceled' }
  }
  if (/(upgraded|downgraded|plan changed|switched to)/i.test(textLower)) {
    return { emailCategory: 'plan_change', detectedStatus: 'active' }
  }
  if (/(upcoming renewal|will renew|renews on|auto-renew reminder)/i.test(textLower)) {
    return { emailCategory: 'renewal_reminder', detectedStatus: 'active' }
  }
  if (/(invoice|tax invoice|statement)/i.test(textLower)) {
    return { emailCategory: 'invoice', detectedStatus: 'active' }
  }
  if (/(payment receipt|receipt for|thank you for your payment|charged)/i.test(textLower)) {
    return { emailCategory: 'receipt', detectedStatus: 'active' }
  }
  if (/(welcome to|subscription confirmed|membership started|started your free trial)/i.test(textLower)) {
    const isTrial = /free trial/.test(textLower)
    return { emailCategory: 'confirmation', detectedStatus: isTrial ? 'trial' : 'active' }
  }
  return { emailCategory: 'recurring_billing', detectedStatus: 'active' }
}

function extractAmountAndCurrency(text: string): {
  amountCents: number | null
  currency: ParsedEmailCandidate['currency']
} {
  const patterns: Array<{ regex: RegExp; currency: ParsedEmailCandidate['currency'] }> = [
    { regex: /(?:₹|INR\s?|Rs\.?\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'INR' },
    { regex: /(?:\$|USD\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'USD' },
    { regex: /(?:€|EUR\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'EUR' },
    { regex: /(?:£|GBP\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'GBP' },
    { regex: /(?:CAD\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'CAD' },
    { regex: /(?:AUD\s?)(\d[\d,]*(?:\.\d{1,2})?)/i, currency: 'AUD' },
  ]

  for (const { regex, currency } of patterns) {
    const match = regex.exec(text)
    if (match?.[1]) {
      const numeric = Number.parseFloat(match[1].replace(/,/g, ''))
      if (Number.isFinite(numeric) && numeric >= 0 && numeric < 1_000_000) {
        return { amountCents: Math.round(numeric * 100), currency }
      }
    }
  }
  return { amountCents: null, currency: null }
}

function extractBillingCycle(textLower: string): BillingCycle | null {
  if (/(\/\s*week|weekly|every week)/i.test(textLower)) return 'weekly'
  if (/(\/\s*year|yearly|annual|annually|per year)/i.test(textLower)) return 'annual'
  if (/(half[- ]yearly|6 months|every 6 months)/i.test(textLower)) return 'half_yearly'
  if (/(quarterly|every 3 months|per quarter)/i.test(textLower)) return 'quarterly'
  if (/(\/\s*mo|\/month|monthly|per month|every month)/i.test(textLower)) return 'monthly'
  return null
}

function extractIsoDateNear(text: string, keywordRegex: RegExp): string | null {
  const isoMatch = /(\d{4}-\d{2}-\d{2})/.exec(text)
  if (keywordRegex.test(text) && isoMatch?.[1]) {
    return isoMatch[1]
  }
  const monthNames = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec'
  const dmyMatch = new RegExp(`(${monthNames})[a-z]*\\s+(\\d{1,2}),?\\s+(20\\d{2})`, 'i').exec(text)
  if (dmyMatch && keywordRegex.test(text)) {
    const parsed = new Date(`${dmyMatch[1]} ${dmyMatch[2]}, ${dmyMatch[3]} UTC`)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10)
    }
  }
  return null
}

function extractPaymentMethodHint(textLower: string): string | null {
  if (/upi|gpay|google pay|phonepe|paytm/.test(textLower)) return 'UPI'
  const cardDigits = /(?:visa|mastercard|card ending in|ending in|••••)\s*(\d{4})/i.exec(textLower)
  if (cardDigits?.[1]) return `Card •••• ${cardDigits[1]}`
  if (/paypal/.test(textLower)) return 'PayPal'
  return null
}

function extractDomainFromSender(sender: string): string | null {
  const match = /@([a-z0-9.-]+\.[a-z]{2,})/i.exec(sender)
  if (!match?.[1]) return null
  return match[1].toLowerCase()
}

function inferServiceFromSender(sender: string, subject: string): {
  serviceName: string
  logoDomain: string | null
  category: SubscriptionCategory
} {
  const combined = `${sender} ${subject}`.toLowerCase()
  for (const merchant of KNOWN_MERCHANTS) {
    if (merchant.keywords.some((kw) => combined.includes(kw))) {
      return { serviceName: merchant.name, logoDomain: merchant.domain, category: merchant.category }
    }
  }

  const domain = extractDomainFromSender(sender)
  if (domain) {
    const parts = domain.split('.')
    const root = parts.length >= 2 ? parts[parts.length - 2]! : parts[0]!
    const label = root.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    return { serviceName: label, logoDomain: domain, category: 'other' }
  }

  return { serviceName: 'Unknown Service', logoDomain: null, category: 'other' }
}

export function parseSubscriptionEmail(input: {
  senderEmail: string
  subject: string
  snippet: string
  bodyText?: string
  internalDateMs?: number
}): ParsedEmailCandidate | null {
  const fullText = `${input.subject}\n${input.snippet}\n${input.bodyText ?? ''}`
  const lower = fullText.toLowerCase()

  const relevanceSignals = [
    'subscription',
    'receipt',
    'invoice',
    'renewal',
    'renews',
    'free trial',
    'billing',
    'membership',
    'payment failed',
    'monthly plan',
    'annual plan',
  ]
  const signalCount = relevanceSignals.filter((sig) => lower.includes(sig)).length
  const matchedMerchant = KNOWN_MERCHANTS.find((m) =>
    m.keywords.some((kw) => `${input.senderEmail} ${input.subject}`.toLowerCase().includes(kw)),
  )

  if (signalCount === 0 && !matchedMerchant) {
    return null
  }

  const { emailCategory, detectedStatus } = detectEmailCategory(lower)
  const { amountCents, currency } = extractAmountAndCurrency(fullText)
  const billingCycle = extractBillingCycle(lower)
  const serviceInfo = inferServiceFromSender(input.senderEmail, input.subject)
  const nextBillingDate = extractIsoDateNear(fullText, /renew|next billing|due on|trial ends|expires/i)
  const lastPaymentDate =
    input.internalDateMs && (emailCategory === 'receipt' || emailCategory === 'recurring_billing')
      ? new Date(input.internalDateMs).toISOString().slice(0, 10)
      : null

  const planMatch = /(?:plan|tier)\s*[:-]?\s*([A-Za-z0-9 +]{3,32})/i.exec(fullText)
  const planName = planMatch?.[1]?.trim() ?? null

  let score = 0
  if (matchedMerchant) score += 30
  if (amountCents !== null) score += 30
  if (billingCycle !== null) score += 15
  if (signalCount >= 2) score += 15
  if (nextBillingDate !== null || lastPaymentDate !== null) score += 10
  const confidenceScore = Math.min(100, Math.max(15, score))

  const confidence: DetectionConfidence =
    confidenceScore >= 75 ? 'high' : confidenceScore >= 45 ? 'medium' : 'low'

  const evidenceDate = input.internalDateMs
    ? new Date(input.internalDateMs).toISOString()
    : new Date().toISOString()

  const ageDays = input.internalDateMs
    ? Math.max(0, Math.round((Date.now() - input.internalDateMs) / 86_400_000))
    : 0
  const todayIso = new Date().toISOString().slice(0, 10)

  let detectionCategoryStatus: DetectionCategoryStatus = 'unknown'
  if (emailCategory === 'cancellation') {
    detectionCategoryStatus = 'cancelled'
  } else if (
    emailCategory === 'billing_failure' ||
    (emailCategory === 'trial_ending' && nextBillingDate && nextBillingDate < todayIso) ||
    (nextBillingDate && nextBillingDate < todayIso && ageDays > 45)
  ) {
    detectionCategoryStatus = 'possibly_expired'
  } else if (
    (emailCategory === 'receipt' || emailCategory === 'confirmation') &&
    amountCents !== null &&
    confidenceScore >= 70 &&
    ageDays <= 45
  ) {
    detectionCategoryStatus = 'verified_active'
  } else if (confidenceScore >= 40) {
    detectionCategoryStatus = 'likely_active'
  }

  return {
    serviceName: serviceInfo.serviceName,
    logoDomain: serviceInfo.logoDomain,
    planName,
    amountCents,
    currency,
    billingCycle,
    nextBillingDate,
    lastPaymentDate,
    detectedStatus,
    detectionCategoryStatus,
    paymentMethod: extractPaymentMethodHint(lower),
    category: serviceInfo.category,
    emailCategory,
    confidence,
    confidenceScore,
    evidenceDate,
    rawExcerpt: input.snippet.slice(0, 260),
  }
}

export function normalizeServiceKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

export function findDuplicateSubscription(
  detection: Pick<DetectedSubscription, 'serviceName' | 'matchedSubscriptionId'>,
  subscriptions: readonly Subscription[],
): Subscription | null {
  if (detection.matchedSubscriptionId) {
    const exact = subscriptions.find((s) => s.id === detection.matchedSubscriptionId)
    if (exact) return exact
  }
  const key = normalizeServiceKey(detection.serviceName)
  if (!key) return null
  return (
    subscriptions.find((s) => {
      if (s.archivedAt) return false
      const subKey = normalizeServiceKey(s.name)
      const vendorKey = s.vendor ? normalizeServiceKey(s.vendor) : ''
      return subKey === key || vendorKey === key || subKey.includes(key) || key.includes(subKey)
    }) ?? null
  )
}
