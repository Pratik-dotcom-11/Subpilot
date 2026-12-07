import type { Database } from '@/integrations/supabase'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  Subscription,
  SubscriptionCategory,
  SubscriptionEvaluation,
  SubscriptionStatus,
  UpdateSubscriptionInput,
} from '@/types'
import { normalizeToAnnualCents, normalizeToMonthlyCents } from '@/utils/currency'
import { sanitizeExternalHttpUrl, validateSubscriptionMutationInput } from '@/utils/validation'
import { executeService, type ServiceResult } from './base'
import { intelligenceService, type SubscriptionCostContext } from './intelligenceService'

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

function mapRowToSubscription(
  row: SubscriptionRow,
  evaluation?: SubscriptionEvaluation | null,
): Subscription {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    vendor: row.vendor,
    planName: row.plan_name ?? null,
    category: (row.category as SubscriptionCategory) || 'other',
    amountCents: row.amount_cents,
    currency: row.currency,
    billingCycle: row.billing_cycle as BillingCycle,
    status: row.status as SubscriptionStatus,
    nextBillingDate: row.next_billing_date,
    startedAt: row.started_at,
    trialEndsAt: row.trial_ends_at ?? null,
    trialConvertsToPaid: Boolean(row.trial_converts_to_paid),
    canceledAt: row.canceled_at,
    archivedAt: row.archived_at ?? null,
    paymentMethod: row.payment_method ?? null,
    autoRenew: row.auto_renew,
    reminderDaysBefore: row.reminder_days_before,
    source: (row.source as Subscription['source']) || 'manual',
    paymentIntegrationStatus:
      (row.payment_integration_status as Subscription['paymentIntegrationStatus']) ||
      'external_only',
    billingDay: row.billing_day ?? null,
    receiptStoragePath: row.receipt_storage_path ?? null,
    serviceId: row.service_id ?? null,
    planId: row.plan_id ?? null,
    evidenceStatus: (row.evidence_status as Subscription['evidenceStatus']) ?? 'unverified',
    statusSource: (row.status_source as Subscription['statusSource']) ?? 'manually_entered',
    integrationState:
      (row.integration_state as Subscription['integrationState']) ?? 'manual_tracking_only',
    verificationConfidence:
      (row.verification_confidence as Subscription['verificationConfidence']) ?? 'low',
    verificationConfidenceScore: row.verification_confidence_score ?? 35,
    verificationEvidenceRef: row.verification_evidence_ref ?? null,
    nextVerificationAt: row.next_verification_at ?? null,
    verificationErrorCode:
      (row.verification_error_code as Subscription['verificationErrorCode']) ?? null,
    verificationErrorMessage: row.verification_error_message ?? null,
    statusConflictSummary: row.status_conflict_summary ?? null,
    logoUrl: row.logo_url ?? null,
    lastEvidenceCheckedAt: row.last_evidence_checked_at ?? null,
    notes: row.notes,
    websiteUrl: row.website_url,
    evaluation: evaluation ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export interface SubscriptionListPageQuery {
  page?: number
  pageSize?: number
  category?: string
  billingCycle?: BillingCycle | 'all'
  status?: SubscriptionStatus | 'all'
  search?: string
  sortBy?: 'next_billing_date' | 'amount_cents' | 'name'
  ascending?: boolean
}

export interface SubscriptionListPageResult {
  items: Subscription[]
  totalCount: number
  page: number
  pageSize: number
}

async function hydrateSupabaseRows(
  userId: string,
  rows: readonly SubscriptionRow[],
): Promise<Subscription[]> {
  if (rows.length === 0) return []
  const costMap = new Map<string, SubscriptionCostContext>(
    rows.map((row) => [
      row.id,
      {
        monthlyCostCents: normalizeToMonthlyCents(
          row.amount_cents,
          row.billing_cycle as BillingCycle,
        ),
        annualizedCostCents: normalizeToAnnualCents(
          row.amount_cents,
          row.billing_cycle as BillingCycle,
        ),
      },
    ]),
  )
  const evaluations = await intelligenceService.listEvaluationsMap(userId, costMap)
  return rows.map((row) => mapRowToSubscription(row, evaluations[row.id] ?? null))
}

export const subscriptionService = {
  async list(userId: string | null): Promise<ServiceResult<Subscription[]>> {
    if (!supabase) {
      const local = readLocalSubscriptions()
      const costMap = new Map<string, SubscriptionCostContext>(
        local.map((sub) => [
          sub.id,
          {
            monthlyCostCents: normalizeToMonthlyCents(sub.amountCents, sub.billingCycle),
            annualizedCostCents: normalizeToAnnualCents(sub.amountCents, sub.billingCycle),
          },
        ]),
      )
      const prefRes = await intelligenceService.getPreferences(null)
      const evaluations = await intelligenceService.listEvaluationsMap(
        null,
        costMap,
        prefRes.data?.monthlyBudgetCents ?? null,
      )
      const hydrated = local
        .map((sub) => ({
          ...sub,
          planName: sub.planName ?? null,
          archivedAt: sub.archivedAt ?? null,
          paymentMethod: sub.paymentMethod ?? null,
          trialEndsAt: sub.trialEndsAt ?? null,
          trialConvertsToPaid: Boolean(sub.trialConvertsToPaid),
          source: sub.source ?? 'manual',
          paymentIntegrationStatus: sub.paymentIntegrationStatus ?? 'external_only',
          billingDay: sub.billingDay ?? null,
          receiptStoragePath: sub.receiptStoragePath ?? null,
          evaluation: evaluations[sub.id] ?? sub.evaluation ?? null,
        }))
        .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate))
      return { data: hydrated, error: null }
    }

    if (!userId) {
      return { data: [], error: null }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      const subsRes = await client
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('next_billing_date', { ascending: true })

      if (subsRes.error) throw subsRes.error
      return hydrateSupabaseRows(userId, subsRes.data ?? [])
    }, 'Failed to load subscriptions.')
  },

  async listPaginated(
    userId: string | null,
    query: SubscriptionListPageQuery = {},
  ): Promise<ServiceResult<SubscriptionListPageResult>> {
    const page = Math.max(1, query.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20))
    const from = (page - 1) * pageSize
    const to = from + pageSize - 1
    const sortBy = query.sortBy ?? 'next_billing_date'
    const ascending = query.ascending ?? true

    if (!supabase) {
      const allRes = await this.list(null)
      if (allRes.error || !allRes.data) {
        return { data: null, error: allRes.error }
      }
      const searchLower = query.search?.trim().toLowerCase() ?? ''
      const filtered = allRes.data.filter((sub) => {
        if (query.category && query.category !== 'all' && sub.category !== query.category) {
          return false
        }
        if (
          query.billingCycle &&
          query.billingCycle !== 'all' &&
          sub.billingCycle !== query.billingCycle
        ) {
          return false
        }
        if (query.status && query.status !== 'all' && sub.status !== query.status) {
          return false
        }
        if (searchLower) {
          const haystack = `${sub.name} ${sub.vendor ?? ''} ${sub.category}`.toLowerCase()
          if (!haystack.includes(searchLower)) return false
        }
        return true
      })

      filtered.sort((a, b) => {
        const cmp =
          sortBy === 'amount_cents'
            ? a.amountCents - b.amountCents
            : sortBy === 'name'
              ? a.name.localeCompare(b.name)
              : a.nextBillingDate.localeCompare(b.nextBillingDate)
        return ascending ? cmp : -cmp
      })

      return {
        data: {
          items: filtered.slice(from, to + 1),
          totalCount: filtered.length,
          page,
          pageSize,
        },
        error: null,
      }
    }

    if (!userId) {
      return { data: { items: [], totalCount: 0, page, pageSize }, error: null }
    }

    return executeService(async () => {
      const client = requireSupabaseClient()
      let req = client
        .from('subscriptions')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)

      if (query.category && query.category !== 'all') {
        req = req.eq('category', query.category)
      }
      if (query.billingCycle && query.billingCycle !== 'all') {
        req = req.eq('billing_cycle', query.billingCycle)
      }
      if (query.status && query.status !== 'all') {
        req = req.eq('status', query.status)
      }
      const searchTerm = query.search?.trim()
      if (searchTerm) {
        const escaped = searchTerm.replace(/[%_,]/g, '')
        if (escaped) {
          req = req.or(`name.ilike.%${escaped}%,vendor.ilike.%${escaped}%,category.ilike.%${escaped}%`)
        }
      }

      const { data, count, error } = await req
        .order(sortBy, { ascending })
        .range(from, to)

      if (error) throw error
      const items = await hydrateSupabaseRows(userId, data ?? [])

      return {
        items,
        totalCount: count ?? items.length,
        page,
        pageSize,
      }
    }, 'Failed to load paginated subscriptions.')
  },

  async create(
    userId: string | null,
    input: CreateSubscriptionInput,
  ): Promise<ServiceResult<Subscription>> {
    if (!supabase) {
      return executeService(async () => {
        const now = new Date().toISOString()
        const id =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `local-${Date.now()}`

        let savedEval: SubscriptionEvaluation | null = null
        if (input.evaluation) {
          const prefRes = await intelligenceService.getPreferences(null)
          const evalRes = await intelligenceService.saveEvaluation(null, id, {
            ...input.evaluation,
            monthlyCostCents: normalizeToMonthlyCents(input.amountCents, input.billingCycle),
            annualizedCostCents: normalizeToAnnualCents(input.amountCents, input.billingCycle),
            monthlyBudgetCents: prefRes.data?.monthlyBudgetCents ?? null,
          })
          savedEval = evalRes.data
        }

        const created: Subscription = {
          id,
          userId: 'local-workspace',
          name: input.name.trim(),
          vendor: input.vendor?.trim() || null,
          planName: input.planName?.trim() || null,
          category: input.category,
          amountCents: input.amountCents,
          currency: input.currency,
          billingCycle: input.billingCycle,
          status: input.status ?? 'active',
          nextBillingDate: input.nextBillingDate,
          startedAt: input.startedAt || now.slice(0, 10),
          trialEndsAt:
            input.trialEndsAt !== undefined
              ? input.trialEndsAt
              : input.status === 'trial'
                ? input.nextBillingDate
                : null,
          trialConvertsToPaid: Boolean(input.trialConvertsToPaid),
          canceledAt: null,
          archivedAt: null,
          paymentMethod: input.paymentMethod?.trim() || null,
          autoRenew: input.autoRenew ?? true,
          reminderDaysBefore: input.reminderDaysBefore ?? 3,
          source: input.source ?? 'manual',
          paymentIntegrationStatus: input.paymentIntegrationStatus ?? 'external_only',
          billingDay: input.billingDay ?? null,
          receiptStoragePath: input.receiptStoragePath ?? null,
          serviceId: input.serviceId ?? null,
          planId: input.planId ?? null,
          evidenceStatus: input.evidenceStatus ?? 'unverified',
          statusSource:
            input.statusSource ??
            (input.source === 'directory'
              ? 'user_confirmed'
              : input.source === 'gmail_discovery'
                ? 'gmail_evidence'
                : 'manually_entered'),
          logoUrl: sanitizeExternalHttpUrl(input.logoUrl) ?? null,
          notes: input.notes?.trim() || null,
          websiteUrl: input.websiteUrl?.trim() || null,
          evaluation: savedEval,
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
      validateSubscriptionMutationInput(
        input.amountCents,
        input.nextBillingDate,
        input.startedAt,
        input.websiteUrl,
      )
      const client = requireSupabaseClient()
      const safeWebsiteUrl = sanitizeExternalHttpUrl(input.websiteUrl)
      const safeLogoUrl = sanitizeExternalHttpUrl(input.logoUrl)
      const derivedStatusSource =
        input.statusSource ??
        (input.evidenceStatus === 'provider_api_verified'
          ? 'provider_verified'
          : input.evidenceStatus === 'gmail_verified' || input.source === 'gmail_discovery'
            ? 'gmail_evidence'
            : input.source === 'directory'
              ? 'user_confirmed'
              : 'manually_entered')

      const { data, error } = await client
        .from('subscriptions')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          vendor: input.vendor?.trim() ?? null,
          plan_name: input.planName?.trim() ?? null,
          category: input.category,
          amount_cents: input.amountCents,
          currency: input.currency,
          billing_cycle: input.billingCycle,
          status: input.status ?? 'active',
          next_billing_date: input.nextBillingDate,
          started_at: input.startedAt || new Date().toISOString().slice(0, 10),
          trial_ends_at:
            input.trialEndsAt !== undefined
              ? input.trialEndsAt
              : input.status === 'trial'
                ? input.nextBillingDate
                : null,
          trial_converts_to_paid: Boolean(input.trialConvertsToPaid),
          payment_method: input.paymentMethod?.trim() ?? null,
          auto_renew: input.autoRenew ?? true,
          reminder_days_before: input.reminderDaysBefore ?? 3,
          source: input.source ?? 'manual',
          payment_integration_status: input.paymentIntegrationStatus ?? 'external_only',
          billing_day: input.billingDay ?? null,
          receipt_storage_path: input.receiptStoragePath ?? null,
          service_id: input.serviceId ?? null,
          plan_id: input.planId ?? null,
          evidence_status: input.evidenceStatus ?? 'unverified',
          status_source: derivedStatusSource,
          logo_url: safeLogoUrl,
          notes: input.notes?.trim() ?? null,
          website_url: safeWebsiteUrl,
        })
        .select('*')
        .single()

      if (error) {
        if (error.code === '23505') {
          throw {
            code: 'DUPLICATE_IMPORT',
            message: `${input.name.trim()} is already in your active workspace. Update or reimport the existing record instead.`,
          }
        }
        throw error
      }

      let savedEval: SubscriptionEvaluation | null = null
      if (input.evaluation) {
        const prefRes = await intelligenceService.getPreferences(userId)
        const evalRes = await intelligenceService.saveEvaluation(userId, data.id, {
          ...input.evaluation,
          monthlyCostCents: normalizeToMonthlyCents(input.amountCents, input.billingCycle),
          annualizedCostCents: normalizeToAnnualCents(input.amountCents, input.billingCycle),
          monthlyBudgetCents: prefRes.data?.monthlyBudgetCents ?? null,
        })
        savedEval = evalRes.data
      }

      return mapRowToSubscription(data, savedEval)
    }, 'Failed to create subscription.')
  },

  async update(
    subscriptionId: string,
    input: UpdateSubscriptionInput,
    previousSubscription?: Subscription,
  ): Promise<ServiceResult<Subscription>> {
    if (!supabase) {
      return executeService(async () => {
        validateSubscriptionMutationInput(
          input.amountCents,
          input.nextBillingDate,
          input.startedAt,
          input.websiteUrl,
        )
        const existing = readLocalSubscriptions()
        const target = existing.find((item) => item.id === subscriptionId)
        if (!target) {
          throw { code: 'NOT_FOUND', message: 'Subscription not found.' }
        }

        if (input.amountCents !== undefined && input.amountCents !== target.amountCents) {
          const priceRes = await intelligenceService.recordPriceChange(null, {
            subscriptionId,
            subscriptionName: input.name ?? target.name,
            previousAmountCents: target.amountCents,
            newAmountCents: input.amountCents,
            currency: input.currency ?? target.currency,
            effectiveOn: new Date().toISOString().slice(0, 10),
          })
          if (priceRes.error) throw priceRes.error
        }

        const nextAmountCents = input.amountCents ?? target.amountCents
        const nextCycle = input.billingCycle ?? target.billingCycle
        let savedEval = target.evaluation ?? null
        if (
          input.evaluation ||
          (target.evaluation &&
            (input.amountCents !== undefined || input.billingCycle !== undefined))
        ) {
          const prefRes = await intelligenceService.getPreferences(null)
          const factors = input.evaluation ?? {
            usageFrequency: target.evaluation!.usageFrequency,
            importance: target.evaluation!.importance,
            satisfaction: target.evaluation!.satisfaction,
          }
          const evalRes = await intelligenceService.saveEvaluation(null, subscriptionId, {
            ...factors,
            monthlyCostCents: normalizeToMonthlyCents(nextAmountCents, nextCycle),
            annualizedCostCents: normalizeToAnnualCents(nextAmountCents, nextCycle),
            monthlyBudgetCents: prefRes.data?.monthlyBudgetCents ?? null,
          })
          savedEval = evalRes.data
        }

        const updated: Subscription = {
          ...target,
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.vendor !== undefined ? { vendor: input.vendor?.trim() || null } : {}),
          ...(input.planName !== undefined ? { planName: input.planName?.trim() || null } : {}),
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
          ...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
          ...(input.trialEndsAt !== undefined ? { trialEndsAt: input.trialEndsAt } : {}),
          ...(input.trialConvertsToPaid !== undefined
            ? { trialConvertsToPaid: Boolean(input.trialConvertsToPaid) }
            : {}),
          ...(input.archivedAt !== undefined ? { archivedAt: input.archivedAt } : {}),
          ...(input.canceledAt !== undefined ? { canceledAt: input.canceledAt } : {}),
          ...(input.paymentMethod !== undefined
            ? { paymentMethod: input.paymentMethod?.trim() || null }
            : {}),
          ...(input.autoRenew !== undefined ? { autoRenew: input.autoRenew } : {}),
          ...(input.reminderDaysBefore !== undefined
            ? { reminderDaysBefore: input.reminderDaysBefore }
            : {}),
          ...(input.source !== undefined ? { source: input.source } : {}),
          ...(input.paymentIntegrationStatus !== undefined
            ? { paymentIntegrationStatus: input.paymentIntegrationStatus }
            : {}),
          ...(input.billingDay !== undefined ? { billingDay: input.billingDay } : {}),
          ...(input.receiptStoragePath !== undefined
            ? { receiptStoragePath: input.receiptStoragePath }
            : {}),
          ...(input.statusSource !== undefined ? { statusSource: input.statusSource } : {}),
          ...(input.logoUrl !== undefined
            ? { logoUrl: sanitizeExternalHttpUrl(input.logoUrl) }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
          ...(input.websiteUrl !== undefined
            ? { websiteUrl: input.websiteUrl?.trim() || null }
            : {}),
          evaluation: savedEval,
          updatedAt: new Date().toISOString(),
        }

        writeLocalSubscriptions(
          existing.map((item) => (item.id === subscriptionId ? updated : item)),
        )
        return updated
      }, 'Failed to update local subscription.')
    }

    return executeService(async () => {
      validateSubscriptionMutationInput(
        input.amountCents,
        input.nextBillingDate,
        input.startedAt,
        input.websiteUrl,
      )
      const client = requireSupabaseClient()

      let resolvedPreviousAmountCents = previousSubscription?.amountCents
      if (resolvedPreviousAmountCents === undefined && input.amountCents !== undefined) {
        const { data: existingRow, error: fetchPrevErr } = await client
          .from('subscriptions')
          .select('amount_cents')
          .eq('id', subscriptionId)
          .maybeSingle()
        if (fetchPrevErr) throw fetchPrevErr
        resolvedPreviousAmountCents = existingRow?.amount_cents
      }

      const { data, error } = await client
        .from('subscriptions')
        .update({
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.vendor !== undefined ? { vendor: input.vendor?.trim() ?? null } : {}),
          ...(input.planName !== undefined ? { plan_name: input.planName?.trim() ?? null } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.amountCents !== undefined ? { amount_cents: input.amountCents } : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          ...(input.billingCycle !== undefined ? { billing_cycle: input.billingCycle } : {}),
          ...(input.status !== undefined
            ? {
                status: input.status,
                canceled_at: input.status === 'canceled' ? new Date().toISOString() : null,
              }
            : {}),
          ...(input.nextBillingDate !== undefined
            ? { next_billing_date: input.nextBillingDate }
            : {}),
          ...(input.startedAt !== undefined ? { started_at: input.startedAt } : {}),
          ...(input.trialEndsAt !== undefined ? { trial_ends_at: input.trialEndsAt } : {}),
          ...(input.trialConvertsToPaid !== undefined
            ? { trial_converts_to_paid: Boolean(input.trialConvertsToPaid) }
            : {}),
          ...(input.archivedAt !== undefined ? { archived_at: input.archivedAt } : {}),
          ...(input.canceledAt !== undefined ? { canceled_at: input.canceledAt } : {}),
          ...(input.paymentMethod !== undefined
            ? { payment_method: input.paymentMethod?.trim() ?? null }
            : {}),
          ...(input.autoRenew !== undefined ? { auto_renew: input.autoRenew } : {}),
          ...(input.reminderDaysBefore !== undefined
            ? { reminder_days_before: input.reminderDaysBefore }
            : {}),
          ...(input.source !== undefined ? { source: input.source } : {}),
          ...(input.paymentIntegrationStatus !== undefined
            ? { payment_integration_status: input.paymentIntegrationStatus }
            : {}),
          ...(input.billingDay !== undefined ? { billing_day: input.billingDay } : {}),
          ...(input.receiptStoragePath !== undefined
            ? { receipt_storage_path: input.receiptStoragePath }
            : {}),
          ...(input.serviceId !== undefined ? { service_id: input.serviceId } : {}),
          ...(input.planId !== undefined ? { plan_id: input.planId } : {}),
          ...(input.evidenceStatus !== undefined
            ? { evidence_status: input.evidenceStatus }
            : {}),
          ...(input.statusSource !== undefined ? { status_source: input.statusSource } : {}),
          ...(input.integrationState !== undefined
            ? { integration_state: input.integrationState }
            : {}),
          ...(input.verificationConfidence !== undefined
            ? { verification_confidence: input.verificationConfidence }
            : {}),
          ...(input.verificationConfidenceScore !== undefined
            ? { verification_confidence_score: input.verificationConfidenceScore }
            : {}),
          ...(input.verificationEvidenceRef !== undefined
            ? { verification_evidence_ref: input.verificationEvidenceRef }
            : {}),
          ...(input.nextVerificationAt !== undefined
            ? { next_verification_at: input.nextVerificationAt }
            : {}),
          ...(input.verificationErrorCode !== undefined
            ? { verification_error_code: input.verificationErrorCode }
            : {}),
          ...(input.verificationErrorMessage !== undefined
            ? { verification_error_message: input.verificationErrorMessage }
            : {}),
          ...(input.statusConflictSummary !== undefined
            ? { status_conflict_summary: input.statusConflictSummary }
            : {}),
          ...(input.logoUrl !== undefined
            ? { logo_url: sanitizeExternalHttpUrl(input.logoUrl) }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes?.trim() ?? null } : {}),
          ...(input.websiteUrl !== undefined
            ? { website_url: sanitizeExternalHttpUrl(input.websiteUrl) }
            : {}),
        })
        .eq('id', subscriptionId)
        .select('*')
        .single()

      if (error) throw error

      if (
        resolvedPreviousAmountCents !== undefined &&
        input.amountCents !== undefined &&
        input.amountCents !== resolvedPreviousAmountCents
      ) {
        const priceRes = await intelligenceService.recordPriceChange(data.user_id, {
          subscriptionId,
          subscriptionName: data.name,
          previousAmountCents: resolvedPreviousAmountCents,
          newAmountCents: input.amountCents,
          currency: data.currency,
          effectiveOn: new Date().toISOString().slice(0, 10),
        })
        if (priceRes.error) throw priceRes.error
      }

      let savedEval: SubscriptionEvaluation | null = previousSubscription?.evaluation ?? null
      if (
        input.evaluation ||
        (savedEval && (input.amountCents !== undefined || input.billingCycle !== undefined))
      ) {
        const prefRes = await intelligenceService.getPreferences(data.user_id)
        const factors = input.evaluation ?? {
          usageFrequency: savedEval!.usageFrequency,
          importance: savedEval!.importance,
          satisfaction: savedEval!.satisfaction,
        }
        const evalRes = await intelligenceService.saveEvaluation(data.user_id, subscriptionId, {
          ...factors,
          monthlyCostCents: normalizeToMonthlyCents(
            data.amount_cents,
            data.billing_cycle as BillingCycle,
          ),
          annualizedCostCents: normalizeToAnnualCents(
            data.amount_cents,
            data.billing_cycle as BillingCycle,
          ),
          monthlyBudgetCents: prefRes.data?.monthlyBudgetCents ?? null,
        })
        savedEval = evalRes.data
      }

      return mapRowToSubscription(data, savedEval)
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

  async uploadReceipt(
    userId: string | null,
    file: File,
  ): Promise<ServiceResult<string>> {
    const allowedMime = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
    if (!allowedMime.has(file.type)) {
      return {
        data: null,
        error: { code: 'INVALID_FILE_TYPE', message: 'Upload PDF, PNG, JPEG, or WebP receipts only.' },
      }
    }
    if (file.size > 5 * 1024 * 1024) {
      return {
        data: null,
        error: { code: 'FILE_TOO_LARGE', message: 'Receipt file must be 5 MB or smaller.' },
      }
    }
    if (!supabase || !userId) {
      return {
        data: null,
        error: { code: 'AUTH_REQUIRED', message: 'Sign in with Supabase to store receipts securely.' },
      }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeExt = (file.name.split('.').pop() || 'pdf').replace(/[^a-z0-9]/gi, '').toLowerCase()
      const objectPath = `${userId}/${crypto.randomUUID()}.${safeExt || 'pdf'}`
      const { error } = await client.storage
        .from('subscription-receipts')
        .upload(objectPath, file, { contentType: file.type, upsert: false })
      if (error) throw error
      return objectPath
    }, 'Failed to upload receipt file.')
  },

  async getReceiptSignedUrl(storagePath: string): Promise<ServiceResult<string>> {
    if (!supabase) {
      return { data: null, error: { code: 'UNAVAILABLE', message: 'Supabase storage unavailable.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.storage
        .from('subscription-receipts')
        .createSignedUrl(storagePath, 120)
      if (error || !data?.signedUrl) throw error ?? new Error('Unable to create signed URL.')
      return data.signedUrl
    }, 'Failed to access receipt file.')
  },
}
