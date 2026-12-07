import type { Database } from '@/integrations/supabase'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import type {
  PaymentMethodRecord,
  PaymentMethodType,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  PaymentVerificationSource,
  SubscriptionActivityLog,
} from '@/types'
import { executeService, type ServiceResult } from './base'

type MethodRow = Database['public']['Tables']['payment_methods']['Row']
type TransactionRow = Database['public']['Tables']['payment_transactions']['Row']
type LogRow = Database['public']['Tables']['subscription_activity_logs']['Row']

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
    paymentMethodId: row.payment_method_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status as PaymentTransactionStatus,
    verificationSource: row.verification_source as PaymentVerificationSource,
    provider: row.provider,
    providerOrderId: row.provider_order_id,
    providerPaymentId: row.provider_payment_id,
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

  async createRazorpayOrder(
    target: string | { subscriptionId?: string; planId?: string },
    idempotencyKey: string,
    options?: {
      mandateAuthorized?: boolean
      paymentMethodId?: string
      paymentMethodSnapshot?: string
    },
  ): Promise<
    ServiceResult<{
      transactionId: string
      orderId: string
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
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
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
        .limit(80)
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

      await client.from('subscription_activity_logs').insert({
        user_id: userId,
        subscription_id: input.subscriptionId,
        event_type: isPaid ? 'manual_payment_recorded' : 'payment_failed_recorded',
        summary:
          isPaid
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
