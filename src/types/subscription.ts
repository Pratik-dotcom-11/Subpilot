export type BillingCycle =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'annual'
  | 'one_time'

export type SubscriptionStatus = 'active' | 'trial' | 'paused' | 'canceled'

export type SubscriptionCategory =
  | 'productivity'
  | 'entertainment'
  | 'cloud_infrastructure'
  | 'developer_tools'
  | 'ai_services'
  | 'finance'
  | 'health_fitness'
  | 'news_media'
  | 'utilities'
  | 'other'

export type UsageFrequency = 'daily' | 'weekly' | 'monthly' | 'rarely' | 'unused'

export type ImportanceLevel = 'high' | 'medium' | 'low'

export type AffordabilityLevel = 'comfortable' | 'moderate' | 'tight'

export type HealthClassification =
  | 'High Value'
  | 'Good Value'
  | 'Review Recommended'
  | 'Low Value'

export interface SubscriptionEvaluation {
  usageFrequency: UsageFrequency
  importance: ImportanceLevel
  satisfaction: number // 1..5
  affordability: AffordabilityLevel
  score: number // 0..100
  classification: HealthClassification
  rationale: string
  suggestedAction: string
  updatedAt: string
}

export interface Subscription {
  id: string
  userId: string
  name: string
  vendor: string | null
  category: SubscriptionCategory
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  status: SubscriptionStatus
  nextBillingDate: string
  startedAt: string | null
  canceledAt: string | null
  archivedAt: string | null
  paymentMethod: string | null
  autoRenew: boolean
  reminderDaysBefore: number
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
  upcomingRenewalsCount: number
  potentialAnnualSavingsCents: number
  currency: string
}

export interface CreateSubscriptionInput {
  name: string
  vendor?: string | null
  category: SubscriptionCategory
  amountCents: number
  currency: string
  billingCycle: BillingCycle
  status?: SubscriptionStatus
  nextBillingDate: string
  startedAt?: string | null
  paymentMethod?: string | null
  autoRenew?: boolean
  reminderDaysBefore?: number
  notes?: string | null
  websiteUrl?: string | null
  evaluation?: {
    usageFrequency: UsageFrequency
    importance: ImportanceLevel
    satisfaction: number
    affordability: AffordabilityLevel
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

export interface WorkspacePreferences {
  fullName: string
  email: string
  defaultCurrency: string
  monthlyBudgetCents: number | null
  timezone: string
  dateFormat: DateFormatOption
  defaultReminderDays: number
  renewalRemindersEnabled: boolean
  trialRemindersEnabled: boolean
  weeklyDigestEnabled: boolean
  onboardingCompleted?: boolean
}
