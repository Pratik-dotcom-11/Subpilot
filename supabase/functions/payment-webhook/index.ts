// Supabase Edge Function: payment-webhook
// Verifies Razorpay HMAC-SHA256 webhook signatures, prevents duplicate delivery via
// `payment_webhook_events`, enforces valid payment state transitions across all lifecycle
// states, synchronizes orders/sessions/authorizations/subscriptions, and writes audit logs.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}

async function hmacSha256Hex(secret: string, rawBody: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  created: ['checkout_initiated', 'pending', 'unverified', 'cancelled', 'failed'],
  checkout_initiated: ['pending', 'processing', 'successful', 'failed', 'cancelled', 'unverified'],
  upcoming: ['due', 'created', 'checkout_initiated', 'pending', 'processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  due: ['created', 'checkout_initiated', 'pending', 'processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  pending: ['processing', 'successful', 'completed', 'failed', 'cancelled', 'unverified'],
  processing: ['successful', 'completed', 'failed', 'cancelled'],
  unverified: ['successful', 'failed', 'cancelled', 'pending'],
  successful: ['refunded'],
  completed: ['refunded'],
  failed: ['created', 'checkout_initiated', 'pending', 'processing'],
  cancelled: ['created', 'checkout_initiated', 'pending'],
  refunded: [],
}

function canTransition(current: string, next: string): boolean {
  if (current === next) return true
  return ALLOWED_TRANSITIONS[current]?.includes(next) ?? false
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')?.trim() ?? ''

  if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
    return jsonResponse({ error: 'Webhook server secret is not configured.' }, 503)
  }

  const signature = req.headers.get('X-Razorpay-Signature')?.trim() ?? ''
  const eventIdHeader = req.headers.get('X-Razorpay-Event-Id')?.trim() ?? ''
  const rawBody = await req.text()

  const expected = await hmacSha256Hex(webhookSecret, rawBody)
  if (!signature || !constantTimeEqual(expected, signature)) {
    return jsonResponse({ error: 'Invalid Razorpay webhook signature.' }, 401)
  }

  let payload: Record<string, unknown> = {}
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return jsonResponse({ error: 'Invalid JSON webhook body.' }, 400)
  }

  const eventType = typeof payload.event === 'string' ? payload.event : 'unknown'
  const payloadNode = payload.payload as Record<string, unknown> | undefined
  const paymentEntity = (payloadNode?.payment as { entity?: Record<string, unknown> } | undefined)?.entity
  const refundEntity = (payloadNode?.refund as { entity?: Record<string, unknown> } | undefined)?.entity

  const paymentId =
    typeof paymentEntity?.id === 'string'
      ? paymentEntity.id
      : typeof refundEntity?.payment_id === 'string'
        ? refundEntity.payment_id
        : ''
  const refundId = typeof refundEntity?.id === 'string' ? refundEntity.id : ''
  const orderId = typeof paymentEntity?.order_id === 'string' ? paymentEntity.order_id : ''
  const errorDesc =
    typeof paymentEntity?.error_description === 'string' ? paymentEntity.error_description : null

  const dedupEventId = eventIdHeader || `${eventType}:${paymentId || orderId}`
  const admin = createClient(supabaseUrl, serviceRoleKey)

  const { error: dedupError } = await admin.from('payment_webhook_events').insert({
    provider: 'razorpay',
    event_id: dedupEventId,
    event_type: eventType,
    signature_verified: true,
    payload_summary: { orderId, paymentId, refundId, eventType },
  })

  if (dedupError?.code === '23505') {
    return jsonResponse({ duplicate: true, processed: true }, 200)
  }

  const txQuery = orderId
    ? admin
        .from('payment_transactions')
        .select('id, user_id, subscription_id, order_id, session_id, authorization_id, status')
        .eq('provider_order_id', orderId)
        .maybeSingle()
    : paymentId
      ? admin
          .from('payment_transactions')
          .select('id, user_id, subscription_id, order_id, session_id, authorization_id, status')
          .eq('provider_payment_id', paymentId)
          .maybeSingle()
      : null

  if (txQuery) {
    const { data: tx } = await txQuery

    if (tx) {
      let nextStatus: string | null = null
      if (eventType === 'payment.authorized') {
        nextStatus = 'processing'
      } else if (eventType === 'payment.captured' || eventType === 'order.paid') {
        nextStatus = 'successful'
      } else if (eventType === 'payment.failed') {
        nextStatus = 'failed'
      } else if (
        eventType === 'refund.created' ||
        eventType === 'refund.processed' ||
        eventType === 'payment.refunded'
      ) {
        nextStatus = 'refunded'
      }

      if (nextStatus && canTransition(tx.status, nextStatus)) {
        const nowIso = new Date().toISOString()
        await admin
          .from('payment_transactions')
          .update({
            status: nextStatus,
            verification_source: 'payment_provider_verified',
            provider_signature_verified: true,
            provider_payment_id: paymentId || null,
            ...(nextStatus === 'successful' ? { paid_at: nowIso, failure_reason: null } : {}),
            ...(nextStatus === 'failed'
              ? { failure_reason: errorDesc || 'Payment failed at provider.' }
              : {}),
            ...(nextStatus === 'refunded'
              ? { refund_status: 'processed', refund_reference: refundId || paymentId || null }
              : {}),
          })
          .eq('id', tx.id)

        if (tx.order_id) {
          await admin
            .from('subscription_orders')
            .update({ status: nextStatus })
            .eq('id', tx.order_id)
        }
        if (tx.session_id) {
          await admin
            .from('merchant_checkout_sessions')
            .update({
              state: nextStatus,
              ...(nextStatus === 'successful' || nextStatus === 'refunded'
                ? { completed_at: nowIso }
                : {}),
            })
            .eq('id', tx.session_id)
        }
        if (tx.authorization_id && (nextStatus === 'successful' || nextStatus === 'failed')) {
          await admin
            .from('payment_authorizations')
            .update({
              mandate_status: nextStatus === 'successful' ? 'active' : 'failed',
              mandate_reference: paymentId || orderId || null,
              failure_reason: nextStatus === 'failed' ? errorDesc || 'Provider failed payment.' : null,
            })
            .eq('id', tx.authorization_id)
        }

        await admin.from('payment_audit_logs').insert({
          user_id: tx.user_id,
          transaction_id: tx.id,
          order_id: tx.order_id,
          session_id: tx.session_id,
          subscription_id: tx.subscription_id,
          event_type: `webhook_${eventType.replace(/\./g, '_')}`,
          previous_status: tx.status,
          new_status: nextStatus,
          actor: 'webhook',
          summary:
            nextStatus === 'successful'
              ? `Webhook verified payment ${paymentId || orderId}`
              : nextStatus === 'failed'
                ? errorDesc || 'Webhook reported payment failure.'
                : `Webhook updated transaction state to ${nextStatus}`,
          metadata: { orderId, paymentId, refundId, eventType, nextStatus },
        })

        if (tx.subscription_id) {
          if (nextStatus === 'successful') {
            await admin
              .from('subscriptions')
              .update({
                status: 'active',
                status_source: 'provider_verified',
                evidence_status: 'provider_api_verified',
                verification_confidence: 'high',
                verification_confidence_score: 98,
                verification_evidence_ref: paymentId || orderId,
                last_evidence_checked_at: nowIso,
              })
              .eq('id', tx.subscription_id)
              .eq('user_id', tx.user_id)
          } else if (nextStatus === 'failed') {
            await admin
              .from('subscriptions')
              .update({
                status: 'payment_failed',
                status_source: 'provider_verified',
              })
              .eq('id', tx.subscription_id)
              .eq('user_id', tx.user_id)
          }

          await admin.from('subscription_activity_logs').insert({
            user_id: tx.user_id,
            subscription_id: tx.subscription_id,
            event_type: `webhook_${eventType.replace(/\./g, '_')}`,
            summary:
              nextStatus === 'successful'
                ? `Webhook verified payment ${paymentId || orderId}`
                : nextStatus === 'failed'
                  ? errorDesc || 'Webhook reported payment failure.'
                  : `Webhook updated transaction state to ${nextStatus}`,
            source: 'razorpay_webhook',
            metadata: { orderId, paymentId, eventType, nextStatus },
          })
        }
      }
    }
  }

  return jsonResponse({ received: true }, 200)
})
