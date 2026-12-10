export type BillingCycle =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'annual'
  | 'one_time'

export type SubscriptionStatus =
  | 'active'
  | 'trial'
  | 'paused'
  | 'canceled'
  | 'expired'
  | 'payment_failed'
  | 'unknown'

export type SubscriptionStatusSource =
  | 'provider_verified'
  | 'gmail_evidence'
  | 'user_confirmed'
  | 'manually_entered'

export type ProviderIntegrationState =
  | 'direct_provider_available'
  | 'gmail_discovery_available'
  | 'manual_tracking_only'

export type VerificationErrorCode =
  | 'EXPIRED_TOKEN'
  | 'REVOKED_PERMISSION'
  | 'PROVIDER_UNAVAILABLE'
  | 'INVALID_RESPONSE'
  | 'MISSING_SUBSCRIPTION_INFO'
  | 'OUTDATED_INFORMATION'
  | 'CONFLICTING_STATUS'

export type PurchaseAvailability = 'direct_sandbox' | 'external_only' | 'unavailable'

export type SubscriptionSource = 'manual' | 'directory' | 'gmail_discovery'

export type PaymentIntegrationStatus = 'direct_razorpay' | 'external_only'

export type EmailCategory =
  | 'confirmation'
  | 'receipt'
  | 'recurring_billing'
  | 'renewal_reminder'
  | 'trial_ending'
  | 'cancellation'
  | 'invoice'
  | 'billing_failure'
  | 'plan_change'

export type DetectionConfidence = 'high' | 'medium' | 'low'

export type DetectionCategoryStatus =
  | 'verified_active'
  | 'likely_active'
  | 'possibly_expired'
  | 'cancelled'
  | 'unknown'

export type DetectionReviewStatus = 'pending' | 'confirmed' | 'ignored' | 'not_subscription'

export type EmailConnectionStatus = 'connected' | 'disconnected' | 'revoked' | 'expired'

export type EvidenceStatus =
  | 'gmail_verified'
  | 'provider_api_verified'
  | 'manual_unverified'
  | 'external_unverified'
  | 'unverified'

export type PaymentMethodType = 'card' | 'upi' | 'netbanking' | 'wallet'

export type PaymentTransactionStatus =
  | 'created'
  | 'checkout_initiated'
  | 'upcoming'
  | 'due'
  | 'pending'
  | 'processing'
  | 'successful'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'unverified'

export type PaymentVerificationSource =
  | 'merchant_verified'
  | 'payment_provider_verified'
  | 'razorpay_verified'
  | 'external_unverified'
  | 'manual_user_record'
  | 'gmail_detected'

export type MerchantIntegrationLevel =
  | 'A_direct_authorized'
  | 'B_official_hosted_checkout'
  | 'C_official_external_page'
  | 'D_manual_tracking'

export type MerchantCheckoutMode =
  | 'embedded_gateway'
  | 'hosted_redirect'
  | 'external_portal'
  | 'manual_only'

export type SubscriptionCategory =
  | 'entertainment'
  | 'music'
  | 'video_streaming'
  | 'productivity'
  | 'ai_tools'
  | 'education'
  | 'cloud_storage'
  | 'software'
  | 'gaming'
  | 'fitness'
  | 'shopping'
  | 'other_memberships'
  | 'other'

export type UsageFrequency =
  | 'daily'
  | 'several_times_a_week'
  | 'weekly'
  | 'monthly'
  | 'rarely'
  | 'never'

export type ImportanceLevel =
  | 'essential'
  | 'important'
  | 'optional'
  | 'not_important'

export type SatisfactionLevel =
  | 'very_satisfied'
  | 'satisfied'
  | 'neutral'
  | 'unsatisfied'

export type HealthClassification =
  | 'High Value'
  | 'Good Value'
  | 'Review'
  | 'Low Value'

export type ValueFactorKey =
  | 'usage'
  | 'importance'
  | 'satisfaction'
  | 'affordability'

export interface ValueFactorBreakdown {
  key: ValueFactorKey
  label: string
  weightPercent: number
  normalizedScore: number // 0..100
  weightedPoints: number // 0..weightPercent
  valueLabel: string
  detail: string
}

export interface SubscriptionEvaluation {
  usageFrequency: UsageFrequency
  importance: ImportanceLevel
  satisfaction: SatisfactionLevel
  monthlyCostCents: number
  annualizedCostCents: number
  monthlyBudgetCents: number | null
  score: number // 0..100
  classification: HealthClassification
  rationale: string
  insights: string[]
  suggestedAction: string
  breakdown: ValueFactorBreakdown[]
  affordabilityNote: string
  updatedAt: string
}

export interface Subscription {
  id: string
  userId: string
  name: string
  vendor: string | null
  planName: string | null
  category: SubscriptionCategory
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  status: SubscriptionStatus
  nextBillingDate: string
  startedAt: string | null
  trialEndsAt: string | null
  trialConvertsToPaid: boolean
  canceledAt: string | null
  archivedAt: string | null
  paymentMethod: string | null
  autoRenew: boolean
  reminderDaysBefore: number
  source: SubscriptionSource
  paymentIntegrationStatus: PaymentIntegrationStatus
  billingDay: number | null
  receiptStoragePath: string | null
  serviceId?: string | null
  planId?: string | null
  evidenceStatus?: EvidenceStatus
  statusSource?: SubscriptionStatusSource
  integrationState?: ProviderIntegrationState
  verificationConfidence?: DetectionConfidence
  verificationConfidenceScore?: number
  verificationEvidenceRef?: string | null
  nextVerificationAt?: string | null
  verificationErrorCode?: VerificationErrorCode | null
  verificationErrorMessage?: string | null
  statusConflictSummary?: string | null
  logoUrl?: string | null
  lastEvidenceCheckedAt?: string | null
  notes: string | null
  websiteUrl: string | null
  evaluation?: SubscriptionEvaluation | null
  createdAt: string
  updatedAt: string
}

export interface SubscriptionSummary {
  monthlySpendCents: number
  annualProjectedCents: number
  activeCount: number
  trialCount: number
  paymentFailedCount: number
  upcomingRenewalsCount: number
  potentialAnnualSavingsCents: number
  currency: string
}

export interface CreateSubscriptionInput {
  name: string
  vendor?: string | null
  planName?: string | null
  category: SubscriptionCategory
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  status?: SubscriptionStatus
  nextBillingDate: string
  startedAt?: string | null
  trialEndsAt?: string | null
  trialConvertsToPaid?: boolean
  paymentMethod?: string | null
  autoRenew?: boolean
  reminderDaysBefore?: number
  source?: SubscriptionSource
  paymentIntegrationStatus?: PaymentIntegrationStatus
  billingDay?: number | null
  receiptStoragePath?: string | null
  serviceId?: string | null
  planId?: string | null
  evidenceStatus?: EvidenceStatus
  statusSource?: SubscriptionStatusSource
  integrationState?: ProviderIntegrationState
  verificationConfidence?: DetectionConfidence
  verificationConfidenceScore?: number
  verificationEvidenceRef?: string | null
  nextVerificationAt?: string | null
  verificationErrorCode?: VerificationErrorCode | null
  verificationErrorMessage?: string | null
  statusConflictSummary?: string | null
  logoUrl?: string | null
  notes?: string | null
  websiteUrl?: string | null
  evaluation?: {
    usageFrequency: UsageFrequency
    importance: ImportanceLevel
    satisfaction: SatisfactionLevel
  }
}

export type UpdateSubscriptionInput = Partial<CreateSubscriptionInput> & {
  archivedAt?: string | null
  canceledAt?: string | null
}

export interface PriceHistoryEntry {
  id: string
  subscriptionId: string
  subscriptionName: string
  previousAmountCents: number
  newAmountCents: number
  currency: string
  effectiveOn: string
  createdAt: string
}

export interface SavingsScenario {
  id: string
  name: string
  excludedSubscriptionIds: string[]
  projectedAnnualSavingsCents: number
  createdAt: string
}

export interface UserNotificationRecord {
  id: string
  title: string
  body: string | null
  category: 'renewal' | 'price_change' | 'advisor' | 'system'
  readAt: string | null
  createdAt: string
  source?: 'database' | 'derived'
}

export type DateFormatOption = 'MMM d, yyyy' | 'MM/dd/yyyy' | 'dd/MM/yyyy' | 'yyyy-MM-dd'

export type DashboardViewOption = 'overview' | 'compact' | 'analytics'

export type BillingDisplayOption = 'monthly_equivalent' | 'actual_cycle' | 'annualized'

export type ThemePreferenceMode = 'light' | 'dark' | 'system'

export interface WorkspacePreferences {
  fullName: string
  email: string
  avatarUrl: string
  accountCreatedAt: string | null
  theme: ThemePreferenceMode
  defaultCurrency: string
  monthlyBudgetCents: number | null
  timezone: string
  dateFormat: DateFormatOption
  preferredDashboardView: DashboardViewOption
  defaultBillingDisplay: BillingDisplayOption
  defaultReminderDays: number
  renewalRemindersEnabled: boolean
  trialRemindersEnabled: boolean
  priceChangeAlertsEnabled: boolean
  emailNotificationsEnabled: boolean
  inAppNotificationsEnabled: boolean
  weeklyDigestEnabled: boolean
  onboardingCompleted?: boolean
}

export interface DirectoryService {
  id: string
  slug: string
  name: string
  category: SubscriptionCategory
  defaultBillingCycle: BillingCycle
  typicalPriceCents: number | null
  defaultCurrency: string
  logoUrl: string | null
  websiteUrl: string | null
  officialBillingUrl: string | null
  supportsDirectPayment: boolean
  supportedRegions: string[]
  purchaseAvailability: PurchaseAvailability
  lastPricingUpdatedAt: string
  description: string | null
  isCustomService?: boolean
}

export type ImportRequestStatus =
  | 'pending_check'
  | 'evidence_checked'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'merged_existing'
  | 'cancelled'

export interface SubscriptionImportRequest {
  id: string
  serviceId: string | null
  serviceName: string
  selectedPlanId: string | null
  requestStatus: ImportRequestStatus
  detectedStatus: SubscriptionStatus
  statusSource: SubscriptionStatusSource
  providerIntegrationState: 'authorized_sandbox' | 'merchant_partnership_required'
  purchaseAvailability: PurchaseAvailability
  duplicateSubscriptionId: string | null
  gmailMessageId: string | null
  evidenceSummary: string | null
  resultSubscriptionId: string | null
  createdAt: string
  updatedAt: string
}

export interface ConnectedEmailAccount {
  id: string
  provider: string
  email: string
  scopes: string[]
  status: EmailConnectionStatus
  tokenExpiresAt: string | null
  lastSyncedAt: string | null
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

export interface SubscriptionSyncJob {
  id: string
  triggerType: 'scheduled' | 'manual' | 'webhook'
  status: 'running' | 'completed' | 'partial' | 'failed' | 'rate_limited'
  servicesChecked: number
  statusesUpdated: number
  conflictsDetected: number
  failuresCount: number
  errorCode: VerificationErrorCode | null
  errorSummary: string | null
  rateLimitedUntil: string | null
  startedAt: string
  completedAt: string | null
}

export interface EmailSyncJob {
  id: string
  accountId: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'rate_limited'
  messagesScanned: number
  detectionsCreated: number
  nextPageToken: string | null
  errorMessage: string | null
  startedAt: string
  completedAt: string | null
}

export interface DetectedSubscription {
  id: string
  accountId: string
  sourceMessageId: string
  sourceThreadId: string | null
  senderEmail: string
  subject: string
  serviceName: string
  logoUrl: string | null
  planName: string | null
  amountCents: number | null
  currency: string | null
  billingCycle: BillingCycle | null
  nextBillingDate: string | null
  lastPaymentDate: string | null
  detectedStatus: SubscriptionStatus
  paymentMethod: string | null
  category: SubscriptionCategory
  emailCategory: EmailCategory
  confidence: DetectionConfidence
  confidenceScore: number
  evidenceDate: string
  detectionCategoryStatus: DetectionCategoryStatus
  reviewStatus: DetectionReviewStatus
  matchedSubscriptionId: string | null
  rawExcerpt: string | null
  createdAt: string
  updatedAt: string
}

export interface PaymentMethodRecord {
  id: string
  label: string
  methodType: PaymentMethodType
  brand: string | null
  last4: string | null
  upiHandleMasked: string | null
  expiryMonth: number | null
  expiryYear: number | null
  mandateSupported?: boolean
  mandateReference?: string | null
  isDefault: boolean
  createdAt: string
}

export interface PaymentTransactionRecord {
  id: string
  subscriptionId: string | null
  subscriptionName?: string
  orderId?: string | null
  sessionId?: string | null
  merchantIntegrationId?: string | null
  authorizationId?: string | null
  merchantName?: string | null
  planName?: string | null
  paymentMethodId: string | null
  amountCents: number
  currency: string
  status: PaymentTransactionStatus
  verificationSource: PaymentVerificationSource
  provider: string | null
  providerOrderId: string | null
  providerPaymentId: string | null
  refundStatus?: string | null
  refundReference?: string | null
  dueDate: string | null
  paidAt: string | null
  sessionExpiresAt?: string | null
  providerSignatureVerified?: boolean
  mandateAuthorized?: boolean
  mandateReference?: string | null
  paymentMethodSnapshot?: string | null
  failureReason: string | null
  externalPortalUrl: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface PaymentProviderRecord {
  id: string
  slug: string
  name: string
  providerType: 'gateway_direct' | 'merchant_hosted' | 'external_portal' | 'manual'
  regions: string[]
  supportedMethods: string[]
  supportsRecurringMandates: boolean
  supportsWebhooks: boolean
  supportsRefunds: boolean
  isSandbox: boolean
  isActive: boolean
  complianceNotes: string | null
}

export interface MerchantIntegrationRecord {
  id: string
  serviceId: string | null
  merchantSlug: string
  merchantName: string
  providerId: string | null
  integrationLevel: MerchantIntegrationLevel
  checkoutMode: MerchantCheckoutMode
  supportsOfficialApi: boolean
  supportsPartnerCheckout: boolean
  supportsHostedLinks: boolean
  supportsPaymentVerification: boolean
  supportsWebhooks: boolean
  supportsRefundStatus: boolean
  supportsSubscriptionSync: boolean
  supportsManagementLink: boolean
  supportsRecurringMandate: boolean
  officialCheckoutUrl: string | null
  managementPortalUrl: string | null
  supportedRegions: string[]
  pricingSourceLabel: string
  integrationLimitations: string[]
  complianceStatus: string
  lastVerifiedAt: string
}

export interface SubscriptionOrderRecord {
  id: string
  subscriptionId: string | null
  serviceId: string | null
  planId: string | null
  merchantIntegrationId: string | null
  orderReference: string
  merchantName: string
  planName: string
  billingCycle: BillingCycle
  expectedAmountCents: number
  taxAmountCents: number
  feeAmountCents: number
  totalAmountCents: number
  currency: string
  pricingSource: string
  pricingVerifiedAt: string | null
  isRecurring: boolean
  renewalTermsSummary: string | null
  integrationLevel: MerchantIntegrationLevel
  checkoutProvider: string
  status: PaymentTransactionStatus
  explicitConfirmationAt: string | null
  createdAt: string
  updatedAt: string
}

export interface MerchantCheckoutSessionRecord {
  id: string
  orderId: string
  merchantIntegrationId: string | null
  providerSlug: string
  integrationLevel: MerchantIntegrationLevel
  providerSessionId: string | null
  checkoutUrl: string | null
  state: PaymentTransactionStatus | 'expired'
  idempotencyKey: string
  expiresAt: string | null
  completedAt: string | null
  errorCode: string | null
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

export interface PaymentAuthorizationRecord {
  id: string
  subscriptionId: string | null
  merchantIntegrationId: string | null
  paymentMethodId: string | null
  authorizationType: 'one_time_checkout' | 'recurring_mandate'
  mandateStatus:
    | 'pending_authorization'
    | 'authorized'
    | 'active'
    | 'paused'
    | 'revoked'
    | 'failed'
    | 'expired'
    | 'unsupported'
  mandateReference: string | null
  provider: string
  billingInterval: string | null
  maxAmountCents: number | null
  currency: string
  nextPaymentDate: string | null
  authorizedAt: string
  revokedAt: string | null
  failureReason: string | null
  consentSummary: string
}

export interface PaymentAuditLogRecord {
  id: string
  transactionId: string | null
  orderId: string | null
  sessionId: string | null
  subscriptionId: string | null
  eventType: string
  previousStatus: string | null
  newStatus: string | null
  actor: 'system' | 'webhook' | 'provider_api' | 'merchant_api' | 'user'
  summary: string
  metadata: Record<string, unknown>
  createdAt: string
}

export interface SubscriptionActivityLog {
  id: string
  subscriptionId: string
  eventType: string
  summary: string
  source: string
  metadata: Record<string, unknown>
  createdAt: string
}

export interface ServicePlanRecord {
  id: string
  serviceId: string
  userId?: string | null
  planSlug: string
  planName: string
  planDescription: string | null
  billingCycle: BillingCycle
  regionCode: 'IN' | 'US' | 'EU' | 'GB' | 'CA' | 'AU'
  currency: string
  priceCents: number
  features: string[]
  sourceLabel: string
  sourceUrl: string
  lastVerifiedAt: string
  updatedAt: string
  supportsDirectCheckout: boolean
  isActive: boolean
  pricingUnavailable: boolean
  tierRank: number
}

export interface SubscriptionEvidenceRecord {
  id: string
  subscriptionId: string | null
  serviceId: string | null
  sourceType: 'gmail_email' | 'provider_api' | 'manual_receipt' | 'checkout_verified'
  detectedStatus: SubscriptionStatus | 'unverified'
  confidence: DetectionConfidence
  evidenceSummary: string
  messageId: string | null
  senderEmail: string | null
  subject: string | null
  observedAt: string
  metadata: Record<string, unknown>
}

export interface ServiceEvidenceCheckResult {
  serviceId: string
  serviceName: string
  evidenceStatus: 'gmail_verified' | 'provider_api_verified' | 'external_unverified'
  detectedStatus: string
  statusSource?: SubscriptionStatusSource
  confidence: DetectionConfidence
  providerIntegrationState: 'authorized_sandbox' | 'merchant_partnership_required'
  purchaseAvailability?: PurchaseAvailability
  summary: string
  matchedEmailSubject: string | null
  matchedSender: string | null
  matchedMessageId?: string | null
  duplicate?: {
    id: string
    name: string
    status: string
    amountCents: number
    currency: string
    billingCycle: string
    archivedAt: string | null
  } | null
}
