// Supabase Edge Function: payment-checkout
// Creates idempotent Razorpay Sandbox orders server-side for authorized direct_razorpay
// services and verifies returned Razorpay payment signatures using HMAC-SHA256.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID')?.trim() ?? ''
  const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET')?.trim() ?? ''

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Authorization header is required.' }, 401)
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized request.' }, 401)
  }

  const razorpayConfigured = Boolean(razorpayKeyId && razorpayKeySecret)
  const sandboxMode = razorpayKeyId.startsWith('rzp_test_')

  if (req.method === 'GET') {
    return jsonResponse(
      {
        configured: razorpayConfigured,
        sandboxMode,
        provider: razorpayConfigured ? 'razorpay' : null,
      },
      200,
    )
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  if (!razorpayConfigured) {
    return jsonResponse(
      {
        code: 'RAZORPAY_NOT_CONFIGURED',
        error:
          'Razorpay sandbox credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured in Supabase Edge Function Secrets.',
      },
      503,
    )
  }

  const action = typeof body.action === 'string' ? body.action : 'create_order'

  if (action === 'verify_payment') {
    const orderId = typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : ''
    const paymentId = typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId.trim() : ''
    const signature = typeof body.razorpaySignature === 'string' ? body.razorpaySignature.trim() : ''
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''

    if (!orderId || !paymentId || !signature || !transactionId) {
      return jsonResponse({ error: 'Missing payment verification parameters.' }, 400)
    }

    const expected = await hmacSha256Hex(razorpayKeySecret, `${orderId}|${paymentId}`)
    if (!constantTimeEqual(expected, signature)) {
      await supabase
        .from('payment_transactions')
        .update({ status: 'failed', failure_reason: 'Signature verification failed.' })
        .eq('id', transactionId)
        .eq('user_id', user.id)
      return jsonResponse({ error: 'Invalid payment signature.' }, 400)
    }

    const paidAt = new Date().toISOString()
    const { data: updatedTx, error: txErr } = await supabase
      .from('payment_transactions')
      .update({
        status: 'completed',
        verification_source: 'razorpay_verified',
        provider_payment_id: paymentId,
        paid_at: paidAt,
        failure_reason: null,
      })
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .eq('provider_order_id', orderId)
      .select('*')
      .single()

    if (txErr || !updatedTx) {
      return jsonResponse({ error: 'Unable to update verified transaction.' }, 404)
    }

    if (updatedTx.subscription_id) {
      await supabase
        .from('subscriptions')
        .update({ status: 'active' })
        .eq('id', updatedTx.subscription_id)
        .eq('user_id', user.id)

      await supabase.from('subscription_activity_logs').insert({
        user_id: user.id,
        subscription_id: updatedTx.subscription_id,
        event_type: 'payment_verified',
        summary: `Verified Razorpay payment ${paymentId}`,
        source: 'razorpay_webhook',
        metadata: { orderId, paymentId },
      })
    }

    return jsonResponse({ verified: true, transaction: updatedTx }, 200)
  }

  // Create idempotent Razorpay Sandbox Order
  const subscriptionId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : ''
  const idempotencyKey =
    typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim()
      : crypto.randomUUID()

  if (!subscriptionId) {
    return jsonResponse({ error: 'subscriptionId is required.' }, 400)
  }

  const { data: sub, error: subErr } = await supabase
    .from('subscriptions')
    .select('id, name, amount_cents, currency, payment_integration_status')
    .eq('id', subscriptionId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (subErr || !sub) {
    return jsonResponse({ error: 'Subscription not found.' }, 404)
  }

  if (sub.payment_integration_status !== 'direct_razorpay') {
    return jsonResponse(
      {
        code: 'EXTERNAL_PAYMENT_ONLY',
        error: `${sub.name} uses official external merchant billing rather than direct Razorpay checkout.`,
      },
      400,
    )
  }

  const { data: existingTx } = await supabase
    .from('payment_transactions')
    .select('*')
    .eq('user_id', user.id)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (existingTx?.provider_order_id) {
    return jsonResponse(
      {
        transactionId: existingTx.id,
        orderId: existingTx.provider_order_id,
        keyId: razorpayKeyId,
        amountCents: existingTx.amount_cents,
        currency: existingTx.currency,
        sandboxMode,
      },
      200,
    )
  }

  const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
    },
    body: JSON.stringify({
      amount: Math.max(100, sub.amount_cents),
      currency: sub.currency,
      receipt: `subpilot_${sub.id.slice(0, 8)}_${Date.now()}`,
      notes: { subscription_id: sub.id, user_id: user.id },
    }),
  })

  const orderJson = (await orderRes.json().catch(() => ({}))) as {
    id?: string
    error?: { description?: string }
  }

  if (!orderRes.ok || !orderJson.id) {
    return jsonResponse(
      { error: orderJson.error?.description || 'Failed to create Razorpay order.' },
      502,
    )
  }

  const { data: tx, error: insertErr } = await supabase
    .from('payment_transactions')
    .insert({
      user_id: user.id,
      subscription_id: sub.id,
      amount_cents: sub.amount_cents,
      currency: sub.currency,
      status: 'pending',
      verification_source: 'razorpay_verified',
      provider: 'razorpay',
      provider_order_id: orderJson.id,
      idempotency_key: idempotencyKey,
      due_date: new Date().toISOString().slice(0, 10),
    })
    .select('id')
    .single()

  if (insertErr || !tx) {
    return jsonResponse({ error: 'Failed to record pending payment transaction.' }, 500)
  }

  return jsonResponse(
    {
      transactionId: tx.id,
      orderId: orderJson.id,
      keyId: razorpayKeyId,
      amountCents: sub.amount_cents,
      currency: sub.currency,
      sandboxMode,
    },
    200,
  )
})
