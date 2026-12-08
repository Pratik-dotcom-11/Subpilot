import type { Database } from '@/integrations/supabase'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import type {
  BillingCycle,
  ConnectedEmailAccount,
  DetectedSubscription,
  DetectionCategoryStatus,
  DetectionConfidence,
  DetectionReviewStatus,
  DirectoryService,
  EmailCategory,
  EmailSyncJob,
  ImportRequestStatus,
  PurchaseAvailability,
  ServiceEvidenceCheckResult,
  ServicePlanRecord,
  SubscriptionCategory,
  SubscriptionEvidenceRecord,
  SubscriptionImportRequest,
  SubscriptionStatus,
  SubscriptionStatusSource,
  SubscriptionSyncJob,
  VerificationErrorCode,
} from '@/types'
import { sanitizeExternalHttpUrl } from '@/utils/validation'
import { executeService, type ServiceResult } from './base'

type ServiceRow = Database['public']['Tables']['subscription_services']['Row']
type PlanRow = Database['public']['Tables']['service_plans']['Row']
type EvidenceRow = Database['public']['Tables']['subscription_evidence']['Row']
type ImportRequestRow = Database['public']['Tables']['subscription_import_requests']['Row']
type SubSyncJobRow = Database['public']['Tables']['subscription_sync_jobs']['Row']
type AccountRow = Database['public']['Tables']['connected_email_accounts']['Row']
type SyncJobRow = Database['public']['Tables']['email_sync_jobs']['Row']
type DetectionRow = Database['public']['Tables']['detected_subscriptions']['Row']

function mapDirectoryService(row: ServiceRow): DirectoryService {
  const defaultCycle = (row.supported_cycles?.[0] as BillingCycle | undefined) ?? 'monthly'
  const resolvedLogo =
    row.logo_url ||
    (row.logo_domain
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(row.logo_domain)}&sz=64`
      : null)
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: (row.category as SubscriptionCategory) || 'other',
    defaultBillingCycle: defaultCycle,
    typicalPriceCents: row.typical_monthly_cents,
    defaultCurrency: row.default_currency,
    logoUrl: resolvedLogo,
    websiteUrl: row.website_url,
    officialBillingUrl: row.billing_portal_url ?? row.website_url,
    supportsDirectPayment: row.payment_integration_status === 'direct_razorpay',
    supportedRegions: row.supported_regions ?? ['IN', 'US', 'GB'],
    purchaseAvailability:
      (row.purchase_availability as PurchaseAvailability) ??
      (row.payment_integration_status === 'direct_razorpay' ? 'direct_sandbox' : 'external_only'),
    lastPricingUpdatedAt: row.last_pricing_updated_at ?? new Date().toISOString().slice(0, 10),
    description: row.description ?? null,
    isCustomService: Boolean(row.user_id),
  }
}

function mapImportRequest(row: ImportRequestRow): SubscriptionImportRequest {
  return {
    id: row.id,
    serviceId: row.service_id,
    serviceName: row.service_name,
    selectedPlanId: row.selected_plan_id,
    requestStatus: row.request_status as ImportRequestStatus,
    detectedStatus: row.detected_status as SubscriptionStatus,
    statusSource: row.status_source as SubscriptionStatusSource,
    providerIntegrationState:
      row.provider_integration_state as SubscriptionImportRequest['providerIntegrationState'],
    purchaseAvailability: row.purchase_availability as PurchaseAvailability,
    duplicateSubscriptionId: row.duplicate_subscription_id,
    gmailMessageId: row.gmail_message_id,
    evidenceSummary: row.evidence_summary,
    resultSubscriptionId: row.result_subscription_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapSubSyncJob(row: SubSyncJobRow): SubscriptionSyncJob {
  return {
    id: row.id,
    triggerType: row.trigger_type as SubscriptionSyncJob['triggerType'],
    status: row.status as SubscriptionSyncJob['status'],
    servicesChecked: row.services_checked,
    statusesUpdated: row.statuses_updated,
    conflictsDetected: row.conflicts_detected,
    failuresCount: row.failures_count,
    errorCode: (row.error_code as VerificationErrorCode | null) ?? null,
    errorSummary: row.error_summary,
    rateLimitedUntil: row.rate_limited_until,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  }
}

function mapConnectedAccount(row: AccountRow): ConnectedEmailAccount {
  return {
    id: row.id,
    provider: row.provider,
    email: row.email,
    scopes: row.scopes ?? [],
    status: row.status as ConnectedEmailAccount['status'],
    tokenExpiresAt: row.token_expires_at,
    lastSyncedAt: row.last_synced_at,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapSyncJob(row: SyncJobRow): EmailSyncJob {
  return {
    id: row.id,
    accountId: row.account_id,
    status: row.status as EmailSyncJob['status'],
    messagesScanned: row.messages_scanned,
    detectionsCreated: row.detections_created,
    nextPageToken: row.next_page_token ?? null,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  }
}

function mapDetection(row: DetectionRow): DetectedSubscription {
  return {
    id: row.id,
    accountId: row.account_id ?? '',
    sourceMessageId: row.source_message_id,
    sourceThreadId: row.source_thread_id,
    senderEmail: row.sender_email,
    subject: row.subject,
    serviceName: row.service_name,
    logoUrl: row.logo_url,
    planName: row.plan_name,
    amountCents: row.amount_cents,
    currency: row.currency,
    billingCycle: (row.billing_cycle as BillingCycle | null) ?? null,
    nextBillingDate: row.next_billing_date,
    lastPaymentDate: row.last_payment_date,
    detectedStatus: (row.detected_status as SubscriptionStatus) || 'active',
    paymentMethod: row.payment_method,
    category: (row.category as SubscriptionCategory) || 'other',
    emailCategory: (row.email_category as EmailCategory) || 'recurring_billing',
    confidence: (row.confidence as DetectionConfidence) || 'medium',
    confidenceScore: row.confidence_score ?? 50,
    evidenceDate: row.evidence_date ?? row.created_at,
    detectionCategoryStatus:
      (row.detection_category_status as DetectionCategoryStatus) ?? 'unknown',
    reviewStatus: (row.review_status as DetectionReviewStatus) || 'pending',
    matchedSubscriptionId: row.subscription_id,
    rawExcerpt: row.raw_excerpt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

type GmailBackendKind = 'vercel' | 'supabase'
let preferredGmailBackend: GmailBackendKind | null = null

async function requestJsonEndpoint<T>(
  url: string,
  init: RequestInit,
): Promise<{ status: number; json: T } | null> {
  try {
    const res = await fetch(url, init)
    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) {
      return null
    }
    const json = (await res.json()) as T
    return { status: res.status, json }
  } catch {
    return null
  }
}

async function callGmailEndpoint<
  T extends { code?: string; error?: string; oauthConfigured?: boolean },
>(
  path: 'gmail-oauth' | 'gmail-sync',
  method: 'GET' | 'POST',
  token: string,
  body?: unknown,
): Promise<{ status: number; json: T; backend: GmailBackendKind } | null> {
  const jsonBody = body !== undefined ? JSON.stringify(body) : undefined
  const order: GmailBackendKind[] =
    preferredGmailBackend === 'supabase' ? ['supabase', 'vercel'] : ['vercel', 'supabase']

  let lastResult: { status: number; json: T; backend: GmailBackendKind } | null = null
  for (const backend of order) {
    const url =
      backend === 'vercel'
        ? `/api/${path}`
        : env.supabaseUrl
          ? `${env.supabaseUrl}/functions/v1/${path}`
          : ''
    if (!url) continue

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      ...(jsonBody !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(backend === 'supabase' && env.supabaseAnonKey ? { apikey: env.supabaseAnonKey } : {}),
    }

    const res = await requestJsonEndpoint<T>(url, {
      method,
      headers,
      ...(jsonBody !== undefined ? { body: jsonBody } : {}),
    })
    if (!res) continue

    const isUnconfigured =
      res.status === 503 ||
      res.json.code === 'GMAIL_OAUTH_NOT_CONFIGURED' ||
      res.json.code === 'OAUTH_REFRESH_FAILED' ||
      (path === 'gmail-oauth' && method === 'GET' && res.json.oauthConfigured === false)

    if (!isUnconfigured && res.status >= 200 && res.status < 300) {
      preferredGmailBackend = backend
      return { ...res, backend }
    }
    lastResult = { ...res, backend }
    if (!isUnconfigured) {
      break
    }
  }
  return lastResult
}

export interface GmailStatusResult {
  oauthConfigured: boolean
  missingSecrets: string[]
  minimumScopes: string[]
  account: ConnectedEmailAccount | null
}

function mapServicePlan(row: PlanRow): ServicePlanRecord {
  return {
    id: row.id,
    serviceId: row.service_id,
    userId: row.user_id ?? null,
    planSlug: row.plan_slug,
    planName: row.plan_name,
    planDescription: row.plan_description ?? null,
    billingCycle: row.billing_cycle as BillingCycle,
    regionCode: row.region_code as ServicePlanRecord['regionCode'],
    currency: row.currency,
    priceCents: row.price_cents,
    features: row.features ?? [],
    sourceLabel: row.source_label,
    sourceUrl: row.source_url,
    lastVerifiedAt: row.last_verified_at,
    updatedAt: row.updated_at,
    supportsDirectCheckout: row.supports_direct_checkout,
    isActive: row.is_active,
    pricingUnavailable: row.pricing_unavailable,
    tierRank: row.tier_rank ?? 1,
  }
}

function mapEvidenceRow(row: EvidenceRow): SubscriptionEvidenceRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    serviceId: row.service_id,
    sourceType: row.source_type as SubscriptionEvidenceRecord['sourceType'],
    detectedStatus: row.detected_status as SubscriptionEvidenceRecord['detectedStatus'],
    confidence: row.confidence as DetectionConfidence,
    evidenceSummary: row.evidence_summary,
    messageId: row.message_id,
    senderEmail: row.sender_email,
    subject: row.subject,
    observedAt: row.observed_at,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
  }
}

export const gmailService = {
  async listDirectoryServices(): Promise<ServiceResult<DirectoryService[]>> {
    if (!supabase) {
      return { data: [], error: null }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_services')
        .select('*')
        .order('name', { ascending: true })
      if (error) throw error
      return (data ?? []).map(mapDirectoryService)
    }, 'Failed to load service directory.')
  },

  async listServicePlans(
    serviceId?: string,
    includeInactive = false,
  ): Promise<ServiceResult<ServicePlanRecord[]>> {
    if (!supabase) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      let query = client
        .from('service_plans')
        .select('*')
        .order('tier_rank', { ascending: true })
        .order('price_cents', { ascending: true })
      if (serviceId) {
        query = query.eq('service_id', serviceId)
      }
      if (!includeInactive) {
        query = query.eq('is_active', true)
      }
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map(mapServicePlan)
    }, 'Failed to load regional subscription plans.')
  },

  async createCatalogPlan(
    userId: string | null,
    input: {
      serviceId: string
      planName: string
      planDescription?: string | null
      billingCycle: 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual'
      regionCode: ServicePlanRecord['regionCode']
      currency: string
      priceCents: number
      features: string[]
      sourceLabel: string
      sourceUrl: string
      pricingUnavailable?: boolean
      tierRank?: number
    },
  ): Promise<ServiceResult<ServicePlanRecord>> {
    if (!supabase || !userId) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeSourceUrl = sanitizeExternalHttpUrl(input.sourceUrl)
      if (!safeSourceUrl) {
        throw { code: 'INVALID_URL', message: 'Pricing source URL must be a valid http(s) link.' }
      }
      const slugBase = input.planName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32)
      const planSlug = `${slugBase || 'plan'}-${Date.now().toString(36)}`
      const { data, error } = await client
        .from('service_plans')
        .insert({
          user_id: userId,
          service_id: input.serviceId,
          plan_slug: planSlug,
          plan_name: input.planName.trim(),
          plan_description: input.planDescription?.trim() ?? null,
          billing_cycle: input.billingCycle,
          region_code: input.regionCode,
          currency: input.currency,
          price_cents: Math.max(0, Math.round(input.priceCents)),
          features: input.features,
          source_label: input.sourceLabel.trim() || 'User verified official site',
          source_url: safeSourceUrl,
          last_verified_at: new Date().toISOString().slice(0, 10),
          is_active: true,
          pricing_unavailable: Boolean(input.pricingUnavailable),
          tier_rank: input.tierRank ?? 2,
          supports_direct_checkout: false,
        })
        .select('*')
        .single()
      if (error || !data) throw error ?? new Error('Unable to create plan.')
      return mapServicePlan(data)
    }, 'Failed to create catalogue plan.')
  },

  async updateCatalogPlan(
    planId: string,
    updates: {
      planName?: string
      planDescription?: string | null
      billingCycle?: 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual'
      regionCode?: ServicePlanRecord['regionCode']
      currency?: string
      priceCents?: number
      features?: string[]
      sourceLabel?: string
      sourceUrl?: string
      isActive?: boolean
      pricingUnavailable?: boolean
      tierRank?: number
    },
  ): Promise<ServiceResult<ServicePlanRecord>> {
    if (!supabase) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeSourceUrl = updates.sourceUrl ? sanitizeExternalHttpUrl(updates.sourceUrl) : undefined
      if (updates.sourceUrl && !safeSourceUrl) {
        throw { code: 'INVALID_URL', message: 'Source URL must be valid http(s).' }
      }
      const { data, error } = await client
        .from('service_plans')
        .update({
          ...(updates.planName !== undefined ? { plan_name: updates.planName.trim() } : {}),
          ...(updates.planDescription !== undefined
            ? { plan_description: updates.planDescription?.trim() ?? null }
            : {}),
          ...(updates.billingCycle !== undefined ? { billing_cycle: updates.billingCycle } : {}),
          ...(updates.regionCode !== undefined ? { region_code: updates.regionCode } : {}),
          ...(updates.currency !== undefined ? { currency: updates.currency } : {}),
          ...(updates.priceCents !== undefined
            ? { price_cents: Math.max(0, Math.round(updates.priceCents)) }
            : {}),
          ...(updates.features !== undefined ? { features: updates.features } : {}),
          ...(updates.sourceLabel !== undefined ? { source_label: updates.sourceLabel.trim() } : {}),
          ...(safeSourceUrl ? { source_url: safeSourceUrl } : {}),
          ...(updates.isActive !== undefined ? { is_active: updates.isActive } : {}),
          ...(updates.pricingUnavailable !== undefined
            ? { pricing_unavailable: updates.pricingUnavailable }
            : {}),
          ...(updates.tierRank !== undefined ? { tier_rank: updates.tierRank } : {}),
          last_verified_at: new Date().toISOString().slice(0, 10),
        })
        .eq('id', planId)
        .select('*')
        .single()
      if (error || !data) throw error ?? new Error('Unable to update plan.')
      return mapServicePlan(data)
    }, 'Failed to update catalogue plan.')
  },

  async deleteCatalogPlan(planId: string): Promise<ServiceResult<void>> {
    if (!supabase) return { data: undefined, error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client.from('service_plans').delete().eq('id', planId)
      if (error) throw error
    }, 'Failed to delete catalogue plan.')
  },

  async listSubscriptionEvidence(
    userId: string | null,
    subscriptionId?: string,
  ): Promise<ServiceResult<SubscriptionEvidenceRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      let query = client
        .from('subscription_evidence')
        .select('*')
        .eq('user_id', userId)
        .order('observed_at', { ascending: false })
        .limit(40)
      if (subscriptionId) {
        query = query.eq('subscription_id', subscriptionId)
      }
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map(mapEvidenceRow)
    }, 'Failed to load subscription evidence log.')
  },

  async createCustomDirectoryService(
    userId: string | null,
    input: {
      name: string
      websiteUrl: string
      category: SubscriptionCategory
      logoUrl?: string | null
      defaultCurrency: string
      typicalPriceCents: number | null
      billingCycle: BillingCycle
      description?: string | null
    },
  ): Promise<ServiceResult<DirectoryService>> {
    if (!supabase || !userId) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeSite = sanitizeExternalHttpUrl(input.websiteUrl)
      if (!safeSite) {
        throw { code: 'INVALID_URL', message: 'Please enter a valid http(s) official website.' }
      }
      const hostname = new URL(safeSite).hostname
      const slugBase = input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32)
      const slug = `custom-${slugBase || 'app'}-${Date.now().toString(36)}`
      const safeLogo = sanitizeExternalHttpUrl(input.logoUrl)

      const { data, error } = await client
        .from('subscription_services')
        .insert({
          user_id: userId,
          slug,
          name: input.name.trim(),
          category: input.category,
          logo_domain: hostname,
          logo_url: safeLogo,
          website_url: safeSite,
          billing_portal_url: safeSite,
          default_currency: input.defaultCurrency,
          typical_monthly_cents: input.typicalPriceCents,
          supported_cycles: [input.billingCycle],
          payment_integration_status: 'external_only',
          purchase_availability: 'external_only',
          supported_regions: ['IN', 'US', 'GB', 'EU', 'CA', 'AU'],
          last_pricing_updated_at: new Date().toISOString().slice(0, 10),
          description: input.description?.trim() ?? null,
        })
        .select('*')
        .single()

      if (error || !data) throw error ?? new Error('Unable to save custom directory app.')
      return mapDirectoryService(data)
    }, 'Failed to save custom application to directory.')
  },

  async listImportRequests(userId: string | null): Promise<ServiceResult<SubscriptionImportRequest[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_import_requests')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return (data ?? []).map(mapImportRequest)
    }, 'Failed to load import requests.')
  },

  async initiateImportRequest(input: {
    serviceId: string
    planId?: string | null
    runLiveGmailSearch?: boolean
  }): Promise<
    ServiceResult<{
      checkedAt: string
      gmailConnected: boolean
      result: ServiceEvidenceCheckResult | null
      importRequest: SubscriptionImportRequest | null
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/service-discovery`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({
          action: 'create_import_request',
          serviceId: input.serviceId,
          planId: input.planId ?? null,
          runLiveGmailSearch: Boolean(input.runLiveGmailSearch),
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        checkedAt?: string
        gmailConnected?: boolean
        results?: ServiceEvidenceCheckResult[]
        importRequest?: ImportRequestRow | null
        error?: string
      }
      if (!res.ok) {
        throw {
          code: 'IMPORT_REQUEST_FAILED',
          message: json.error || 'Failed to inspect service and create import request.',
        }
      }
      return {
        checkedAt: json.checkedAt ?? new Date().toISOString(),
        gmailConnected: Boolean(json.gmailConnected),
        result: json.results?.[0] ?? null,
        importRequest: json.importRequest ? mapImportRequest(json.importRequest) : null,
      }
    }, 'Failed to initiate subscription import request.')
  },

  async updateImportRequest(
    requestId: string,
    updates: {
      requestStatus: ImportRequestStatus
      detectedStatus?: SubscriptionStatus
      statusSource?: SubscriptionStatusSource
      resultSubscriptionId?: string | null
      selectedPlanId?: string | null
    },
  ): Promise<ServiceResult<void>> {
    if (!supabase) return { data: undefined, error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client
        .from('subscription_import_requests')
        .update({
          request_status: updates.requestStatus,
          ...(updates.detectedStatus !== undefined ? { detected_status: updates.detectedStatus } : {}),
          ...(updates.statusSource !== undefined ? { status_source: updates.statusSource } : {}),
          ...(updates.resultSubscriptionId !== undefined
            ? { result_subscription_id: updates.resultSubscriptionId }
            : {}),
          ...(updates.selectedPlanId !== undefined
            ? { selected_plan_id: updates.selectedPlanId }
            : {}),
        })
        .eq('id', requestId)
      if (error) throw error
    }, 'Failed to update import request.')
  },

  async checkServiceEvidence(input: {
    serviceIds?: string[]
    subscriptionId?: string
    runLiveGmailSearch?: boolean
  }): Promise<
    ServiceResult<{
      checkedAt: string
      gmailConnected: boolean
      results: ServiceEvidenceCheckResult[]
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/service-discovery`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify(input),
      })
      const json = (await res.json().catch(() => ({}))) as {
        checkedAt?: string
        gmailConnected?: boolean
        results?: ServiceEvidenceCheckResult[]
        error?: string
      }
      if (!res.ok) {
        throw {
          code: 'EVIDENCE_CHECK_FAILED',
          message: json.error || 'Failed to check subscription evidence.',
        }
      }
      return {
        checkedAt: json.checkedAt ?? new Date().toISOString(),
        gmailConnected: Boolean(json.gmailConnected),
        results: json.results ?? [],
      }
    }, 'Failed to run service evidence check.')
  },

  async getOAuthStatus(): Promise<ServiceResult<GmailStatusResult>> {
    if (!supabase || !env.supabaseUrl || !env.supabaseAnonKey) {
      return {
        data: {
          oauthConfigured: false,
          missingSecrets: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET'],
          minimumScopes: ['gmail.readonly'],
          account: null,
        },
        error: null,
      }
    }
    const token = await getAccessToken()
    if (!token) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in first.' } }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{
        oauthConfigured?: boolean
        missingSecrets?: string[]
        minimumScopes?: string[]
        account?: AccountRow | null
        code?: string
        error?: string
      }>('gmail-oauth', 'GET', token)
      if (!res || res.status < 200 || res.status >= 300) {
        throw {
          code: 'GMAIL_STATUS_ERROR',
          message: res?.json.error || 'Failed to check Gmail status.',
        }
      }
      return {
        oauthConfigured: Boolean(res.json.oauthConfigured),
        missingSecrets: Array.isArray(res.json.missingSecrets) ? res.json.missingSecrets : [],
        minimumScopes: res.json.minimumScopes ?? ['https://www.googleapis.com/auth/gmail.readonly'],
        account: res.json.account ? mapConnectedAccount(res.json.account) : null,
      }
    }, 'Failed to inspect Gmail connection status.')
  },

  async getAuthorizeUrl(redirectUri: string): Promise<ServiceResult<{ authorizeUrl: string }>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in to connect Gmail.' } }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{
        authorizeUrl?: string
        code?: string
        error?: string
      }>('gmail-oauth', 'POST', token, { action: 'authorize_url', redirectUri })
      if (!res || res.status < 200 || res.status >= 300 || !res.json.authorizeUrl) {
        throw {
          code: res?.json.code || 'GMAIL_OAUTH_ERROR',
          message: res?.json.error || 'Unable to start Gmail authorization.',
        }
      }
      return { authorizeUrl: res.json.authorizeUrl }
    }, 'Failed to initiate Gmail authorization.')
  },

  async exchangeOAuthCode(
    code: string,
    state: string,
    redirectUri: string,
  ): Promise<ServiceResult<ConnectedEmailAccount>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{
        account?: AccountRow
        code?: string
        error?: string
      }>('gmail-oauth', 'POST', token, { action: 'exchange', code, state, redirectUri })
      if (!res || res.status < 200 || res.status >= 300 || !res.json.account) {
        throw {
          code: 'GMAIL_EXCHANGE_FAILED',
          message: res?.json.error || 'OAuth code exchange failed.',
        }
      }
      return mapConnectedAccount(res.json.account)
    }, 'Failed to complete Gmail connection.')
  },

  async storeProviderTokens(input: {
    providerToken: string
    providerRefreshToken?: string | null
  }): Promise<ServiceResult<ConnectedEmailAccount>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{
        account?: AccountRow
        code?: string
        error?: string
      }>('gmail-oauth', 'POST', token, {
        action: 'store_provider_tokens',
        providerToken: input.providerToken,
        providerRefreshToken: input.providerRefreshToken ?? null,
      })
      if (!res || res.status < 200 || res.status >= 300 || !res.json.account) {
        throw {
          code: 'GMAIL_STORE_TOKENS_FAILED',
          message: res?.json.error || 'Failed to verify and store Gmail read-only permission.',
        }
      }
      return mapConnectedAccount(res.json.account)
    }, 'Failed to connect Gmail account.')
  },

  async disconnect(): Promise<ServiceResult<void>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: undefined, error: null }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{ error?: string }>('gmail-oauth', 'POST', token, {
        action: 'disconnect',
      })
      if (!res || res.status < 200 || res.status >= 300) {
        throw {
          code: 'GMAIL_DISCONNECT_FAILED',
          message: res?.json.error || 'Disconnect failed.',
        }
      }
    }, 'Failed to disconnect Gmail.')
  },

  async syncNow(pageToken?: string): Promise<
    ServiceResult<{ messagesScanned: number; detectionsCreated: number; nextPageToken: string | null }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await callGmailEndpoint<{
        messagesScanned?: number
        detectionsCreated?: number
        nextPageToken?: string | null
        code?: string
        error?: string
      }>('gmail-sync', 'POST', token, { pageToken: pageToken ?? null })
      if (!res || res.status < 200 || res.status >= 300) {
        throw {
          code: res?.json.code || 'GMAIL_SYNC_FAILED',
          message: res?.json.error || 'Gmail sync failed.',
        }
      }
      return {
        messagesScanned: res.json.messagesScanned ?? 0,
        detectionsCreated: res.json.detectionsCreated ?? 0,
        nextPageToken: res.json.nextPageToken ?? null,
      }
    }, 'Failed to sync Gmail inbox.')
  },

  async listDetections(userId: string | null): Promise<ServiceResult<DetectedSubscription[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('detected_subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return (data ?? []).map(mapDetection)
    }, 'Failed to load detected subscriptions.')
  },

  async listSyncJobs(userId: string | null): Promise<ServiceResult<EmailSyncJob[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('email_sync_jobs')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(10)
      if (error) throw error
      return (data ?? []).map(mapSyncJob)
    }, 'Failed to load Gmail sync history.')
  },

  async listSubscriptionSyncJobs(userId: string | null): Promise<ServiceResult<SubscriptionSyncJob[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_sync_jobs')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(10)
      if (error) throw error
      return (data ?? []).map(mapSubSyncJob)
    }, 'Failed to load intelligence sync jobs.')
  },

  async runIntelligenceSync(input?: {
    subscriptionId?: string
    force?: boolean
    triggerType?: 'manual' | 'scheduled'
  }): Promise<
    ServiceResult<{
      syncedAt: string
      status: string
      servicesChecked: number
      statusesUpdated: number
      conflictsDetected: number
      failuresCount: number
      tokenState: string
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/intelligence-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify(input ?? {}),
      })
      const json = (await res.json().catch(() => ({}))) as {
        syncedAt?: string
        status?: string
        servicesChecked?: number
        statusesUpdated?: number
        conflictsDetected?: number
        failuresCount?: number
        tokenState?: string
        code?: string
        error?: string
      }
      if (!res.ok) {
        throw {
          code: json.code || 'INTELLIGENCE_SYNC_FAILED',
          message: json.error || 'Intelligence sync failed.',
        }
      }
      return {
        syncedAt: json.syncedAt ?? new Date().toISOString(),
        status: json.status ?? 'completed',
        servicesChecked: json.servicesChecked ?? 0,
        statusesUpdated: json.statusesUpdated ?? 0,
        conflictsDetected: json.conflictsDetected ?? 0,
        failuresCount: json.failuresCount ?? 0,
        tokenState: json.tokenState ?? 'not_connected',
      }
    }, 'Failed to run Subscription Intelligence sync.')
  },

  async updateDetectionReview(
    detectionId: string,
    reviewStatus: DetectionReviewStatus,
    matchedSubscriptionId?: string | null,
  ): Promise<ServiceResult<void>> {
    if (!supabase) return { data: undefined, error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client
        .from('detected_subscriptions')
        .update({
          review_status: reviewStatus,
          ...(matchedSubscriptionId !== undefined
            ? { subscription_id: matchedSubscriptionId }
            : {}),
        })
        .eq('id', detectionId)
      if (error) throw error
    }, 'Failed to update detection status.')
  },
}
