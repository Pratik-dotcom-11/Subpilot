// Supabase Edge Function: payment-checkout
// Modular server-side Razorpay Sandbox/Live checkout orchestrator:
//   - Validates plan/subscription & merchant integration authorization (never fakes external merchants)
//   - Enforces explicit user authorization & mandate confirmation
//   - Tracks 30-minute checkout session expiration & idempotency
//   - Verifies HMAC-SHA256 signature & provider amount/status before marking 'successful'
//   - Records 'cancelled' when user dismisses checkout cleanly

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
        supportedCapabilities: ['upi', 'upi_autopay', 'card', 'netbanking', 'wallet'],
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

  if (action === 'cancel_order') {
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''
    if (!transactionId) {
      return jsonResponse({ error: 'transactionId is required.' }, 400)
    }

    const { data: tx } = await supabase
      .from('payment_transactions')
      .select('id, status, subscription_id')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!tx) {
      return jsonResponse({ error: 'Transaction not found.' }, 404)
    }

    if (tx.status === 'pending' || tx.status === 'processing') {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'cancelled',
          failure_reason: 'Checkout cancelled before completion.',
        })
        .eq('id', tx.id)
        .eq('user_id', user.id)
    }

    return jsonResponse({ cancelled: true, transactionId: tx.id }, 200)
  }

  if (action === 'verify_payment') {
    const orderId = typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : ''
    const paymentId = typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId.trim() : ''
    const signature = typeof body.razorpaySignature === 'string' ? body.razorpaySignature.trim() : ''
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''

    if (!orderId || !paymentId || !signature || !transactionId) {
      return jsonResponse({ error: 'Missing payment verification parameters.' }, 400)
    }

    const { data: existingTx } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .eq('provider_order_id', orderId)
      .maybeSingle()

    if (!existingTx) {
      return jsonResponse({ error: 'Checkout transaction not found for this order.' }, 404)
    }

    if (
      (existingTx.status === 'successful' || existingTx.status === 'completed') &&
      existingTx.provider_payment_id === paymentId
    ) {
      return jsonResponse(
        { verified: true, alreadyVerified: true, subscriptionId: existingTx.subscription_id, transaction: existingTx },
        200,
      )
    }

    if (existingTx.status === 'cancelled' || existingTx.status === 'refunded') {
      return jsonResponse(
        { code: 'INVALID_PAYMENT_STATE', error: `Cannot verify payment in ${existingTx.status} state.` },
        409,
      )
    }

    if (
      existingTx.session_expires_at &&
      new Date(existingTx.session_expires_at).getTime() < Date.now()
    ) {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'failed',
          failure_reason: 'Checkout session expired prior to payment confirmation.',
        })
        .eq('id', existingTx.id)
        .eq('user_id', user.id)
      return jsonResponse(
        { code: 'SESSION_EXPIRED', error: 'Checkout session has expired. Please start a fresh checkout.' },
        410,
      )
    }

    const expected = await hmacSha256Hex(razorpayKeySecret, `${orderId}|${paymentId}`)
    if (!constantTimeEqual(expected, signature)) {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'failed',
          provider_signature_verified: false,
          failure_reason: 'Signature verification failed.',
        })
        .eq('id', existingTx.id)
        .eq('user_id', user.id)
      return jsonResponse({ code: 'INVALID_SIGNATURE', error: 'Invalid payment signature.' }, 400)
    }

    // Cross-check payment entity directly with Razorpay server when reachable
    const rzpPayRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
      },
      signal: AbortSignal.timeout(7_000),
    }).catch(() => null)

    let methodSnapshot = existingTx.payment_method_snapshot
    if (rzpPayRes?.ok) {
      const rzpPayJson = (await rzpPayRes.json().catch(() => null)) as {
        id?: string
        amount?: number
        currency?: string
        status?: string
        method?: string
      } | null
      if (rzpPayJson) {
        if (
          typeof rzpPayJson.amount === 'number' &&
          rzpPayJson.amount !== Math.max(100, existingTx.amount_cents)
        ) {
          await supabase
            .from('payment_transactions')
            .update({
              status: 'failed',
              failure_reason: 'Provider payment amount mismatch.',
            })
            .eq('id', existingTx.id)
            .eq('user_id', user.id)
          return jsonResponse({ code: 'AMOUNT_MISMATCH', error: 'Verified provider amount does not match order.' }, 400)
        }
        if (rzpPayJson.status === 'failed') {
          await supabase
            .from('payment_transactions')
            .update({
              status: 'failed',
              failure_reason: 'Provider reported payment status failed.',
            })
            .eq('id', existingTx.id)
            .eq('user_id', user.id)
          return jsonResponse({ code: 'PROVIDER_PAYMENT_FAILED', error: 'Provider marked payment failed.' }, 400)
        }
        if (rzpPayJson.method) {
          methodSnapshot = rzpPayJson.method.toUpperCase()
        }
      }
    }

    const paidAt = new Date().toISOString()
    const { data: updatedTx, error: txErr } = await supabase
      .from('payment_transactions')
      .update({
        status: 'successful',
        verification_source: 'razorpay_verified',
        provider_signature_verified: true,
        provider_payment_id: paymentId,
        payment_method_snapshot: methodSnapshot,
        paid_at: paidAt,
        failure_reason: null,
      })
      .eq('id', existingTx.id)
      .eq('user_id', user.id)
      .select('*')
      .single()

    if (txErr || !updatedTx) {
      return jsonResponse({ error: 'Unable to update verified transaction.' }, 404)
    }

    let resolvedSubscriptionId = updatedTx.subscription_id
    const planIdFromNotes = typeof body.planId === 'string' ? body.planId.trim() : ''

    if (!resolvedSubscriptionId && planIdFromNotes) {
      const { data: plan } = await supabase
        .from('service_plans')
        .select('*, subscription_services(*)')
        .eq('id', planIdFromNotes)
        .maybeSingle()

      if (plan) {
        const svc = plan.subscription_services as {
          id?: string
          name?: string
          category?: string
          website_url?: string
          logo_url?: string
        } | null
        const nextBillingDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
        const { data: newSub } = await supabase
          .from('subscriptions')
          .insert({
            user_id: user.id,
            service_id: plan.service_id,
            plan_id: plan.id,
            name: svc?.name ?? plan.plan_name,
            vendor: svc?.name ?? null,
            plan_name: plan.plan_name,
            category: svc?.category ?? 'productivity',
            amount_cents: plan.price_cents,
            currency: plan.currency,
            billing_cycle: plan.billing_cycle,
            status: 'active',
            status_source: 'provider_verified',
            source: 'directory',
            payment_integration_status: 'direct_razorpay',
            evidence_status: 'provider_api_verified',
            integration_state: 'direct_provider_available',
            verification_confidence: 'high',
            verification_confidence_score: 98,
            verification_evidence_ref: paymentId,
            last_evidence_checked_at: paidAt,
            next_billing_date: nextBillingDate,
            logo_url: svc?.logo_url ?? null,
            website_url: svc?.website_url ?? null,
          })
          .select('id')
          .single()

        if (newSub?.id) {
          resolvedSubscriptionId = newSub.id
          await supabase
            .from('payment_transactions')
            .update({ subscription_id: newSub.id })
            .eq('id', updatedTx.id)
            .eq('user_id', user.id)
        }
      }
    }

    if (resolvedSubscriptionId) {
      await supabase
        .from('subscriptions')
        .update({
          status: 'active',
          status_source: 'provider_verified',
          evidence_status: 'provider_api_verified',
          integration_state: 'direct_provider_available',
          verification_confidence: 'high',
          verification_confidence_score: 98,
          verification_evidence_ref: paymentId,
          last_evidence_checked_at: paidAt,
          verification_error_code: null,
          verification_error_message: null,
        })
        .eq('id', resolvedSubscriptionId)
        .eq('user_id', user.id)

      await supabase.from('subscription_activity_logs').insert({
        user_id: user.id,
        subscription_id: resolvedSubscriptionId,
        event_type: 'payment_verified',
        summary: `Verified Razorpay payment ${paymentId}`,
        source: 'razorpay_webhook',
        metadata: { orderId, paymentId, signatureVerified: true },
      })
    }

    return jsonResponse(
      { verified: true, subscriptionId: resolvedSubscriptionId, transaction: updatedTx },
      200,
    )
  }

  // Create idempotent Razorpay Sandbox Order (requires explicit mandate/authorization confirmation)
  const mandateAuthorized = Boolean(body.mandateAuthorized)
  if (!mandateAuthorized) {
    return jsonResponse(
      {
        code: 'AUTHORIZATION_REQUIRED',
        error: 'Explicit payment & mandate authorization is required before initiating checkout.',
      },
      400,
    )
  }

  const subscriptionId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : ''
  const planId = typeof body.planId === 'string' ? body.planId.trim() : ''
  const paymentMethodId = typeof body.paymentMethodId === 'string' ? body.paymentMethodId.trim() : null
  const paymentMethodSnapshot =
    typeof body.paymentMethodSnapshot === 'string' ? body.paymentMethodSnapshot.trim().slice(0, 80) : null
  const idempotencyKey =
    typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim()
      : crypto.randomUUID()

  if (!subscriptionId && !planId) {
    return jsonResponse({ error: 'subscriptionId or planId is required.' }, 400)
  }

  let targetName = 'Subscription'
  let targetAmountCents = 0
  let targetCurrency = 'INR'
  let resolvedSubId: string | null = null
  let notesPayload: Record<string, string> = { user_id: user.id }

  if (subscriptionId) {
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
          error: `${sub.name} uses External Checkout — official merchant portal billing is required instead of unauthorized in-app charging.`,
        },
        400,
      )
    }

    targetName = sub.name
    targetAmountCents = sub.amount_cents
    targetCurrency = sub.currency
    resolvedSubId = sub.id
    notesPayload = { subscription_id: sub.id, user_id: user.id }
  } else {
    const { data: plan, error: planErr } = await supabase
      .from('service_plans')
      .select('id, plan_name, price_cents, currency, supports_direct_checkout, is_active, pricing_unavailable, subscription_services(name)')
      .eq('id', planId)
      .maybeSingle()

    if (planErr || !plan || !plan.is_active) {
      return jsonResponse({ error: 'Active plan not found.' }, 404)
    }

    const svcName = (plan.subscription_services as { name?: string } | null)?.name ?? plan.plan_name
    if (plan.pricing_unavailable) {
      return jsonResponse(
        {
          code: 'PRICING_UNAVAILABLE',
          error: `Verified pricing is currently unavailable for ${svcName} (${plan.plan_name}).`,
        },
        400,
      )
    }

    if (!plan.supports_direct_checkout) {
      return jsonResponse(
        {
          code: 'EXTERNAL_PAYMENT_ONLY',
          error: `${svcName} (${plan.plan_name}) requires an official merchant partnership and uses External Checkout.`,
        },
        400,
      )
    }

    targetName = `${svcName} — ${plan.plan_name}`
    targetAmountCents = plan.price_cents
    targetCurrency = plan.currency
    notesPayload = { plan_id: plan.id, user_id: user.id }
  }

  const { data: existingTx } = await supabase
    .from('payment_transactions')
    .select('*')
    .eq('user_id', user.id)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (existingTx?.provider_order_id && existingTx.status === 'pending') {
    const isExpired =
      existingTx.session_expires_at &&
      new Date(existingTx.session_expires_at).getTime() < Date.now()

    if (!isExpired) {
      return jsonResponse(
        {
          transactionId: existingTx.id,
          orderId: existingTx.provider_order_id,
          keyId: razorpayKeyId,
          amountCents: existingTx.amount_cents,
          currency: existingTx.currency,
          sandboxMode,
          sessionExpiresAt: existingTx.session_expires_at,
        },
        200,
      )
    }

    await supabase
      .from('payment_transactions')
      .update({ status: 'cancelled', failure_reason: 'Previous checkout session expired.' })
      .eq('id', existingTx.id)
      .eq('user_id', user.id)
  }

  const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
    },
    body: JSON.stringify({
      amount: Math.max(100, targetAmountCents),
      currency: targetCurrency,
      receipt: `subpilot_${(resolvedSubId ?? planId).slice(0, 8)}_${Date.now()}`,
      notes: { ...notesPayload, target_name: targetName },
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

  const sessionExpiresAt = new Date(Date.now() + 30 * 60_000).toISOString()
  const finalIdempotencyKey =
    existingTx?.status === 'cancelled' || existingTx?.status === 'failed'
      ? `${idempotencyKey}_r_${Date.now().toString(36)}`
      : idempotencyKey

  const { data: tx, error: insertErr } = await supabase
    .from('payment_transactions')
    .insert({
      user_id: user.id,
      subscription_id: resolvedSubId,
      payment_method_id: paymentMethodId || null,
      payment_method_snapshot: paymentMethodSnapshot,
      amount_cents: targetAmountCents,
      currency: targetCurrency,
      status: 'pending',
      verification_source: 'razorpay_verified',
      provider: 'razorpay',
      provider_order_id: orderJson.id,
      idempotency_key: finalIdempotencyKey,
      mandate_authorized: true,
      session_expires_at: sessionExpiresAt,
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
      amountCents: targetAmountCents,
      currency: targetCurrency,
      sandboxMode,
      sessionExpiresAt,
    },
    200,
  )
})
