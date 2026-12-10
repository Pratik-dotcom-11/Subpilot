import type {
  BillingCycle,
  DetectionCategoryStatus,
  EmailCategory,
  ImportanceLevel,
  PaymentIntegrationStatus,
  PaymentTransactionStatus,
  PaymentVerificationSource,
  ProviderIntegrationState,
  PurchaseAvailability,
  SatisfactionLevel,
  SubscriptionCategory,
  SubscriptionStatus,
  SubscriptionStatusSource,
  UsageFrequency,
  VerificationErrorCode,
} from '@/types'

export const PRODUCT_IDENTITY = {
  name: 'Subpilot',
  tagline: 'Your subscriptions. Your money. Your decisions.',
  category: 'Personal Subscription Intelligence Platform',
} as const

export const ROUTES = {
  landing: '/',
  dashboard: '/overview',
  subscriptions: '/subscriptions',
  subscriptionDetail: (id: string) => `/subscriptions/${id}`,
  import: '/import',
  plans: '/plans',
  payments: '/payments',
  calendar: '/calendar',
  analytics: '/analytics',
  insights: '/insights',
  valueEngine: '/value-engine',
  simulator: '/simulator',
  advisor: '/advisor',
  settings: '/settings',
  auth: '/auth',
  authCallback: '/auth/callback',
  onboarding: '/onboarding',
} as const

export const DEFAULT_CURRENCY = 'INR'

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-yearly',
  annual: 'Yearly',
  one_time: 'One-time',
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Active',
  trial: 'Trial',
  paused: 'Paused',
  canceled: 'Cancelled',
  expired: 'Expired',
  payment_failed: 'Payment failed',
  unknown: 'Unknown',
}

export const STATUS_SOURCE_LABELS: Record<SubscriptionStatusSource, string> = {
  provider_verified: 'Provider verified',
  gmail_evidence: 'Gmail evidence',
  user_confirmed: 'User confirmed',
  manually_entered: 'Manually entered',
}

export const PURCHASE_AVAILABILITY_LABELS: Record<PurchaseAvailability, string> = {
  direct_sandbox: 'Direct Sandbox Checkout',
  external_only: 'External Merchant Site',
  unavailable: 'Unavailable in-app',
}

export const INTEGRATION_STATE_LABELS: Record<ProviderIntegrationState, string> = {
  direct_provider_available: 'Direct provider integration available',
  gmail_discovery_available: 'Gmail-based discovery available',
  manual_tracking_only: 'Manual tracking only',
}

export const VERIFICATION_ERROR_LABELS: Record<VerificationErrorCode, string> = {
  EXPIRED_TOKEN: 'Expired OAuth token',
  REVOKED_PERMISSION: 'Permission revoked',
  PROVIDER_UNAVAILABLE: 'Provider unavailable',
  INVALID_RESPONSE: 'Invalid provider response',
  MISSING_SUBSCRIPTION_INFO: 'Missing billing info',
  OUTDATED_INFORMATION: 'Outdated verification',
  CONFLICTING_STATUS: 'Conflicting status sources',
}

export const DETECTION_STATUS_CATEGORY_LABELS: Record<DetectionCategoryStatus, string> = {
  verified_active: 'Verified active',
  likely_active: 'Likely active',
  possibly_expired: 'Possibly expired',
  cancelled: 'Cancelled',
  unknown: 'Unknown',
}

export const EMAIL_CATEGORY_LABELS: Record<EmailCategory, string> = {
  confirmation: 'Confirmation',
  receipt: 'Payment Receipt',
  recurring_billing: 'Recurring Billing',
  renewal_reminder: 'Renewal Reminder',
  trial_ending: 'Trial Ending',
  cancellation: 'Cancellation',
  invoice: 'Invoice',
  billing_failure: 'Billing Failure',
  plan_change: 'Plan Change',
}

export const PAYMENT_INTEGRATION_LABELS: Record<PaymentIntegrationStatus, string> = {
  direct_razorpay: 'Direct Sandbox Checkout',
  external_only: 'External Checkout',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentTransactionStatus, string> = {
  created: 'Created',
  checkout_initiated: 'Checkout initiated',
  upcoming: 'Upcoming',
  due: 'Due',
  pending: 'Pending',
  processing: 'Processing',
  successful: 'Successful',
  completed: 'Successful',
  failed: 'Failed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  unverified: 'Unverified',
}

export const PAYMENT_VERIFICATION_SOURCE_LABELS: Record<PaymentVerificationSource, string> = {
  merchant_verified: 'Merchant verified',
  payment_provider_verified: 'Payment provider verified',
  razorpay_verified: 'Payment provider verified',
  external_unverified: 'External checkout with unverified result',
  manual_user_record: 'Manually recorded',
  gmail_detected: 'Gmail evidence',
}

export const MERCHANT_INTEGRATION_LEVEL_LABELS: Record<
  'A_direct_authorized' | 'B_official_hosted_checkout' | 'C_official_external_page' | 'D_manual_tracking',
  string
> = {
  A_direct_authorized: 'Level A · Direct authorized checkout',
  B_official_hosted_checkout: 'Level B · Official hosted checkout / payment link',
  C_official_external_page: 'Level C · Official external subscription page',
  D_manual_tracking: 'Level D · Manual tracking only',
}

export const SUBSCRIPTION_CATEGORY_LABELS: Record<SubscriptionCategory, string> = {
  entertainment: 'Entertainment',
  music: 'Music',
  video_streaming: 'Video streaming',
  productivity: 'Productivity',
  ai_tools: 'AI tools',
  cloud_storage: 'Cloud storage',
  gaming: 'Gaming',
  education: 'Education',
  software: 'Software',
  fitness: 'Fitness',
  shopping: 'Shopping',
  other_memberships: 'Other memberships',
  other: 'Other',
}

export function getCategoryLabel(category: string): string {
  if (category in SUBSCRIPTION_CATEGORY_LABELS) {
    return SUBSCRIPTION_CATEGORY_LABELS[category as SubscriptionCategory]
  }
  return category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export const PAYMENT_METHOD_SUGGESTIONS = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'PayPal',
  'Apple Pay',
  'Google Pay',
] as const

export const USAGE_FREQUENCY_LABELS: Record<UsageFrequency, string> = {
  daily: 'Daily',
  several_times_a_week: 'Several times a week',
  weekly: 'Weekly',
  monthly: 'Monthly',
  rarely: 'Rarely',
  never: 'Never',
}

export const IMPORTANCE_LEVEL_LABELS: Record<ImportanceLevel, string> = {
  essential: 'Essential',
  important: 'Important',
  optional: 'Optional',
  not_important: 'Not important',
}

export const SATISFACTION_LEVEL_LABELS: Record<SatisfactionLevel, string> = {
  very_satisfied: 'Very satisfied',
  satisfied: 'Satisfied',
  neutral: 'Neutral',
  unsatisfied: 'Unsatisfied',
}
