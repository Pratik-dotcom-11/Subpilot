import type {
  DetectionConfidence,
  SubscriptionStatus,
  SubscriptionStatusSource,
  VerificationErrorCode,
} from '@/types'

export interface StatusSignal {
  source: 'provider_api' | 'payment_history' | 'gmail_evidence' | 'user_confirmed' | 'manually_entered'
  status: SubscriptionStatus
  observedAt: string
  evidenceRef: string | null
  confidence: DetectionConfidence
  confidenceScore: number
  summary: string
}

export interface UnifiedStatusResolutionInput {
  providerSignal?: StatusSignal | null
  paymentSignal?: StatusSignal | null
  gmailSignal?: StatusSignal | null
  userSignal?: StatusSignal | null
  hasMissingBillingFields?: boolean
  tokenState?: 'valid' | 'expired' | 'revoked' | 'not_connected'
  providerErrorCode?: VerificationErrorCode | null
  now?: Date
}

export interface UnifiedStatusResolution {
  status: SubscriptionStatus
  statusSource: SubscriptionStatusSource
  confidence: DetectionConfidence
  confidenceScore: number
  evidenceRef: string | null
  lastVerifiedAt: string
  nextVerificationAt: string
  errorCode: VerificationErrorCode | null
  errorMessage: string | null
  conflictSummary: string | null
  isOutdated: boolean
}

const SOURCE_PRIORITY: Record<StatusSignal['source'], number> = {
  provider_api: 4,
  payment_history: 3,
  gmail_evidence: 2,
  user_confirmed: 1,
  manually_entered: 0,
}

const OUTDATED_THRESHOLD_MS = 30 * 86_400_000

function computeNextVerificationAt(status: SubscriptionStatus, now: Date): string {
  const daysAhead =
    status === 'trial' || status === 'payment_failed' || status === 'unknown' ? 1 : 7
  return new Date(now.getTime() + daysAhead * 86_400_000).toISOString()
}

function mapSignalSourceToStatusSource(
  source: StatusSignal['source'],
): SubscriptionStatusSource {
  switch (source) {
    case 'provider_api':
      return 'provider_verified'
    case 'payment_history':
      return 'provider_verified'
    case 'gmail_evidence':
      return 'gmail_evidence'
    case 'user_confirmed':
      return 'user_confirmed'
    default:
      return 'manually_entered'
  }
}

export function resolveUnifiedSubscriptionStatus(
  input: UnifiedStatusResolutionInput,
): UnifiedStatusResolution {
  const now = input.now ?? new Date()
  const nowIso = now.toISOString()

  const candidates = [
    input.providerSignal,
    input.paymentSignal,
    input.gmailSignal,
    input.userSignal,
  ].filter((item): item is StatusSignal => Boolean(item))

  if (candidates.length === 0) {
    return {
      status: 'unknown',
      statusSource: 'manually_entered',
      confidence: 'low',
      confidenceScore: 20,
      evidenceRef: null,
      lastVerifiedAt: nowIso,
      nextVerificationAt: computeNextVerificationAt('unknown', now),
      errorCode: input.providerErrorCode ?? 'MISSING_SUBSCRIPTION_INFO',
      errorMessage: 'No billing evidence or subscription status has been recorded yet.',
      conflictSummary: null,
      isOutdated: false,
    }
  }

  // Sort strictly by authoritative priority first, breaking ties by newer timestamp.
  // An authoritative provider signal always wins over older email evidence.
  const sorted = [...candidates].sort((a, b) => {
    const rankDiff = SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source]
    if (rankDiff !== 0) return rankDiff
    return new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime()
  })

  const winner = sorted[0]!
  const authoritative = input.providerSignal ?? input.paymentSignal
  const gmail = input.gmailSignal

  let conflictSummary: string | null = null
  if (
    authoritative &&
    gmail &&
    authoritative.status !== gmail.status &&
    authoritative.status !== 'unknown' &&
    gmail.status !== 'unknown'
  ) {
    const authTime = new Date(authoritative.observedAt).getTime()
    const gmailTime = new Date(gmail.observedAt).getTime()
    conflictSummary =
      gmailTime > authTime
        ? `Conflict: Newer Gmail evidence reports "${gmail.status}", while ${authoritative.source.replace(/_/g, ' ')} reports "${authoritative.status}". Using authoritative source until confirmed.`
        : `Conflict: Authoritative ${authoritative.source.replace(/_/g, ' ')} reports "${authoritative.status}", overriding older Gmail evidence ("${gmail.status}").`
  }

  const winnerAgeMs = Math.max(0, now.getTime() - new Date(winner.observedAt).getTime())
  const isOutdated = winnerAgeMs > OUTDATED_THRESHOLD_MS

  let errorCode: VerificationErrorCode | null = input.providerErrorCode ?? null
  let errorMessage: string | null = null

  if (input.tokenState === 'revoked') {
    errorCode = 'REVOKED_PERMISSION'
    errorMessage =
      'Gmail read-only access was revoked. Reconnect Gmail in Import Applications or confirm status manually.'
  } else if (input.tokenState === 'expired') {
    errorCode = 'EXPIRED_TOKEN'
    errorMessage =
      'Gmail OAuth session expired. Reconnect Gmail to resume automated evidence discovery.'
  } else if (conflictSummary) {
    errorCode = 'CONFLICTING_STATUS'
    errorMessage = conflictSummary
  } else if (input.hasMissingBillingFields) {
    errorCode = 'MISSING_SUBSCRIPTION_INFO'
    errorMessage =
      'Some billing details (price, cycle, or renewal date) are missing. Edit the record to complete tracking.'
  } else if (isOutdated) {
    errorCode = 'OUTDATED_INFORMATION'
    errorMessage =
      'Latest verification evidence is older than 30 days. Trigger a refresh to check for recent activity.'
  } else if (errorCode === 'PROVIDER_UNAVAILABLE') {
    errorMessage =
      'Merchant API integration is unavailable. Relying on Gmail evidence or manual tracking.'
  } else if (errorCode === 'INVALID_RESPONSE') {
    errorMessage = 'Received an invalid response while checking upstream evidence.'
  }

  return {
    status: winner.status,
    statusSource: mapSignalSourceToStatusSource(winner.source),
    confidence: winner.confidence,
    confidenceScore: winner.confidenceScore,
    evidenceRef: winner.evidenceRef,
    lastVerifiedAt: nowIso,
    nextVerificationAt: computeNextVerificationAt(winner.status, now),
    errorCode,
    errorMessage,
    conflictSummary,
    isOutdated,
  }
}
