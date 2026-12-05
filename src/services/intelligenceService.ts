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
import { DEFAULT_CURRENCY } from '@/lib/constants'
import type {
  DateFormatOption,
  PriceHistoryEntry,
  SavingsScenario,
  SubscriptionEvaluation,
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
        : Promise.resolve({ data: { monthly_budget_cents: monthlyBudgetCents } }),
    ])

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
        breakdown: evaluated.breakdown as unknown as Json,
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
  ): Promise<void> {
    if (entry.previousAmountCents === entry.newAmountCents) return
    if (!isValidCurrencyCode(entry.currency)) return

    const metrics = calculatePriceChangeMetrics(entry.previousAmountCents, entry.newAmountCents)
    const prefsRes = await this.getPreferences(userId)
    const alertsEnabled = prefsRes.data?.priceChangeAlertsEnabled ?? true

    const directionWord = metrics.direction === 'increase' ? 'increased' : 'decreased'
    const signSymbol = metrics.direction === 'increase' ? '+' : '-'
    const notifTitle = `Price ${directionWord}: ${entry.subscriptionName}`
    const notifBody = `Updated from ${formatCurrencyFromCents(metrics.previousAmountCents, entry.currency)} to ${formatCurrencyFromCents(metrics.newAmountCents, entry.currency)} (${signSymbol}${formatCurrencyFromCents(metrics.absoluteDifferenceCents, entry.currency)} · ${formatSignedPercentage(metrics.percentageDifference)}).`

    if (!supabase) {
      const list = readLocalJson<PriceHistoryEntry[]>(STORAGE_KEYS.priceHistory, [])
      const next: PriceHistoryEntry = {
        ...entry,
        id: `ph-${Date.now()}`,
        createdAt: new Date().toISOString(),
      }
      writeLocalJson(STORAGE_KEYS.priceHistory, [next, ...list])

      if (alertsEnabled) {
        const notifications = readLocalJson<UserNotificationRecord[]>(
          STORAGE_KEYS.notifications,
          [],
        )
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
      }
      return
    }

    if (!userId) return
    const client = requireSupabaseClient()

    const previousAmount = Number((metrics.previousAmountCents / 100).toFixed(2))
    const newAmount = Number((metrics.newAmountCents / 100).toFixed(2))

    await client.from('subscription_price_history').insert({
      user_id: userId,
      subscription_id: entry.subscriptionId,
      previous_amount: previousAmount,
      new_amount: newAmount,
      currency: entry.currency,
      effective_date: entry.effectiveOn,
    })

    if (alertsEnabled) {
      await client.from('notifications').insert({
        user_id: userId,
        title: notifTitle,
        body: notifBody,
        category: 'price_change',
      })
    }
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
        status: row.status,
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
        category: row.category,
        readAt: row.read_at,
        createdAt: row.created_at,
        source: 'database',
      }))
    }, 'Failed to load notifications.')
  },

  async markNotificationRead(userId: string | null, notificationId: string): Promise<void> {
    const readAt = new Date().toISOString()
    if (!supabase) {
      const list = readLocalJson<UserNotificationRecord[]>(STORAGE_KEYS.notifications, [])
      writeLocalJson(
        STORAGE_KEYS.notifications,
        list.map((n) => (n.id === notificationId ? { ...n, readAt } : n)),
      )
      return
    }
    if (!userId) return
    const client = requireSupabaseClient()
    await client
      .from('notifications')
      .update({ read_at: readAt })
      .eq('id', notificationId)
      .eq('user_id', userId)
  },

  async markAllNotificationsRead(userId: string | null): Promise<void> {
    const readAt = new Date().toISOString()
    if (!supabase) {
      const list = readLocalJson<UserNotificationRecord[]>(STORAGE_KEYS.notifications, [])
      writeLocalJson(
        STORAGE_KEYS.notifications,
        list.map((n) => ({ ...n, readAt: n.readAt ?? readAt })),
      )
      return
    }
    if (!userId) return
    const client = requireSupabaseClient()
    await client
      .from('notifications')
      .update({ read_at: readAt })
      .eq('user_id', userId)
      .is('read_at', null)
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
      const [profileRes, prefRes] = await Promise.all([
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
      ])

      if (profileRes.error) throw profileRes.error
      if (prefRes.error) throw prefRes.error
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
      defaultCurrency: DEFAULT_CURRENCY,
      monthlyBudgetCents: null,
      timezone: detectedTz,
      dateFormat: 'MMM d, yyyy',
      defaultReminderDays: 3,
      renewalRemindersEnabled: true,
      trialRemindersEnabled: true,
      priceChangeAlertsEnabled: true,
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
      const [profileRes, prefRes] = await Promise.all([
        client.from('profiles').select('*').eq('id', userId).maybeSingle(),
        client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
      ])

      return {
        fullName: profileRes.data?.full_name ?? '',
        email: profileRes.data?.email ?? email,
        defaultCurrency:
          prefRes.data?.default_currency ?? profileRes.data?.default_currency ?? DEFAULT_CURRENCY,
        monthlyBudgetCents: profileRes.data?.monthly_budget_cents ?? null,
        timezone: profileRes.data?.timezone || detectedTz,
        dateFormat: (prefRes.data?.date_format as DateFormatOption) ?? 'MMM d, yyyy',
        defaultReminderDays: prefRes.data?.default_reminder_days ?? 3,
        renewalRemindersEnabled: prefRes.data?.renewal_reminders_enabled ?? true,
        trialRemindersEnabled: prefRes.data?.trial_reminders_enabled ?? true,
        priceChangeAlertsEnabled: prefRes.data?.price_change_alerts_enabled ?? true,
        weeklyDigestEnabled: prefRes.data?.weekly_digest_enabled ?? true,
        onboardingCompleted: Boolean(profileRes.data?.onboarding_completed),
      }
    }, 'Failed to load workspace preferences.')
  },

  async savePreferences(
    userId: string | null,
    prefs: WorkspacePreferences,
    themeMode: 'light' | 'dark' | 'system',
  ): Promise<ServiceResult<WorkspacePreferences>> {
    if (!supabase) {
      return executeService(async () => {
        writeLocalJson(STORAGE_KEYS.preferences, prefs)
        return prefs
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
      const [profileRes, prefRes] = await Promise.all([
        client.from('profiles').upsert({
          id: userId,
          email: prefs.email || 'user@subpilot.app',
          full_name: prefs.fullName.trim() || null,
          default_currency: prefs.defaultCurrency,
          monthly_budget_cents: prefs.monthlyBudgetCents,
          timezone: prefs.timezone || 'Asia/Kolkata',
        }),
        client.from('user_preferences').upsert({
          user_id: userId,
          theme: themeMode,
          default_currency: prefs.defaultCurrency,
          default_reminder_days: prefs.defaultReminderDays,
          date_format: prefs.dateFormat,
          renewal_reminders_enabled: prefs.renewalRemindersEnabled,
          trial_reminders_enabled: prefs.trialRemindersEnabled,
          price_change_alerts_enabled: prefs.priceChangeAlertsEnabled,
          weekly_digest_enabled: prefs.weeklyDigestEnabled,
        }),
      ])

      if (profileRes.error) throw profileRes.error
      if (prefRes.error) throw prefRes.error
      return prefs
    }, 'Failed to save preferences.')
  },
}
