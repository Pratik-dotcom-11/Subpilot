export type BillingCycle =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'annual'
  | 'one_time'

export type SubscriptionStatus = 'active' | 'trial' | 'paused' | 'canceled'

export type SubscriptionCategory =
  | 'entertainment'
  | 'music'
  | 'productivity'
  | 'education'
  | 'cloud_storage'
  | 'software'
  | 'gaming'
  | 'fitness'
  | 'shopping'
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
  trialEndsAt?: string | null
  trialConvertsToPaid?: boolean
  paymentMethod?: string | null
  autoRenew?: boolean
  reminderDaysBefore?: number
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
