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
  ServiceEvidenceCheckResult,
  ServicePlanRecord,
  SubscriptionCategory,
  SubscriptionEvidenceRecord,
  SubscriptionStatus,
} from '@/types'
import { executeService, type ServiceResult } from './base'

type ServiceRow = Database['public']['Tables']['subscription_services']['Row']
type PlanRow = Database['public']['Tables']['service_plans']['Row']
type EvidenceRow = Database['public']['Tables']['subscription_evidence']['Row']
type AccountRow = Database['public']['Tables']['connected_email_accounts']['Row']
type SyncJobRow = Database['public']['Tables']['email_sync_jobs']['Row']
type DetectionRow = Database['public']['Tables']['detected_subscriptions']['Row']

function mapDirectoryService(row: ServiceRow): DirectoryService {
  const defaultCycle = (row.supported_cycles?.[0] as BillingCycle | undefined) ?? 'monthly'
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: (row.category as SubscriptionCategory) || 'other',
    defaultBillingCycle: defaultCycle,
    typicalPriceCents: row.typical_monthly_cents,
    defaultCurrency: row.default_currency,
    logoUrl: row.logo_domain
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(row.logo_domain)}&sz=64`
      : null,
    officialBillingUrl: row.billing_portal_url ?? row.website_url,
    supportsDirectPayment: row.payment_integration_status === 'direct_razorpay',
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

export interface GmailStatusResult {
  oauthConfigured: boolean
  minimumScopes: string[]
  account: ConnectedEmailAccount | null
}

function mapServicePlan(row: PlanRow): ServicePlanRecord {
  return {
    id: row.id,
    serviceId: row.service_id,
    planSlug: row.plan_slug,
    planName: row.plan_name,
    billingCycle: row.billing_cycle as BillingCycle,
    regionCode: row.region_code as ServicePlanRecord['regionCode'],
    currency: row.currency,
    priceCents: row.price_cents,
    features: row.features ?? [],
    sourceLabel: row.source_label,
    sourceUrl: row.source_url,
    lastVerifiedAt: row.last_verified_at,
    supportsDirectCheckout: row.supports_direct_checkout,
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

  async listServicePlans(serviceId?: string): Promise<ServiceResult<ServicePlanRecord[]>> {
    if (!supabase) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      let query = client
        .from('service_plans')
        .select('*')
        .order('price_cents', { ascending: true })
      if (serviceId) {
        query = query.eq('service_id', serviceId)
      }
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map(mapServicePlan)
    }, 'Failed to load regional subscription plans.')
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
        data: { oauthConfigured: false, minimumScopes: ['gmail.readonly'], account: null },
        error: null,
      }
    }
    const token = await getAccessToken()
    if (!token) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in first.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/gmail-oauth`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
      })
      const json = (await res.json().catch(() => ({}))) as {
        oauthConfigured?: boolean
        minimumScopes?: string[]
        account?: AccountRow | null
        error?: string
      }
      if (!res.ok) {
        throw { code: 'GMAIL_STATUS_ERROR', message: json.error || 'Failed to check Gmail status.' }
      }
      return {
        oauthConfigured: Boolean(json.oauthConfigured),
        minimumScopes: json.minimumScopes ?? ['https://www.googleapis.com/auth/gmail.readonly'],
        account: json.account ? mapConnectedAccount(json.account) : null,
      }
    }, 'Failed to inspect Gmail connection status.')
  },

  async getAuthorizeUrl(redirectUri: string): Promise<ServiceResult<{ authorizeUrl: string }>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in to connect Gmail.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/gmail-oauth`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'authorize_url', redirectUri }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        authorizeUrl?: string
        code?: string
        error?: string
      }
      if (!res.ok || !json.authorizeUrl) {
        throw {
          code: json.code || 'GMAIL_OAUTH_ERROR',
          message: json.error || 'Unable to start Gmail authorization.',
        }
      }
      return { authorizeUrl: json.authorizeUrl }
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
      const res = await fetch(`${env.supabaseUrl}/functions/v1/gmail-oauth`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'exchange', code, state, redirectUri }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        account?: AccountRow
        error?: string
      }
      if (!res.ok || !json.account) {
        throw { code: 'GMAIL_EXCHANGE_FAILED', message: json.error || 'OAuth code exchange failed.' }
      }
      return mapConnectedAccount(json.account)
    }, 'Failed to complete Gmail connection.')
  },

  async disconnect(): Promise<ServiceResult<void>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: undefined, error: null }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/gmail-oauth`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'disconnect' }),
      })
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string }
        throw { code: 'GMAIL_DISCONNECT_FAILED', message: json.error || 'Disconnect failed.' }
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
      const res = await fetch(`${env.supabaseUrl}/functions/v1/gmail-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ pageToken: pageToken ?? null }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        messagesScanned?: number
        detectionsCreated?: number
        nextPageToken?: string | null
        code?: string
        error?: string
      }
      if (!res.ok) {
        throw { code: json.code || 'GMAIL_SYNC_FAILED', message: json.error || 'Gmail sync failed.' }
      }
      return {
        messagesScanned: json.messagesScanned ?? 0,
        detectionsCreated: json.detectionsCreated ?? 0,
        nextPageToken: json.nextPageToken ?? null,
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
