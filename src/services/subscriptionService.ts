import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import type { Database } from '@/integrations/supabase'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
  UpdateSubscriptionInput,
} from '@/types'
import { executeService, type ServiceResult } from './base'

type SubscriptionRow = Database['public']['Tables']['subscriptions']['Row']

const LOCAL_STORAGE_KEY = 'subpilot.local.subscriptions'

function readLocalSubscriptions(): Subscription[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Subscription[]) : []
  } catch {
    return []
  }
}

function writeLocalSubscriptions(items: readonly Subscription[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items))
}

function mapRowToSubscription(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    vendor: row.vendor,
    category: (row.category as SubscriptionCategory) || 'other',
    amountCents: row.amount_cents,
    currency: row.currency,
    billingCycle: row.billing_cycle as BillingCycle,
    status: row.status as SubscriptionStatus,
    nextBillingDate: row.next_billing_date,
    startedAt: row.started_at,
    canceledAt: row.canceled_at,
    autoRenew: row.auto_renew,
    reminderDaysBefore: row.reminder_days_before,
    notes: row.notes,
    websiteUrl: row.website_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const subscriptionService = {
  async list(userId: string | null): Promise<ServiceResult<Subscription[]>> {
    if (!supabase) {
      const local = readLocalSubscriptions().sort((a, b) =>
        a.nextBillingDate.localeCompare(b.nextBillingDate),
      )
      return { data: local, error: null }
    }
    if (!userId) {
      return { data: [], error: null }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('next_billing_date', { ascending: true })

      if (error) throw error
      return (data ?? []).map(mapRowToSubscription)
    }, 'Failed to load subscriptions.')
  },

  async create(
    userId: string | null,
    input: CreateSubscriptionInput,
  ): Promise<ServiceResult<Subscription>> {
    if (!supabase) {
      return executeService(async () => {
        const now = new Date().toISOString()
        const created: Subscription = {
          id:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `local-${Date.now()}`,
          userId: 'local-workspace',
          name: input.name.trim(),
          vendor: input.vendor?.trim() || null,
          category: input.category,
          amountCents: input.amountCents,
          currency: input.currency,
          billingCycle: input.billingCycle,
          status: input.status ?? 'active',
          nextBillingDate: input.nextBillingDate,
          startedAt: now.slice(0, 10),
          canceledAt: null,
          autoRenew: input.autoRenew ?? true,
          reminderDaysBefore: input.reminderDaysBefore ?? 3,
          notes: input.notes?.trim() || null,
          websiteUrl: input.websiteUrl?.trim() || null,
          createdAt: now,
          updatedAt: now,
        }
        const next = [...readLocalSubscriptions(), created]
        writeLocalSubscriptions(next)
        return created
      }, 'Failed to save local subscription.')
    }

    if (!userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in to add subscriptions.' },
      }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscriptions')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          vendor: input.vendor?.trim() ?? null,
          category: input.category,
          amount_cents: input.amountCents,
          currency: input.currency,
          billing_cycle: input.billingCycle,
          status: input.status ?? 'active',
          next_billing_date: input.nextBillingDate,
          auto_renew: input.autoRenew ?? true,
          reminder_days_before: input.reminderDaysBefore ?? 3,
          notes: input.notes?.trim() ?? null,
          website_url: input.websiteUrl?.trim() ?? null,
        })
        .select('*')
        .single()

      if (error) throw error
      return mapRowToSubscription(data)
    }, 'Failed to create subscription.')
  },

  async update(
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ): Promise<ServiceResult<Subscription>> {
    if (!supabase) {
      return executeService(async () => {
        const existing = readLocalSubscriptions()
        const target = existing.find((item) => item.id === subscriptionId)
        if (!target) {
          throw { code: 'NOT_FOUND', message: 'Subscription not found.' }
        }
        const updated: Subscription = {
          ...target,
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.vendor !== undefined ? { vendor: input.vendor?.trim() || null } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          ...(input.billingCycle !== undefined ? { billingCycle: input.billingCycle } : {}),
          ...(input.status !== undefined
            ? {
                status: input.status,
                canceledAt: input.status === 'canceled' ? new Date().toISOString() : null,
              }
            : {}),
          ...(input.nextBillingDate !== undefined
            ? { nextBillingDate: input.nextBillingDate }
            : {}),
          ...(input.autoRenew !== undefined ? { autoRenew: input.autoRenew } : {}),
          ...(input.reminderDaysBefore !== undefined
            ? { reminderDaysBefore: input.reminderDaysBefore }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
          ...(input.websiteUrl !== undefined
            ? { websiteUrl: input.websiteUrl?.trim() || null }
            : {}),
          updatedAt: new Date().toISOString(),
        }
        writeLocalSubscriptions(
          existing.map((item) => (item.id === subscriptionId ? updated : item)),
        )
        return updated
      }, 'Failed to update local subscription.')
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscriptions')
        .update({
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.vendor !== undefined ? { vendor: input.vendor?.trim() ?? null } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.amountCents !== undefined ? { amount_cents: input.amountCents } : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          ...(input.billingCycle !== undefined ? { billing_cycle: input.billingCycle } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.nextBillingDate !== undefined
            ? { next_billing_date: input.nextBillingDate }
            : {}),
          ...(input.autoRenew !== undefined ? { auto_renew: input.autoRenew } : {}),
          ...(input.reminderDaysBefore !== undefined
            ? { reminder_days_before: input.reminderDaysBefore }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes?.trim() ?? null } : {}),
          ...(input.websiteUrl !== undefined
            ? { website_url: input.websiteUrl?.trim() ?? null }
            : {}),
        })
        .eq('id', subscriptionId)
        .select('*')
        .single()

      if (error) throw error
      return mapRowToSubscription(data)
    }, 'Failed to update subscription.')
  },

  async remove(subscriptionId: string): Promise<ServiceResult<void>> {
    if (!supabase) {
      return executeService(async () => {
        const next = readLocalSubscriptions().filter((item) => item.id !== subscriptionId)
        writeLocalSubscriptions(next)
      }, 'Failed to delete local subscription.')
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client.from('subscriptions').delete().eq('id', subscriptionId)
      if (error) throw error
    }, 'Failed to delete subscription.')
  },
}
