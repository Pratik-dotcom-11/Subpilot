// Supabase Edge Function: payment-webhook
// Verifies Razorpay HMAC-SHA256 webhook signatures, deduplicates delivered events via
// `payment_webhook_events`, and updates `payment_transactions` & `subscriptions` safely.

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
  const paymentEntity = ((payload.payload as Record<string, unknown> | undefined)?.payment as
    | { entity?: Record<string, unknown> }
    | undefined)?.entity

  const paymentId = typeof paymentEntity?.id === 'string' ? paymentEntity.id : ''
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
    payload_summary: { orderId, paymentId, eventType },
  })

  if (dedupError?.code === '23505') {
    return jsonResponse({ duplicate: true, processed: true }, 200)
  }

  if (orderId) {
    const { data: tx } = await admin
      .from('payment_transactions')
      .select('id, user_id, subscription_id')
      .eq('provider_order_id', orderId)
      .maybeSingle()

    if (tx) {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        await admin
          .from('payment_transactions')
          .update({
            status: 'completed',
            verification_source: 'razorpay_verified',
            provider_payment_id: paymentId || null,
            paid_at: new Date().toISOString(),
            failure_reason: null,
          })
          .eq('id', tx.id)

        if (tx.subscription_id) {
          await admin
            .from('subscriptions')
            .update({ status: 'active' })
            .eq('id', tx.subscription_id)
            .eq('user_id', tx.user_id)

          await admin.from('subscription_activity_logs').insert({
            user_id: tx.user_id,
            subscription_id: tx.subscription_id,
            event_type: 'webhook_payment_captured',
            summary: `Webhook verified payment ${paymentId || orderId}`,
            source: 'razorpay_webhook',
          })
        }
      } else if (eventType === 'payment.failed') {
        await admin
          .from('payment_transactions')
          .update({
            status: 'failed',
            verification_source: 'razorpay_verified',
            provider_payment_id: paymentId || null,
            failure_reason: errorDesc || 'Payment failed at provider.',
          })
          .eq('id', tx.id)

        if (tx.subscription_id) {
          await admin
            .from('subscriptions')
            .update({ status: 'payment_failed' })
            .eq('id', tx.subscription_id)
            .eq('user_id', tx.user_id)

          await admin.from('subscription_activity_logs').insert({
            user_id: tx.user_id,
            subscription_id: tx.subscription_id,
            event_type: 'webhook_payment_failed',
            summary: errorDesc || 'Webhook reported payment failure.',
            source: 'razorpay_webhook',
          })
        }
      }
    }
  }

  return jsonResponse({ received: true }, 200)
})
