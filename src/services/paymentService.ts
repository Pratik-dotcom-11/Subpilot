import type { Database } from '@/integrations/supabase'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import type {
  BillingCycle,
  MerchantCheckoutMode,
  MerchantCheckoutSessionRecord,
  MerchantIntegrationLevel,
  MerchantIntegrationRecord,
  PaymentAuditLogRecord,
  PaymentAuthorizationRecord,
  PaymentMethodRecord,
  PaymentMethodType,
  PaymentProviderRecord,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  PaymentVerificationSource,
  SubscriptionActivityLog,
  SubscriptionOrderRecord,
} from '@/types'
import { executeService, type ServiceResult } from './base'

type MethodRow = Database['public']['Tables']['payment_methods']['Row']
type TransactionRow = Database['public']['Tables']['payment_transactions']['Row']
type LogRow = Database['public']['Tables']['subscription_activity_logs']['Row']
type ProviderRow = Database['public']['Tables']['payment_providers']['Row']
type IntegrationRow = Database['public']['Tables']['merchant_integrations']['Row']
type OrderRow = Database['public']['Tables']['subscription_orders']['Row']
type SessionRow = Database['public']['Tables']['merchant_checkout_sessions']['Row']
type AuthorizationRow = Database['public']['Tables']['payment_authorizations']['Row']
type AuditLogRow = Database['public']['Tables']['payment_audit_logs']['Row']

function mapPaymentMethod(row: MethodRow): PaymentMethodRecord {
  return {
    id: row.id,
    label: row.label,
    methodType: row.method_type as PaymentMethodType,
    brand: row.brand,
    last4: row.last4,
    upiHandleMasked: row.upi_handle,
    expiryMonth: null,
    expiryYear: null,
    mandateSupported: row.mandate_supported,
    mandateReference: row.mandate_reference,
    isDefault: row.is_default,
    createdAt: row.created_at,
  }
}

function mapTransaction(row: TransactionRow): PaymentTransactionRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    orderId: row.order_id,
    sessionId: row.session_id,
    merchantIntegrationId: row.merchant_integration_id,
    authorizationId: row.authorization_id,
    merchantName: row.merchant_name,
    planName: row.plan_name,
    paymentMethodId: row.payment_method_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status as PaymentTransactionStatus,
    verificationSource: row.verification_source as PaymentVerificationSource,
    provider: row.provider,
    providerOrderId: row.provider_order_id,
    providerPaymentId: row.provider_payment_id,
    refundStatus: row.refund_status,
    refundReference: row.refund_reference,
    dueDate: row.due_date,
    paidAt: row.paid_at,
    sessionExpiresAt: row.session_expires_at,
    providerSignatureVerified: row.provider_signature_verified,
    mandateAuthorized: row.mandate_authorized,
    mandateReference: row.mandate_reference,
    paymentMethodSnapshot: row.payment_method_snapshot,
    failureReason: row.failure_reason,
    externalPortalUrl: row.receipt_url,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapProvider(row: ProviderRow): PaymentProviderRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    providerType: row.provider_type as PaymentProviderRecord['providerType'],
    regions: row.regions ?? [],
    supportedMethods: row.supported_methods ?? [],
    supportsRecurringMandates: row.supports_recurring_mandates,
    supportsWebhooks: row.supports_webhooks,
    supportsRefunds: row.supports_refunds,
    isSandbox: row.is_sandbox,
    isActive: row.is_active,
    complianceNotes: row.compliance_notes,
  }
}

function mapMerchantIntegration(row: IntegrationRow): MerchantIntegrationRecord {
  return {
    id: row.id,
    serviceId: row.service_id,
    merchantSlug: row.merchant_slug,
    merchantName: row.merchant_name,
    providerId: row.provider_id,
    integrationLevel: row.integration_level as MerchantIntegrationLevel,
    checkoutMode: row.checkout_mode as MerchantCheckoutMode,
    supportsOfficialApi: row.supports_official_api,
    supportsPartnerCheckout: row.supports_partner_checkout,
    supportsHostedLinks: row.supports_hosted_links,
    supportsPaymentVerification: row.supports_payment_verification,
    supportsWebhooks: row.supports_webhooks,
    supportsRefundStatus: row.supports_refund_status,
    supportsSubscriptionSync: row.supports_subscription_sync,
    supportsManagementLink: row.supports_management_link,
    supportsRecurringMandate: row.supports_recurring_mandate,
    officialCheckoutUrl: row.official_checkout_url,
    managementPortalUrl: row.management_portal_url,
    supportedRegions: row.supported_regions ?? [],
    pricingSourceLabel: row.pricing_source_label,
    integrationLimitations: row.integration_limitations ?? [],
    complianceStatus: row.compliance_status,
    lastVerifiedAt: row.last_verified_at,
  }
}

function mapOrder(row: OrderRow): SubscriptionOrderRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    serviceId: row.service_id,
    planId: row.plan_id,
    merchantIntegrationId: row.merchant_integration_id,
    orderReference: row.order_reference,
    merchantName: row.merchant_name,
    planName: row.plan_name,
    billingCycle: row.billing_cycle as BillingCycle,
    expectedAmountCents: row.expected_amount_cents,
    taxAmountCents: row.tax_amount_cents,
    feeAmountCents: row.fee_amount_cents,
    totalAmountCents: row.total_amount_cents,
    currency: row.currency,
    pricingSource: row.pricing_source,
    pricingVerifiedAt: row.pricing_verified_at,
    isRecurring: row.is_recurring,
    renewalTermsSummary: row.renewal_terms_summary,
    integrationLevel: row.integration_level as MerchantIntegrationLevel,
    checkoutProvider: row.checkout_provider,
    status: row.status as PaymentTransactionStatus,
    explicitConfirmationAt: row.explicit_confirmation_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapSession(row: SessionRow): MerchantCheckoutSessionRecord {
  return {
    id: row.id,
    orderId: row.order_id,
    merchantIntegrationId: row.merchant_integration_id,
    providerSlug: row.provider_slug,
    integrationLevel: row.integration_level as MerchantIntegrationLevel,
    providerSessionId: row.provider_session_id,
    checkoutUrl: row.checkout_url,
    state: row.state as MerchantCheckoutSessionRecord['state'],
    idempotencyKey: row.idempotency_key,
    expiresAt: row.expires_at,
    completedAt: row.completed_at,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapAuthorization(row: AuthorizationRow): PaymentAuthorizationRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    merchantIntegrationId: row.merchant_integration_id,
    paymentMethodId: row.payment_method_id,
    authorizationType: row.authorization_type as PaymentAuthorizationRecord['authorizationType'],
    mandateStatus: row.mandate_status as PaymentAuthorizationRecord['mandateStatus'],
    mandateReference: row.mandate_reference,
    provider: row.provider,
    billingInterval: row.billing_interval,
    maxAmountCents: row.max_amount_cents,
    currency: row.currency,
    nextPaymentDate: row.next_payment_date,
    authorizedAt: row.authorized_at,
    revokedAt: row.revoked_at,
    failureReason: row.failure_reason,
    consentSummary: row.consent_summary,
  }
}

function mapPaymentAuditLog(row: AuditLogRow): PaymentAuditLogRecord {
  return {
    id: row.id,
    transactionId: row.transaction_id,
    orderId: row.order_id,
    sessionId: row.session_id,
    subscriptionId: row.subscription_id,
    eventType: row.event_type,
    previousStatus: row.previous_status,
    newStatus: row.new_status,
    actor: row.actor as PaymentAuditLogRecord['actor'],
    summary: row.summary,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: row.created_at,
  }
}

function mapActivityLog(row: LogRow): SubscriptionActivityLog {
  return {
    id: row.id,
    subscriptionId: row.subscription_id ?? '',
    eventType: row.event_type,
    summary: row.summary,
    source: row.source,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: row.created_at,
  }
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export const paymentService = {
  async checkRazorpayAvailability(): Promise<
    ServiceResult<{ configured: boolean; sandboxMode: boolean; provider: string | null }>
  > {
    if (!supabase || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: { configured: false, sandboxMode: false, provider: null }, error: null }
    }
    const token = await getAccessToken()
    if (!token) {
      return { data: { configured: false, sandboxMode: false, provider: null }, error: null }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
      })
      const json = (await res.json().catch(() => ({}))) as {
        configured?: boolean
        sandboxMode?: boolean
        provider?: string | null
      }
      return {
        configured: Boolean(json.configured),
        sandboxMode: Boolean(json.sandboxMode),
        provider: json.provider ?? null,
      }
    }, 'Failed to check payment provider availability.')
  },

  async listPaymentProviders(): Promise<ServiceResult<PaymentProviderRecord[]>> {
    if (!supabase) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('payment_providers')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true })
      if (error) throw error
      return (data ?? []).map(mapProvider)
    }, 'Failed to load payment providers.')
  },

  async listMerchantIntegrations(): Promise<ServiceResult<MerchantIntegrationRecord[]>> {
    if (!supabase) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('merchant_integrations')
        .select('*')
        .order('merchant_name', { ascending: true })
      if (error) throw error
      return (data ?? []).map(mapMerchantIntegration)
    }, 'Failed to load merchant capability registry.')
  },

  async listSubscriptionOrders(userId: string | null): Promise<ServiceResult<SubscriptionOrderRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return (data ?? []).map(mapOrder)
    }, 'Failed to load subscription orders.')
  },

  async listCheckoutSessions(
    userId: string | null,
  ): Promise<ServiceResult<MerchantCheckoutSessionRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('merchant_checkout_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return (data ?? []).map(mapSession)
    }, 'Failed to load checkout sessions.')
  },

  async listPaymentAuthorizations(
    userId: string | null,
  ): Promise<ServiceResult<PaymentAuthorizationRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('payment_authorizations')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return (data ?? []).map(mapAuthorization)
    }, 'Failed to load payment authorizations.')
  },

  async revokeAuthorization(
    userId: string | null,
    authorizationId: string,
  ): Promise<ServiceResult<PaymentAuthorizationRecord>> {
    if (!supabase || !userId) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('payment_authorizations')
        .update({ mandate_status: 'revoked', revoked_at: new Date().toISOString() })
        .eq('id', authorizationId)
        .eq('user_id', userId)
        .select('*')
        .single()
      if (error) throw error
      return mapAuthorization(data)
    }, 'Failed to revoke recurring mandate authorization.')
  },

  async listPaymentAuditLogs(
    userId: string | null,
    transactionId?: string,
  ): Promise<ServiceResult<PaymentAuditLogRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      let query = client
        .from('payment_audit_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      if (transactionId) {
        query = query.eq('transaction_id', transactionId)
      }
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map(mapPaymentAuditLog)
    }, 'Failed to load payment audit trail.')
  },

  async createExternalCheckoutSession(
    target: { subscriptionId?: string; planId?: string },
    idempotencyKey: string,
    options?: {
      mandateAuthorized?: boolean
      expectedPriceCents?: number
    },
  ): Promise<
    ServiceResult<{
      orderId: string
      orderReference: string
      sessionId: string
      transactionId: string
      checkoutUrl: string
      integrationLevel: MerchantIntegrationLevel
      merchantName: string
      planName: string
      expiresAt: string | null
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({
          action: 'create_external_session',
          subscriptionId: target.subscriptionId,
          planId: target.planId,
          idempotencyKey,
          mandateAuthorized: options?.mandateAuthorized ?? true,
          expectedPriceCents: options?.expectedPriceCents,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        orderId?: string
        orderReference?: string
        sessionId?: string
        transactionId?: string
        checkoutUrl?: string
        integrationLevel?: MerchantIntegrationLevel
        merchantName?: string
        planName?: string
        expiresAt?: string | null
        code?: string
        error?: string
      }
      if (!res.ok || !json.transactionId || !json.checkoutUrl) {
        throw {
          code: json.code || 'EXTERNAL_CHECKOUT_FAILED',
          message: json.error || 'Unable to create official merchant checkout session.',
        }
      }
      return {
        orderId: json.orderId ?? '',
        orderReference: json.orderReference ?? '',
        sessionId: json.sessionId ?? '',
        transactionId: json.transactionId,
        checkoutUrl: json.checkoutUrl,
        integrationLevel: json.integrationLevel ?? 'C_official_external_page',
        merchantName: json.merchantName ?? 'Merchant',
        planName: json.planName ?? 'Plan',
        expiresAt: json.expiresAt ?? null,
      }
    }, 'Failed to initiate official merchant checkout.')
  },

  async confirmExternalCheckoutResult(input: {
    transactionId: string
    outcome: 'unverified_paid' | 'pending' | 'cancelled'
    externalReference?: string
  }): Promise<ServiceResult<PaymentTransactionRecord>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'confirm_external_result', ...input }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        updated?: boolean
        transaction?: TransactionRow
        error?: string
      }
      if (!res.ok || !json.transaction) {
        throw {
          code: 'EXTERNAL_RESULT_FAILED',
          message: json.error || 'Failed to update external checkout status.',
        }
      }
      return mapTransaction(json.transaction)
    }, 'Failed to record external checkout return status.')
  },

  async createRazorpayOrder(
    target: string | { subscriptionId?: string; planId?: string },
    idempotencyKey: string,
    options?: {
      mandateAuthorized?: boolean
      paymentMethodId?: string
      paymentMethodSnapshot?: string
      expectedPriceCents?: number
    },
  ): Promise<
    ServiceResult<{
      transactionId: string
      orderId: string
      orderIdRecord?: string | null
      sessionId?: string | null
      keyId: string
      amountCents: number
      currency: string
      sandboxMode: boolean
      sessionExpiresAt: string | null
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    const payload =
      typeof target === 'string'
        ? { subscriptionId: target }
        : { subscriptionId: target.subscriptionId, planId: target.planId }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({
          action: 'create_order',
          ...payload,
          idempotencyKey,
          mandateAuthorized: options?.mandateAuthorized ?? false,
          paymentMethodId: options?.paymentMethodId ?? null,
          paymentMethodSnapshot: options?.paymentMethodSnapshot ?? null,
          expectedPriceCents: options?.expectedPriceCents,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        orderIdRecord?: string | null
        sessionId?: string | null
        transactionId?: string
        orderId?: string
        keyId?: string
        amountCents?: number
        currency?: string
        sandboxMode?: boolean
        sessionExpiresAt?: string | null
        code?: string
        error?: string
      }
      if (!res.ok || !json.orderId || !json.transactionId || !json.keyId) {
        throw {
          code: json.code || 'RAZORPAY_ORDER_FAILED',
          message: json.error || 'Unable to create Razorpay checkout order.',
        }
      }
      return {
        orderIdRecord: json.orderIdRecord ?? null,
        sessionId: json.sessionId ?? null,
        transactionId: json.transactionId,
        orderId: json.orderId,
        keyId: json.keyId,
        amountCents: json.amountCents ?? 0,
        currency: json.currency ?? 'INR',
        sandboxMode: Boolean(json.sandboxMode),
        sessionExpiresAt: json.sessionExpiresAt ?? null,
      }
    }, 'Failed to initiate Razorpay checkout.')
  },

  async cancelRazorpayOrder(transactionId: string): Promise<ServiceResult<{ cancelled: boolean }>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: { cancelled: false }, error: null }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'cancel_order', transactionId }),
      })
      const json = (await res.json().catch(() => ({}))) as { cancelled?: boolean }
      return { cancelled: Boolean(res.ok && json.cancelled) }
    }, 'Failed to cancel checkout session.')
  },

  async verifyRazorpayPayment(input: {
    transactionId: string
    razorpayOrderId: string
    razorpayPaymentId: string
    razorpaySignature: string
    planId?: string
  }): Promise<ServiceResult<PaymentTransactionRecord>> {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'verify_payment', ...input }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        verified?: boolean
        transaction?: TransactionRow
        error?: string
      }
      if (!res.ok || !json.verified || !json.transaction) {
        throw {
          code: 'PAYMENT_VERIFY_FAILED',
          message: json.error || 'Failed to verify payment signature.',
        }
      }
      return mapTransaction(json.transaction)
    }, 'Failed to verify Razorpay payment.')
  },

  async checkRefundStatus(
    transactionId: string,
  ): Promise<
    ServiceResult<{
      refunded: boolean
      refundStatus: string
      refundId: string | null
      transaction: PaymentTransactionRecord | null
    }>
  > {
    const token = await getAccessToken()
    if (!token || !env.supabaseUrl || !env.supabaseAnonKey) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const res = await fetch(`${env.supabaseUrl}/functions/v1/payment-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'check_refund_status', transactionId }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        refunded?: boolean
        refundStatus?: string
        refundId?: string | null
        transaction?: TransactionRow
        code?: string
        error?: string
      }
      if (!res.ok) {
        throw {
          code: json.code || 'REFUND_CHECK_FAILED',
          message: json.error || 'Failed to check refund status.',
        }
      }
      return {
        refunded: Boolean(json.refunded),
        refundStatus: json.refundStatus ?? 'unknown',
        refundId: json.refundId ?? null,
        transaction: json.transaction ? mapTransaction(json.transaction) : null,
      }
    }, 'Failed to check refund status.')
  },

  async listPaymentMethods(userId: string | null): Promise<ServiceResult<PaymentMethodRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('payment_methods')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map(mapPaymentMethod)
    }, 'Failed to load saved payment methods.')
  },

  async addPaymentMethod(
    userId: string | null,
    input: {
      label: string
      methodType: PaymentMethodType
      brand?: string | null
      last4?: string | null
      upiHandleMasked?: string | null
      expiryMonth?: number | null
      expiryYear?: number | null
      mandateSupported?: boolean
      isDefault?: boolean
    },
  ): Promise<ServiceResult<PaymentMethodRecord>> {
    if (!supabase || !userId) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const cleanLast4 = input.last4 ? input.last4.replace(/\D/g, '').slice(-4) : null
      if (input.isDefault) {
        await client
          .from('payment_methods')
          .update({ is_default: false })
          .eq('user_id', userId)
      }
      const { data, error } = await client
        .from('payment_methods')
        .insert({
          user_id: userId,
          label: input.label.trim(),
          method_type: input.methodType,
          brand: input.brand?.trim() || null,
          last4: cleanLast4 || null,
          upi_handle: input.upiHandleMasked?.trim() || null,
          mandate_supported: Boolean(input.mandateSupported ?? input.methodType === 'upi'),
          is_default: Boolean(input.isDefault),
        })
        .select('*')
        .single()
      if (error) throw error
      return mapPaymentMethod(data)
    }, 'Failed to save payment method metadata.')
  },

  async deletePaymentMethod(methodId: string): Promise<ServiceResult<void>> {
    if (!supabase) return { data: undefined, error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client.from('payment_methods').delete().eq('id', methodId)
      if (error) throw error
    }, 'Failed to remove payment method.')
  },

  async listTransactions(userId: string | null): Promise<ServiceResult<PaymentTransactionRecord[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('payment_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return (data ?? []).map(mapTransaction)
    }, 'Failed to load payment transactions.')
  },

  async recordManualPayment(
    userId: string | null,
    input: {
      subscriptionId: string
      subscriptionName: string
      amountCents: number
      currency: string
      dueDate: string
      status: 'successful' | 'completed' | 'failed'
      notes?: string | null
      externalPortalUrl?: string | null
    },
  ): Promise<ServiceResult<PaymentTransactionRecord>> {
    if (!supabase || !userId) {
      return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }
    }
    const isPaid = input.status === 'successful' || input.status === 'completed'
    return executeService(async () => {
      const client = requireSupabaseClient()
      const nowIso = new Date().toISOString()
      const { data, error } = await client
        .from('payment_transactions')
        .insert({
          user_id: userId,
          subscription_id: input.subscriptionId,
          merchant_name: input.subscriptionName,
          amount_cents: Math.max(0, Math.round(input.amountCents)),
          currency: input.currency,
          status: input.status,
          verification_source: 'manual_user_record',
          provider: 'manual',
          idempotency_key: crypto.randomUUID(),
          due_date: input.dueDate,
          paid_at: isPaid ? nowIso : null,
          failure_reason: input.status === 'failed' ? input.notes?.trim() || 'Marked failed by user' : null,
          receipt_url: input.externalPortalUrl ?? null,
          notes: input.notes?.trim() || null,
        })
        .select('*')
        .single()
      if (error) throw error

      await client.from('payment_audit_logs').insert({
        user_id: userId,
        transaction_id: data.id,
        subscription_id: input.subscriptionId,
        event_type: isPaid ? 'manual_payment_recorded' : 'manual_failure_recorded',
        previous_status: 'created',
        new_status: input.status,
        actor: 'user',
        summary: isPaid
          ? `User manually recorded payment for ${input.subscriptionName}`
          : `User manually recorded failure for ${input.subscriptionName}`,
      })

      await client.from('subscription_activity_logs').insert({
        user_id: userId,
        subscription_id: input.subscriptionId,
        event_type: isPaid ? 'manual_payment_recorded' : 'payment_failed_recorded',
        summary: isPaid
          ? `User recorded external payment for ${input.subscriptionName}`
          : `User marked billing failure for ${input.subscriptionName}`,
        source: 'user',
      })

      return mapTransaction(data)
    }, 'Failed to record payment event.')
  },

  async listActivityLogs(
    userId: string | null,
    subscriptionId: string,
  ): Promise<ServiceResult<SubscriptionActivityLog[]>> {
    if (!supabase || !userId) return { data: [], error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client
        .from('subscription_activity_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('subscription_id', subscriptionId)
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return (data ?? []).map(mapActivityLog)
    }, 'Failed to load activity history.')
  },

  async appendActivityLog(
    userId: string | null,
    subscriptionId: string,
    eventType: string,
    summary: string,
    source = 'user',
  ): Promise<ServiceResult<void>> {
    if (!supabase || !userId) return { data: undefined, error: null }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { error } = await client.from('subscription_activity_logs').insert({
        user_id: userId,
        subscription_id: subscriptionId,
        event_type: eventType,
        summary,
        source,
      })
      if (error) throw error
    }, 'Failed to write activity log.')
  },
}
