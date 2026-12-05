import {
  calculatePriceChangeMetrics,
  formatSignedPercentage,
  isValidCurrencyCode,
} from '@/features/price-intelligence/calculations'
import { requireSupabaseClient, supabase, type Json } from '@/integrations/supabase'
import {
  computeValueEvaluation,
  normalizeImportanceLevel,
  normalizeSatisfactionLevel,
  normalizeUsageFrequency,
  satisfactionToLegacyRating,
  type ValueEvaluationInput,
} from '@/features/value-engine/scoring'
import type { RecordedRenewalItem } from '@/features/analytics/reports'
import { env } from '@/lib/env'
import { DEFAULT_CURRENCY } from '@/lib/constants'
import { sanitizeExternalHttpUrl } from '@/utils/validation'
import type {
  BillingDisplayOption,
  DashboardViewOption,
  DateFormatOption,
  PriceHistoryEntry,
  SavingsScenario,
  SubscriptionEvaluation,
  ThemePreferenceMode,
  UserNotificationRecord,
  WorkspacePreferences,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { executeService, type ServiceResult } from './base'

const STORAGE_KEYS = {
  evaluations: 'subpilot.local.evaluations',
  priceHistory: 'subpilot.local.price_history',
  renewalRecords: 'subpilot.local.renewal_records',
  scenarios: 'subpilot.local.scenarios',
  notifications: 'subpilot.local.notifications',
  preferences: 'subpilot.local.preferences',
  advisorConversations: 'subpilot.local.ai_conversations',
  advisorMessages: 'subpilot.local.ai_messages',
} as const

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
}

export interface SubscriptionCostContext {
  monthlyCostCents: number
  annualizedCostCents: number
}

export interface AdvisorConversationRecord {
  id: string
  title: string
  provider: string | null
  createdAt: string
  updatedAt: string
}

export interface AdvisorMessageRecord {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  headline: string | null
  content: string
  bullets: string[]
  provider: string | null
  createdAt: string
}

export const intelligenceService = {
  async listEvaluationsMap(
    userId: string | null,
    costContextBySubId?: ReadonlyMap<string, SubscriptionCostContext>,
    monthlyBudgetCents?: number | null,
  ): Promise<Record<string, SubscriptionEvaluation>> {
    if (!supabase) {
      const stored = readLocalJson<Record<string, SubscriptionEvaluation>>(
        STORAGE_KEYS.evaluations,
        {},
      )
      if (!costContextBySubId && monthlyBudgetCents === undefined) {
        return stored
      }
      const hydrated: Record<string, SubscriptionEvaluation> = {}
      for (const [subId, ev] of Object.entries(stored)) {
        const costs = costContextBySubId?.get(subId)
        hydrated[subId] = computeValueEvaluation({
          usageFrequency: ev.usageFrequency,
          importance: ev.importance,
          satisfaction: ev.satisfaction,
          monthlyCostCents: costs?.monthlyCostCents ?? ev.monthlyCostCents ?? 0,
          annualizedCostCents: costs?.annualizedCostCents ?? ev.annualizedCostCents,
          monthlyBudgetCents:
            monthlyBudgetCents !== undefined ? monthlyBudgetCents : (ev.monthlyBudgetCents ?? null),
          updatedAt: ev.updatedAt,
        })
      }
      return hydrated
    }
    if (!userId) return {}

    const client = requireSupabaseClient()
    const [usageRes, scoresRes, profileRes] = await Promise.all([
      client.from('subscription_usage').select('*').eq('user_id', userId),
      client
        .from('subscription_health_scores')
        .select('*')
        .eq('user_id', userId)
        .order('computed_at', { ascending: false }),
      monthlyBudgetCents === undefined
        ? client.from('profiles').select('monthly_budget_cents').eq('id', userId).maybeSingle()
        : Promise.resolve({ data: { monthly_budget_cents: monthlyBudgetCents }, error: null }),
    ])

    if (usageRes.error) throw usageRes.error
    if (scoresRes.error) throw scoresRes.error
    if (profileRes.error) throw profileRes.error

    const resolvedBudget =
      monthlyBudgetCents !== undefined
        ? monthlyBudgetCents
        : (profileRes.data?.monthly_budget_cents ?? null)

    const latestScoreBySub = new Map<string, { computedAt: string }>()
    for (const row of scoresRes.data ?? []) {
      if (!latestScoreBySub.has(row.subscription_id)) {
        latestScoreBySub.set(row.subscription_id, {
          computedAt: row.computed_at,
        })
      }
    }

    const result: Record<string, SubscriptionEvaluation> = {}
    for (const usage of usageRes.data ?? []) {
      const costs = costContextBySubId?.get(usage.subscription_id)
      const stored = latestScoreBySub.get(usage.subscription_id)
      result[usage.subscription_id] = computeValueEvaluation({
        usageFrequency: normalizeUsageFrequency(usage.usage_frequency),
        importance: normalizeImportanceLevel(usage.importance),
        satisfaction: normalizeSatisfactionLevel(
          usage.satisfaction ?? usage.estimated_value_rating ?? 4,
        ),
        monthlyCostCents: costs?.monthlyCostCents ?? usage.monthly_cost_cents ?? 0,
        annualizedCostCents: costs?.annualizedCostCents,
        monthlyBudgetCents: resolvedBudget,
        updatedAt: stored?.computedAt ?? usage.updated_at,
      })
    }

    return result
  },

  async saveEvaluation(
    userId: string | null,
    subscriptionId: string,
    factors: ValueEvaluationInput,
  ): Promise<ServiceResult<SubscriptionEvaluation>> {
    const evaluated = computeValueEvaluation(factors)

    if (!supabase) {
      return executeService(async () => {
        const current = readLocalJson<Record<string, SubscriptionEvaluation>>(
          STORAGE_KEYS.evaluations,
          {},
        )
        current[subscriptionId] = evaluated
        writeLocalJson(STORAGE_KEYS.evaluations, current)
        return evaluated
      }, 'Failed to save subscription evaluation locally.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to save evaluations.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const legacyRating = satisfactionToLegacyRating(evaluated.satisfaction)

      const { data: existingUsage } = await client
        .from('subscription_usage')
        .select('id')
        .eq('user_id', userId)
        .eq('subscription_id', subscriptionId)
        .maybeSingle()

      if (existingUsage?.id) {
        const { error } = await client
          .from('subscription_usage')
          .update({
            usage_frequency: evaluated.usageFrequency,
            importance: evaluated.importance,
            satisfaction: evaluated.satisfaction,
            monthly_cost_cents: evaluated.monthlyCostCents,
            estimated_value_rating: legacyRating,
          })
          .eq('id', existingUsage.id)
        if (error) throw error
      } else {
        const { error } = await client.from('subscription_usage').insert({
          user_id: userId,
          subscription_id: subscriptionId,
          usage_frequency: evaluated.usageFrequency,
          importance: evaluated.importance,
          satisfaction: evaluated.satisfaction,
          monthly_cost_cents: evaluated.monthlyCostCents,
          estimated_value_rating: legacyRating,
        })
        if (error) throw error
      }

      const { error: scoreError } = await client.from('subscription_health_scores').insert({
        user_id: userId,
        subscription_id: subscriptionId,
        score: evaluated.score,
        classification: evaluated.classification,
        rationale: evaluated.rationale,
        breakdown: evaluated.breakdown as unknown as NonNullable<Json>,
        insights: evaluated.insights,
        monthly_cost_cents: evaluated.monthlyCostCents,
        annualized_cost_cents: evaluated.annualizedCostCents,
        budget_cents_snapshot: evaluated.monthlyBudgetCents,
      })
      if (scoreError) throw scoreError

      return evaluated
    }, 'Failed to save subscription evaluation.')
  },

  async recordPriceChange(
    userId: string | null,
    entry: Omit<PriceHistoryEntry, 'id' | 'createdAt'>,
  ): Promise<ServiceResult<{ recorded: boolean; notificationCreated: boolean }>> {
    if (entry.previousAmountCents === entry.newAmountCents) {
      return { data: { recorded: false, notificationCreated: false }, error: null }
    }
    if (!isValidCurrencyCode(entry.currency)) {
      return {
        data: null,
        error: { code: 'INVALID_CURRENCY', message: `Unsupported currency: ${entry.currency}` },
      }
    }

    const metrics = calculatePriceChangeMetrics(entry.previousAmountCents, entry.newAmountCents)
    const prefsRes = await this.getPreferences(userId)
    const alertsEnabled = prefsRes.data?.priceChangeAlertsEnabled ?? true

    const directionWord = metrics.direction === 'increase' ? 'increased' : 'decreased'
    const signSymbol = metrics.direction === 'increase' ? '+' : '-'
    const notifTitle = `Price ${directionWord}: ${entry.subscriptionName}`
    const notifBody = `Updated from ${formatCurrencyFromCents(metrics.previousAmountCents, entry.currency)} to ${formatCurrencyFromCents(metrics.newAmountCents, entry.currency)} (${signSymbol}${formatCurrencyFromCents(metrics.absoluteDifferenceCents, entry.currency)} · ${formatSignedPercentage(metrics.percentageDifference)}).`

    if (!supabase) {
      return executeService(async () => {
        const list = readLocalJson<PriceHistoryEntry[]>(STORAGE_KEYS.priceHistory, [])
        const next: PriceHistoryEntry = {
          ...entry,
          id: `ph-${Date.now()}`,
          createdAt: new Date().toISOString(),
        }
        writeLocalJson(STORAGE_KEYS.priceHistory, [next, ...list])

        let notificationCreated = false
        if (alertsEnabled) {
          const notifications = readLocalJson<UserNotificationRecord[]>(
            STORAGE_KEYS.notifications,
            [],
          )
          const todayPrefix = new Date().toISOString().slice(0, 10)
          const duplicateToday = notifications.some(
            (n) =>
              n.category === 'price_change' &&
              n.title === notifTitle &&
              n.body === notifBody &&
              n.createdAt.startsWith(todayPrefix),
          )
          if (!duplicateToday) {
            const nextNotif: UserNotificationRecord = {
              id: `notif-pc-${Date.now()}`,
              title: notifTitle,
              body: notifBody,
              category: 'price_change',
              readAt: null,
              createdAt: new Date().toISOString(),
              source: 'database',
            }
            writeLocalJson(STORAGE_KEYS.notifications, [nextNotif, ...notifications].slice(0, 30))
            notificationCreated = true
          }
        }
        return { recorded: true, notificationCreated }
      }, 'Failed to save local price history.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to record price changes.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const previousAmount = Number((metrics.previousAmountCents / 100).toFixed(2))
      const newAmount = Number((metrics.newAmountCents / 100).toFixed(2))

      const { error: historyError } = await client.from('subscription_price_history').insert({
        user_id: userId,
        subscription_id: entry.subscriptionId,
        previous_amount: previousAmount,
        new_amount: newAmount,
        currency: entry.currency,
        effective_date: entry.effectiveOn,
      })
      if (historyError) throw historyError

      let notificationCreated = false
      if (alertsEnabled) {
        const dayStartIso = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
        const { data: existingNotifs, error: checkError } = await client
          .from('notifications')
          .select('id')
          .eq('user_id', userId)
          .eq('category', 'price_change')
          .eq('title', notifTitle)
          .eq('body', notifBody)
          .gte('created_at', dayStartIso)
          .limit(1)
        if (checkError) throw checkError

        if (!existingNotifs || existingNotifs.length === 0) {
          const { error: notifError } = await client.from('notifications').insert({
            user_id: userId,
            title: notifTitle,
            body: notifBody,
            category: 'price_change',
          })
          if (notifError) throw notifError
          notificationCreated = true
        }
      }

      return { recorded: true, notificationCreated }
    }, 'Failed to record price change history.')
  },

  async listPriceHistory(
    userId: string | null,
    subNameMap: ReadonlyMap<string, string>,
  ): Promise<ServiceResult<PriceHistoryEntry[]>> {
    if (!supabase) {
      const local = readLocalJson<PriceHistoryEntry[]>(STORAGE_KEYS.priceHistory, [])
      return {
        data: local.map((item) => ({
          ...item,
          subscriptionName: subNameMap.get(item.subscriptionId) ?? item.subscriptionName,
        })),
        error: null,
      }
    }

    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_price_history')
        .select('*')
        .eq('user_id', userId)
        .order('effective_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) throw error
      return (data ?? []).map((row) => ({
        id: row.id,
        subscriptionId: row.subscription_id,
        subscriptionName: subNameMap.get(row.subscription_id) ?? 'Subscription',
        previousAmountCents: Math.round(Number(row.previous_amount) * 100),
        newAmountCents: Math.round(Number(row.new_amount) * 100),
        currency: row.currency,
        effectiveOn: row.effective_date,
        createdAt: row.created_at,
      }))
    }, 'Failed to load price history.')
  },

  async listSubscriptionPriceHistory(
    userId: string | null,
    subscriptionId: string,
    subscriptionName: string,
  ): Promise<ServiceResult<PriceHistoryEntry[]>> {
    if (!supabase) {
      const local = readLocalJson<PriceHistoryEntry[]>(STORAGE_KEYS.priceHistory, [])
      return {
        data: local
          .filter((item) => item.subscriptionId === subscriptionId)
          .map((item) => ({ ...item, subscriptionName })),
        error: null,
      }
    }

    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_price_history')
        .select('*')
        .eq('user_id', userId)
        .eq('subscription_id', subscriptionId)
        .order('effective_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error
      return (data ?? []).map((row) => ({
        id: row.id,
        subscriptionId: row.subscription_id,
        subscriptionName,
        previousAmountCents: Math.round(Number(row.previous_amount) * 100),
        newAmountCents: Math.round(Number(row.new_amount) * 100),
        currency: row.currency,
        effectiveOn: row.effective_date,
        createdAt: row.created_at,
      }))
    }, 'Failed to load subscription price history.')
  },

  async listRenewalRecords(
    userId: string | null,
  ): Promise<ServiceResult<RecordedRenewalItem[]>> {
    if (!supabase) {
      return {
        data: readLocalJson<RecordedRenewalItem[]>(STORAGE_KEYS.renewalRecords, []),
        error: null,
      }
    }
    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('renewal_records')
        .select('id, subscription_id, billed_on, amount_cents, currency, status')
        .eq('user_id', userId)
        .order('billed_on', { ascending: false })
        .limit(200)

      if (error) throw error
      return (data ?? []).map((row) => ({
        id: row.id,
        subscriptionId: row.subscription_id,
        billedOn: row.billed_on,
        amountCents: row.amount_cents,
        currency: row.currency,
        status: row.status as RecordedRenewalItem['status'],
      }))
    }, 'Failed to load historical renewal records.')
  },

  async listScenarios(userId: string | null): Promise<ServiceResult<SavingsScenario[]>> {
    if (!supabase) {
      return {
        data: readLocalJson<SavingsScenario[]>(STORAGE_KEYS.scenarios, []),
        error: null,
      }
    }
    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('savings_scenarios')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10)

      if (error) throw error
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        excludedSubscriptionIds: row.excluded_subscription_ids,
        projectedAnnualSavingsCents: row.projected_annual_savings_cents,
        createdAt: row.created_at,
      }))
    }, 'Failed to load saved scenarios.')
  },

  async saveScenario(
    userId: string | null,
    input: {
      name: string
      excludedSubscriptionIds: string[]
      projectedAnnualSavingsCents: number
    },
  ): Promise<ServiceResult<SavingsScenario>> {
    if (!supabase) {
      return executeService(async () => {
        const created: SavingsScenario = {
          id: `sc-${Date.now()}`,
          name: input.name.trim(),
          excludedSubscriptionIds: input.excludedSubscriptionIds,
          projectedAnnualSavingsCents: input.projectedAnnualSavingsCents,
          createdAt: new Date().toISOString(),
        }
        const existing = readLocalJson<SavingsScenario[]>(STORAGE_KEYS.scenarios, [])
        writeLocalJson(STORAGE_KEYS.scenarios, [created, ...existing].slice(0, 10))
        return created
      }, 'Failed to save simulation scenario locally.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to save scenarios.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('savings_scenarios')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          excluded_subscription_ids: input.excludedSubscriptionIds,
          projected_annual_savings_cents: Math.max(0, input.projectedAnnualSavingsCents),
        })
        .select('*')
        .single()

      if (error) throw error
      return {
        id: data.id,
        name: data.name,
        excludedSubscriptionIds: data.excluded_subscription_ids,
        projectedAnnualSavingsCents: data.projected_annual_savings_cents,
        createdAt: data.created_at,
      }
    }, 'Failed to save simulation scenario.')
  },

  async listNotifications(userId: string | null): Promise<ServiceResult<UserNotificationRecord[]>> {
    if (!supabase) {
      return {
        data: readLocalJson<UserNotificationRecord[]>(STORAGE_KEYS.notifications, []),
        error: null,
      }
    }
    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        category: row.category as UserNotificationRecord['category'],
        readAt: row.read_at,
        createdAt: row.created_at,
        source: 'database',
      }))
    }, 'Failed to load notifications.')
  },

  async markNotificationRead(
    userId: string | null,
    notificationId: string,
  ): Promise<ServiceResult<void>> {
    const readAt = new Date().toISOString()
    if (!supabase) {
      return executeService(async () => {
        const list = readLocalJson<UserNotificationRecord[]>(STORAGE_KEYS.notifications, [])
        writeLocalJson(
          STORAGE_KEYS.notifications,
          list.map((n) => (n.id === notificationId ? { ...n, readAt } : n)),
        )
      }, 'Failed to update notification state locally.')
    }
    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to manage notifications.' },
      }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client
        .from('notifications')
        .update({ read_at: readAt })
        .eq('id', notificationId)
        .eq('user_id', userId)
      if (error) throw error
    }, 'Failed to mark notification as read.')
  },

  async markAllNotificationsRead(userId: string | null): Promise<ServiceResult<void>> {
    const readAt = new Date().toISOString()
    if (!supabase) {
      return executeService(async () => {
        const list = readLocalJson<UserNotificationRecord[]>(STORAGE_KEYS.notifications, [])
        writeLocalJson(
          STORAGE_KEYS.notifications,
          list.map((n) => ({ ...n, readAt: n.readAt ?? readAt })),
        )
      }, 'Failed to update notifications locally.')
    }
    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to manage notifications.' },
      }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client
        .from('notifications')
        .update({ read_at: readAt })
        .eq('user_id', userId)
        .is('read_at', null)
      if (error) throw error
    }, 'Failed to mark all notifications as read.')
  },

  async getOnboardingStatus(userId: string | null): Promise<boolean> {
    if (!supabase) {
      const stored = readLocalJson<Partial<WorkspacePreferences>>(STORAGE_KEYS.preferences, {})
      return Boolean(stored.onboardingCompleted)
    }
    if (!userId) return false
    const client = requireSupabaseClient()
    const { data, error } = await client
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', userId)
      .maybeSingle()

    if (error || !data) return false
    return Boolean(data.onboarding_completed)
  },

  async completeOnboarding(
    userId: string | null,
    input: {
      email: string
      fullName: string
      defaultCurrency: string
      monthlyBudgetCents: number | null
      timezone: string
      renewalRemindersEnabled: boolean
      trialRemindersEnabled: boolean
      defaultReminderDays: number
    },
  ): Promise<ServiceResult<void>> {
    const completedAt = new Date().toISOString()

    if (!supabase) {
      return executeService(async () => {
        const current = readLocalJson<Partial<WorkspacePreferences>>(STORAGE_KEYS.preferences, {})
        writeLocalJson(STORAGE_KEYS.preferences, {
          ...current,
          fullName: input.fullName.trim(),
          email: input.email,
          defaultCurrency: input.defaultCurrency,
          monthlyBudgetCents: input.monthlyBudgetCents,
          timezone: input.timezone,
          renewalRemindersEnabled: input.renewalRemindersEnabled,
          trialRemindersEnabled: input.trialRemindersEnabled,
          defaultReminderDays: input.defaultReminderDays,
          onboardingCompleted: true,
        })
      }, 'Failed to save local onboarding preferences.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to complete onboarding.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const [profileRes, prefRes, notifPrefRes] = await Promise.all([
        client.from('profiles').upsert({
          id: userId,
          email: input.email || 'user@subpilot.app',
          full_name: input.fullName.trim() || null,
          default_currency: input.defaultCurrency,
          monthly_budget_cents: input.monthlyBudgetCents,
          timezone: input.timezone,
          onboarding_completed: true,
          onboarding_completed_at: completedAt,
        }),
        client.from('user_preferences').upsert({
          user_id: userId,
          default_currency: input.defaultCurrency,
          default_reminder_days: input.defaultReminderDays,
          renewal_reminders_enabled: input.renewalRemindersEnabled,
          trial_reminders_enabled: input.trialRemindersEnabled,
        }),
        client.from('notification_preferences').upsert({
          user_id: userId,
          default_reminder_days: input.defaultReminderDays,
          renewal_reminders_enabled: input.renewalRemindersEnabled,
          trial_reminders_enabled: input.trialRemindersEnabled,
        }),
      ])

      if (profileRes.error) throw profileRes.error
      if (prefRes.error) throw prefRes.error
      if (notifPrefRes.error) throw notifPrefRes.error
    }, 'Failed to complete workspace onboarding.')
  },

  async getPreferences(
    userId: string | null,
    email = '',
  ): Promise<ServiceResult<WorkspacePreferences>> {
    const detectedTz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
        : 'Asia/Kolkata'

    const defaults: WorkspacePreferences = {
      fullName: '',
      email,
      avatarUrl: '',
      accountCreatedAt: null,
      theme: 'light',
      defaultCurrency: DEFAULT_CURRENCY,
      monthlyBudgetCents: null,
      timezone: detectedTz,
      dateFormat: 'MMM d, yyyy',
      preferredDashboardView: 'overview',
      defaultBillingDisplay: 'monthly_equivalent',
      defaultReminderDays: 3,
      renewalRemindersEnabled: true,
      trialRemindersEnabled: true,
      priceChangeAlertsEnabled: true,
      emailNotificationsEnabled: true,
      inAppNotificationsEnabled: true,
      weeklyDigestEnabled: true,
      onboardingCompleted: false,
    }

    if (!supabase) {
      const stored = readLocalJson<Partial<WorkspacePreferences>>(STORAGE_KEYS.preferences, {})
      return { data: { ...defaults, ...stored, email: email || stored.email || '' }, error: null }
    }

    if (!userId) return { data: defaults, error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const [profileRes, prefRes, notifPrefRes, authUserRes] = await Promise.all([
        client.from('profiles').select('*').eq('id', userId).maybeSingle(),
        client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
        client.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle(),
        client.auth.getUser(),
      ])

      if (profileRes.error) throw profileRes.error
      if (prefRes.error) throw prefRes.error
      if (notifPrefRes.error) throw notifPrefRes.error

      const oauthAvatar =
        typeof authUserRes.data.user?.user_metadata?.avatar_url === 'string'
          ? authUserRes.data.user.user_metadata.avatar_url
          : ''

      return {
        fullName: profileRes.data?.full_name ?? '',
        email: profileRes.data?.email ?? email,
        avatarUrl: profileRes.data?.avatar_url ?? oauthAvatar,
        accountCreatedAt: authUserRes.data.user?.created_at ?? profileRes.data?.created_at ?? null,
        theme: (prefRes.data?.theme as ThemePreferenceMode) ?? 'light',
        defaultCurrency:
          prefRes.data?.default_currency ?? profileRes.data?.default_currency ?? DEFAULT_CURRENCY,
        monthlyBudgetCents: profileRes.data?.monthly_budget_cents ?? null,
        timezone: profileRes.data?.timezone || detectedTz,
        dateFormat: (prefRes.data?.date_format as DateFormatOption) ?? 'MMM d, yyyy',
        preferredDashboardView:
          (prefRes.data?.preferred_dashboard_view as DashboardViewOption) ?? 'overview',
        defaultBillingDisplay:
          (prefRes.data?.default_billing_display as BillingDisplayOption) ?? 'monthly_equivalent',
        defaultReminderDays:
          notifPrefRes.data?.default_reminder_days ?? prefRes.data?.default_reminder_days ?? 3,
        renewalRemindersEnabled:
          notifPrefRes.data?.renewal_reminders_enabled ??
          prefRes.data?.renewal_reminders_enabled ??
          true,
        trialRemindersEnabled:
          notifPrefRes.data?.trial_reminders_enabled ??
          prefRes.data?.trial_reminders_enabled ??
          true,
        priceChangeAlertsEnabled:
          notifPrefRes.data?.price_change_alerts_enabled ??
          prefRes.data?.price_change_alerts_enabled ??
          true,
        emailNotificationsEnabled:
          notifPrefRes.data?.email_notifications_enabled ??
          prefRes.data?.email_notifications_enabled ??
          true,
        inAppNotificationsEnabled:
          notifPrefRes.data?.in_app_notifications_enabled ??
          prefRes.data?.in_app_notifications_enabled ??
          true,
        weeklyDigestEnabled:
          notifPrefRes.data?.weekly_digest_enabled ??
          prefRes.data?.weekly_digest_enabled ??
          true,
        onboardingCompleted: Boolean(profileRes.data?.onboarding_completed),
      }
    }, 'Failed to load workspace preferences.')
  },

  async savePreferences(
    userId: string | null,
    prefs: WorkspacePreferences,
    themeMode: 'light' | 'dark' | 'system',
    options?: { syncAuthMetadata?: boolean },
  ): Promise<ServiceResult<WorkspacePreferences>> {
    const nextPrefs: WorkspacePreferences = {
      ...prefs,
      theme: themeMode,
    }

    if (!supabase) {
      return executeService(async () => {
        writeLocalJson(STORAGE_KEYS.preferences, nextPrefs)
        return nextPrefs
      }, 'Failed to save preferences locally.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to save preferences.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const rawAvatar = nextPrefs.avatarUrl.trim()
      const safeAvatarUrl = rawAvatar ? sanitizeExternalHttpUrl(rawAvatar) : null
      if (rawAvatar && !safeAvatarUrl) {
        throw {
          code: 'INVALID_AVATAR_URL',
          message: 'Profile avatar URL must use a valid http:// or https:// link.',
        }
      }

      const [profileRes, prefRes, notifPrefRes] = await Promise.all([
        client.from('profiles').upsert({
          id: userId,
          email: nextPrefs.email || 'user@subpilot.app',
          full_name: nextPrefs.fullName.trim() || null,
          avatar_url: safeAvatarUrl,
          default_currency: nextPrefs.defaultCurrency,
          monthly_budget_cents: nextPrefs.monthlyBudgetCents,
          timezone: nextPrefs.timezone || 'Asia/Kolkata',
        }),
        client.from('user_preferences').upsert({
          user_id: userId,
          theme: themeMode,
          default_currency: nextPrefs.defaultCurrency,
          default_reminder_days: nextPrefs.defaultReminderDays,
          date_format: nextPrefs.dateFormat,
          preferred_dashboard_view: nextPrefs.preferredDashboardView,
          default_billing_display: nextPrefs.defaultBillingDisplay,
          renewal_reminders_enabled: nextPrefs.renewalRemindersEnabled,
          trial_reminders_enabled: nextPrefs.trialRemindersEnabled,
          price_change_alerts_enabled: nextPrefs.priceChangeAlertsEnabled,
          email_notifications_enabled: nextPrefs.emailNotificationsEnabled,
          in_app_notifications_enabled: nextPrefs.inAppNotificationsEnabled,
          weekly_digest_enabled: nextPrefs.weeklyDigestEnabled,
        }),
        client.from('notification_preferences').upsert({
          user_id: userId,
          default_reminder_days: nextPrefs.defaultReminderDays,
          renewal_reminders_enabled: nextPrefs.renewalRemindersEnabled,
          trial_reminders_enabled: nextPrefs.trialRemindersEnabled,
          price_change_alerts_enabled: nextPrefs.priceChangeAlertsEnabled,
          email_notifications_enabled: nextPrefs.emailNotificationsEnabled,
          in_app_notifications_enabled: nextPrefs.inAppNotificationsEnabled,
          weekly_digest_enabled: nextPrefs.weeklyDigestEnabled,
        }),
      ])

      if (profileRes.error) throw profileRes.error
      if (prefRes.error) throw prefRes.error
      if (notifPrefRes.error) throw notifPrefRes.error

      if (options?.syncAuthMetadata !== false) {
        // Sync display name / avatar to Auth metadata (best effort)
        await client.auth.updateUser({
          data: {
            full_name: nextPrefs.fullName.trim() || null,
            avatar_url: safeAvatarUrl,
          },
        })
      }

      return nextPrefs
    }, 'Failed to save preferences.')
  },

  async listAdvisorConversations(
    userId: string | null,
  ): Promise<ServiceResult<AdvisorConversationRecord[]>> {
    if (!supabase) {
      const stored = readLocalJson<AdvisorConversationRecord[]>(STORAGE_KEYS.advisorConversations, [])
      return {
        data: [...stored].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        error: null,
      }
    }

    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('ai_conversations')
        .select('id, title, provider, created_at, updated_at')
        .eq('user_id', userId)
        .is('archived_at', null)
        .order('updated_at', { ascending: false })
        .limit(25)

      if (error) throw error

      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.title,
        provider: row.provider,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))
    }, 'Failed to load AI conversations.')
  },

  async createAdvisorConversation(
    userId: string | null,
    title = 'Subscription Advisor Chat',
    provider: string | null = null,
  ): Promise<ServiceResult<AdvisorConversationRecord>> {
    const cleanTitle = title.trim().slice(0, 120) || 'Subscription Advisor Chat'
    const now = new Date().toISOString()

    if (!supabase) {
      return executeService(async () => {
        const current = readLocalJson<AdvisorConversationRecord[]>(
          STORAGE_KEYS.advisorConversations,
          [],
        )
        const created: AdvisorConversationRecord = {
          id: crypto.randomUUID(),
          title: cleanTitle,
          provider,
          createdAt: now,
          updatedAt: now,
        }
        writeLocalJson(STORAGE_KEYS.advisorConversations, [created, ...current])
        return created
      }, 'Failed to create local AI conversation.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to start an advisor conversation.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('ai_conversations')
        .insert({
          user_id: userId,
          title: cleanTitle,
          provider,
        })
        .select('id, title, provider, created_at, updated_at')
        .single()

      if (error) throw error

      return {
        id: data.id,
        title: data.title,
        provider: data.provider,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      }
    }, 'Failed to create AI conversation.')
  },

  async listAdvisorMessages(
    userId: string | null,
    conversationId: string,
  ): Promise<ServiceResult<AdvisorMessageRecord[]>> {
    if (!supabase) {
      const stored = readLocalJson<AdvisorMessageRecord[]>(STORAGE_KEYS.advisorMessages, [])
      return {
        data: stored
          .filter((msg) => msg.conversationId === conversationId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        error: null,
      }
    }

    if (!userId) return { data: [], error: null }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('ai_messages')
        .select('id, conversation_id, role, headline, content, bullets, provider, created_at')
        .eq('user_id', userId)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })

      if (error) throw error

      return (data ?? []).map((row) => ({
        id: row.id,
        conversationId: row.conversation_id,
        role: row.role === 'assistant' ? 'assistant' : 'user',
        headline: row.headline,
        content: row.content,
        bullets: row.bullets ?? [],
        provider: row.provider,
        createdAt: row.created_at,
      }))
    }, 'Failed to load AI conversation messages.')
  },

  async appendAdvisorTurn(
    userId: string | null,
    conversationId: string,
    turn: {
      prompt: string
      answer: { headline: string; summary: string; bullets: string[] }
      provider: string | null
    },
  ): Promise<ServiceResult<AdvisorMessageRecord[]>> {
    const now = new Date().toISOString()

    if (!supabase) {
      return executeService(async () => {
        const current = readLocalJson<AdvisorMessageRecord[]>(STORAGE_KEYS.advisorMessages, [])
        const userMsg: AdvisorMessageRecord = {
          id: crypto.randomUUID(),
          conversationId,
          role: 'user',
          headline: null,
          content: turn.prompt,
          bullets: [],
          provider: turn.provider,
          createdAt: now,
        }
        const assistantMsg: AdvisorMessageRecord = {
          id: crypto.randomUUID(),
          conversationId,
          role: 'assistant',
          headline: turn.answer.headline,
          content: turn.answer.summary,
          bullets: turn.answer.bullets,
          provider: turn.provider,
          createdAt: new Date(Date.now() + 1).toISOString(),
        }
        writeLocalJson(STORAGE_KEYS.advisorMessages, [...current, userMsg, assistantMsg])
        return [userMsg, assistantMsg]
      }, 'Failed to save advisor messages locally.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to save advisor messages.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('ai_messages')
        .insert([
          {
            user_id: userId,
            conversation_id: conversationId,
            role: 'user',
            headline: null,
            content: turn.prompt,
            bullets: [],
            provider: turn.provider,
          },
          {
            user_id: userId,
            conversation_id: conversationId,
            role: 'assistant',
            headline: turn.answer.headline,
            content: turn.answer.summary,
            bullets: turn.answer.bullets,
            provider: turn.provider,
          },
        ])
        .select('id, conversation_id, role, headline, content, bullets, provider, created_at')

      if (error) throw error

      const { data: convoRow } = await client
        .from('ai_conversations')
        .select('title')
        .eq('id', conversationId)
        .eq('user_id', userId)
        .maybeSingle()

      const nextTitle =
        convoRow?.title === 'Subscription Advisor Chat'
          ? turn.prompt.trim().slice(0, 60) || 'Subscription Advisor Chat'
          : undefined

      const { error: convoUpdateError } = await client
        .from('ai_conversations')
        .update({
          ...(nextTitle ? { title: nextTitle } : {}),
          provider: turn.provider,
          updated_at: now,
        })
        .eq('id', conversationId)
        .eq('user_id', userId)

      if (convoUpdateError) throw convoUpdateError

      return (data ?? []).map((row) => ({
        id: row.id,
        conversationId: row.conversation_id,
        role: row.role === 'assistant' ? 'assistant' : 'user',
        headline: row.headline,
        content: row.content,
        bullets: row.bullets ?? [],
        provider: row.provider,
        createdAt: row.created_at,
      }))
    }, 'Failed to save AI advisor turn.')
  },

  async deleteAdvisorConversation(
    userId: string | null,
    conversationId: string,
  ): Promise<ServiceResult<void>> {
    if (!supabase) {
      return executeService(async () => {
        const convos = readLocalJson<AdvisorConversationRecord[]>(
          STORAGE_KEYS.advisorConversations,
          [],
        ).filter((item) => item.id !== conversationId)
        const msgs = readLocalJson<AdvisorMessageRecord[]>(STORAGE_KEYS.advisorMessages, []).filter(
          (item) => item.conversationId !== conversationId,
        )
        writeLocalJson(STORAGE_KEYS.advisorConversations, convos)
        writeLocalJson(STORAGE_KEYS.advisorMessages, msgs)
      }, 'Failed to delete local AI conversation.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to delete an advisor conversation.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client
        .from('ai_conversations')
        .delete()
        .eq('id', conversationId)
        .eq('user_id', userId)

      if (error) throw error
    }, 'Failed to delete AI conversation.')
  },

  async deleteAccountAndData(
    userId: string | null,
    confirmation: string,
    reason?: string,
  ): Promise<
    ServiceResult<{ workspacePurged: boolean; authDeleted: boolean; message: string }>
  > {
    if (confirmation.trim() !== 'DELETE') {
      return {
        data: null,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Type DELETE exactly to confirm account and data deletion.',
        },
      }
    }

    if (!supabase) {
      return executeService(async () => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('subpilot.local.subscriptions')
          for (const key of Object.values(STORAGE_KEYS)) {
            window.localStorage.removeItem(key)
          }
        }
        return {
          workspacePurged: true,
          authDeleted: true,
          message: 'Local workspace data cleared completely.',
        }
      }, 'Failed to clear local workspace data.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in required before deleting an account.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data: sessionData } = await client.auth.getSession()
      const token = sessionData.session?.access_token

      if (token && env.supabaseUrl && env.supabaseAnonKey) {
        try {
          const response = await fetch(`${env.supabaseUrl}/functions/v1/delete-account`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
              apikey: env.supabaseAnonKey,
            },
            body: JSON.stringify({ confirmation: 'DELETE', reason }),
          })

          if (response.ok) {
            const payload = (await response.json()) as {
              workspacePurged?: boolean
              authDeleted?: boolean
              message?: string
            }
            await client.auth.signOut({ scope: payload.authDeleted ? 'local' : 'global' })
            return {
              workspacePurged: Boolean(payload.workspacePurged ?? true),
              authDeleted: Boolean(payload.authDeleted),
              message:
                payload.message ??
                'Your workspace data has been permanently removed.',
            }
          }
        } catch {
          // Fall back to user-scoped RLS purge RPC below
        }
      }

      const { data: userRes } = await client.auth.getUser()
      await client.from('account_deletion_requests').insert({
        user_id: userId,
        email: userRes.user?.email ?? '',
        reason: reason?.trim() || null,
        status: 'pending',
      })

      const { error: purgeErr } = await client.rpc('purge_user_workspace_data')
      if (purgeErr) throw purgeErr

      await client.auth.signOut()
      return {
        workspacePurged: true,
        authDeleted: false,
        message:
          'All user-owned subscription records and settings were deleted. Deploy the delete-account Edge Function with SUPABASE_SERVICE_ROLE_KEY to also remove the Auth identity automatically.',
      }
    }, 'Failed to complete account deletion.')
  },
}
