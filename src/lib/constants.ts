import type { BillingCycle, SubscriptionCategory, SubscriptionStatus } from '@/types'

export const PRODUCT_IDENTITY = {
  name: 'Subpilot',
  tagline: 'Your subscriptions. Your money. Your decisions.',
  category: 'Personal Subscription Intelligence Platform',
} as const

export const ROUTES = {
  landing: '/',
  dashboard: '/overview',
  subscriptions: '/subscriptions',
  calendar: '/calendar',
  insights: '/insights',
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
  canceled: 'Canceled',
}

export const SUBSCRIPTION_CATEGORY_LABELS: Record<SubscriptionCategory, string> = {
  productivity: 'Productivity',
  entertainment: 'Entertainment',
  cloud_infrastructure: 'Cloud & Infrastructure',
  developer_tools: 'Developer Tools',
  ai_services: 'AI Services',
  finance: 'Finance',
  health_fitness: 'Health & Fitness',
  news_media: 'News & Media',
  utilities: 'Utilities',
  other: 'Other',
}
