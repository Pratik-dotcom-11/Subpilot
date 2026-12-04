export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'one_time'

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
  autoRenew: boolean
  reminderDaysBefore: number
  notes: string | null
  websiteUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface SubscriptionSummary {
  monthlySpendCents: number
  annualProjectedCents: number
  activeCount: number
  upcomingRenewalsCount: number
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
  autoRenew?: boolean
  reminderDaysBefore?: number
  notes?: string | null
  websiteUrl?: string | null
}

export type UpdateSubscriptionInput = Partial<CreateSubscriptionInput>
