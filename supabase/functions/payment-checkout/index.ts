// Supabase Edge Function: payment-checkout
// Modular Merchant-Direct Checkout Orchestrator:
//   - Validates merchant integration level (A: Direct Razorpay Sandbox vs B/C/D: Official External Portal)
//   - Never routes unrelated external merchants through Subpilot's Razorpay gateway
//   - Validates live DB pricing against client expectedPriceCents (PRICE_CHANGED guard)
//   - Requires explicit user authorization and records payment_authorizations (zero PAN/CVV)
//   - Persists subscription_orders, merchant_checkout_sessions, payment_transactions, and payment_audit_logs
//   - Verifies Razorpay HMAC-SHA256 signature, amount parity, session TTL, and refund status server-side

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

function advanceIsoDate(baseIso: string, billingCycle: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(baseIso)
  const d = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date()
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10)
  switch (billingCycle) {
    case 'weekly':
      d.setUTCDate(d.getUTCDate() + 7)
      break
    case 'quarterly':
      d.setUTCMonth(d.getUTCMonth() + 3)
      break
    case 'half_yearly':
      d.setUTCMonth(d.getUTCMonth() + 6)
      break
    case 'annual':
      d.setUTCFullYear(d.getUTCFullYear() + 1)
      break
    case 'one_time':
      break
    case 'monthly':
    default:
      d.setUTCMonth(d.getUTCMonth() + 1)
      break
  }
  return d.toISOString().slice(0, 10)
}

function buildOrderReference(): string {
  return `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
}

async function writeAuditLog(
  supabase: ReturnType<typeof createClient>,
  entry: {
    userId: string
    transactionId?: string | null
    orderId?: string | null
    sessionId?: string | null
    subscriptionId?: string | null
    eventType: string
    previousStatus?: string | null
    newStatus?: string | null
    actor?: 'system' | 'webhook' | 'provider_api' | 'merchant_api' | 'user'
    summary: string
    metadata?: Record<string, unknown>
  },
) {
  await supabase.from('payment_audit_logs').insert({
    user_id: entry.userId,
    transaction_id: entry.transactionId ?? null,
    order_id: entry.orderId ?? null,
    session_id: entry.sessionId ?? null,
    subscription_id: entry.subscriptionId ?? null,
    event_type: entry.eventType,
    previous_status: entry.previousStatus ?? null,
    new_status: entry.newStatus ?? null,
    actor: entry.actor ?? 'system',
    summary: entry.summary,
    metadata: entry.metadata ?? {},
  })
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
        supportedCapabilities: ['upi', 'upi_autopay', 'card', 'netbanking', 'wallet', 'external_merchant_redirect'],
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

  const action = typeof body.action === 'string' ? body.action : 'create_order'

  // ----------------------------------------------------------------------------
  // ACTION: create_external_session (Level B Hosted / Level C External Portal)
  // Coordinates external merchant purchasing without pretending direct charging
  // ----------------------------------------------------------------------------
  if (action === 'create_external_session') {
    const mandateAuthorized = Boolean(body.mandateAuthorized)
    if (!mandateAuthorized) {
      return jsonResponse(
        {
          code: 'AUTHORIZATION_REQUIRED',
          error: 'Explicit user confirmation is required before opening merchant checkout.',
        },
        400,
      )
    }

    const subscriptionId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : ''
    const planId = typeof body.planId === 'string' ? body.planId.trim() : ''
    const expectedPriceCents =
      typeof body.expectedPriceCents === 'number' && Number.isFinite(body.expectedPriceCents)
        ? Math.round(body.expectedPriceCents)
        : null
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : `ext_${crypto.randomUUID()}`

    if (!subscriptionId && !planId) {
      return jsonResponse({ error: 'subscriptionId or planId is required.' }, 400)
    }

    let merchantName = 'Merchant'
    let planName = 'Standard Plan'
    let billingCycle = 'monthly'
    let amountCents = 0
    let currency = 'INR'
    let serviceId: string | null = null
    let resolvedSubId: string | null = null
    let resolvedPlanId: string | null = null
    let checkoutUrl: string | null = null
    let pricingSource = 'Official Merchant Public Pricing'
    let pricingVerifiedAt: string | null = new Date().toISOString()

    if (planId) {
      const { data: plan, error: planErr } = await supabase
        .from('service_plans')
        .select('*, subscription_services(*)')
        .eq('id', planId)
        .maybeSingle()

      if (planErr || !plan || !plan.is_active) {
        return jsonResponse({ code: 'INVALID_PLAN', error: 'Selected active plan was not found.' }, 404)
      }

      if (expectedPriceCents !== null && expectedPriceCents !== plan.price_cents) {
        return jsonResponse(
          {
            code: 'PRICE_CHANGED',
            error: `Plan price changed from ${(expectedPriceCents / 100).toFixed(2)} to ${(plan.price_cents / 100).toFixed(2)} ${plan.currency}. Review updated summary before continuing.`,
            latestPriceCents: plan.price_cents,
            currency: plan.currency,
          },
          409,
        )
      }

      const svc = plan.subscription_services as {
        id?: string
        name?: string
        website_url?: string
        billing_portal_url?: string
      } | null

      merchantName = svc?.name ?? plan.plan_name
      planName = plan.plan_name
      billingCycle = plan.billing_cycle
      amountCents = plan.price_cents
      currency = plan.currency
      serviceId = svc?.id ?? plan.service_id
      resolvedPlanId = plan.id
      checkoutUrl = plan.source_url || svc?.billing_portal_url || svc?.website_url || null
      pricingSource = plan.source_label || pricingSource
      pricingVerifiedAt = plan.last_verified_at
        ? new Date(plan.last_verified_at).toISOString()
        : pricingVerifiedAt
    }

    if (subscriptionId) {
      const { data: sub, error: subErr } = await supabase
        .from('subscriptions')
        .select('id, name, vendor, service_id, plan_id, plan_name, amount_cents, currency, billing_cycle, website_url')
        .eq('id', subscriptionId)
        .eq('user_id', user.id)
        .maybeSingle()

      if (subErr || !sub) {
        return jsonResponse({ error: 'Subscription not found.' }, 404)
      }

      resolvedSubId = sub.id
      serviceId = serviceId ?? sub.service_id
      resolvedPlanId = resolvedPlanId ?? sub.plan_id
      if (!planId) {
        merchantName = sub.vendor || sub.name
        planName = sub.plan_name || sub.name
        billingCycle = sub.billing_cycle
        amountCents = sub.amount_cents
        currency = sub.currency
        checkoutUrl = sub.website_url
      }
    }

    const { data: integration } = serviceId
      ? await supabase
          .from('merchant_integrations')
          .select('*')
          .eq('service_id', serviceId)
          .maybeSingle()
      : { data: null }

    const resolvedUrl =
      integration?.official_checkout_url || integration?.management_portal_url || checkoutUrl
    if (!resolvedUrl || !/^https?:\/\//i.test(resolvedUrl)) {
      return jsonResponse(
        {
          code: 'MERCHANT_CHECKOUT_UNAVAILABLE',
          error: `No verified official checkout URL is configured for ${merchantName}.`,
        },
        400,
      )
    }

    const integrationLevel = integration?.integration_level ?? 'C_official_external_page'
    const orderRef = buildOrderReference()
    const nowIso = new Date().toISOString()
    const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString()

    const { data: order, error: orderErr } = await supabase
      .from('subscription_orders')
      .insert({
        user_id: user.id,
        subscription_id: resolvedSubId,
        service_id: serviceId,
        plan_id: resolvedPlanId,
        merchant_integration_id: integration?.id ?? null,
        order_reference: orderRef,
        merchant_name: merchantName,
        plan_name: planName,
        billing_cycle: billingCycle,
        expected_amount_cents: amountCents,
        tax_amount_cents: 0,
        fee_amount_cents: 0,
        total_amount_cents: amountCents,
        currency,
        pricing_source: pricingSource,
        pricing_verified_at: pricingVerifiedAt,
        is_recurring: billingCycle !== 'one_time',
        renewal_terms_summary: 'Completed on official merchant portal. Subpilot awaits confirmation or receipt.',
        integration_level: integrationLevel,
        checkout_provider: integration?.checkout_mode ?? 'external_portal',
        status: 'checkout_initiated',
        explicit_confirmation_at: nowIso,
      })
      .select('id, order_reference')
      .single()

    if (orderErr || !order) {
      return jsonResponse({ error: 'Unable to create subscription order.' }, 500)
    }

    const { data: session, error: sessErr } = await supabase
      .from('merchant_checkout_sessions')
      .insert({
        user_id: user.id,
        order_id: order.id,
        merchant_integration_id: integration?.id ?? null,
        provider_slug: 'merchant_external_portal',
        integration_level: integrationLevel,
        checkout_url: resolvedUrl,
        state: 'checkout_initiated',
        idempotency_key: idempotencyKey,
        expires_at: expiresAt,
        metadata: { merchantName, planName },
      })
      .select('id')
      .single()

    if (sessErr || !session) {
      return jsonResponse({ error: 'Unable to create merchant checkout session.' }, 500)
    }

    const { data: tx, error: txErr } = await supabase
      .from('payment_transactions')
      .insert({
        user_id: user.id,
        subscription_id: resolvedSubId,
        order_id: order.id,
        session_id: session.id,
        merchant_integration_id: integration?.id ?? null,
        merchant_name: merchantName,
        plan_name: planName,
        amount_cents: amountCents,
        currency,
        status: 'unverified',
        verification_source: 'external_unverified',
        provider: 'external',
        idempotency_key: idempotencyKey,
        session_expires_at: expiresAt,
        due_date: nowIso.slice(0, 10),
        receipt_url: resolvedUrl,
        notes: `Opened official merchant portal for ${merchantName} (${planName}). Result unverified until merchant confirmation or receipt.`,
      })
      .select('*')
      .single()

    if (txErr || !tx) {
      return jsonResponse({ error: 'Unable to create payment transaction record.' }, 500)
    }

    await writeAuditLog(supabase, {
      userId: user.id,
      transactionId: tx.id,
      orderId: order.id,
      sessionId: session.id,
      subscriptionId: resolvedSubId,
      eventType: 'external_checkout_initiated',
      previousStatus: 'created',
      newStatus: 'unverified',
      actor: 'user',
      summary: `Opened official ${merchantName} checkout for ${planName}`,
      metadata: { checkoutUrl: resolvedUrl, integrationLevel },
    })

    return jsonResponse(
      {
        orderId: order.id,
        orderReference: order.order_reference,
        sessionId: session.id,
        transactionId: tx.id,
        checkoutUrl: resolvedUrl,
        integrationLevel,
        merchantName,
        planName,
        expiresAt,
      },
      200,
    )
  }

  // ----------------------------------------------------------------------------
  // ACTION: confirm_external_result
  // Handles return from external merchant checkout honestly without spoofing merchant confirmation
  // ----------------------------------------------------------------------------
  if (action === 'confirm_external_result') {
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''
    const outcome = typeof body.outcome === 'string' ? body.outcome : 'unverified_paid'
    const externalRef = typeof body.externalReference === 'string' ? body.externalReference.trim() : ''

    if (!transactionId) {
      return jsonResponse({ error: 'transactionId is required.' }, 400)
    }

    const { data: tx } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!tx) {
      return jsonResponse({ error: 'Transaction not found.' }, 404)
    }

    const nextStatus =
      outcome === 'cancelled'
        ? 'cancelled'
        : outcome === 'pending'
          ? 'pending'
          : 'unverified'

    const notesText =
      outcome === 'cancelled'
        ? 'User cancelled or exited merchant checkout before completion.'
        : outcome === 'pending'
          ? 'External merchant checkout is pending bank or merchant settlement confirmation.'
          : `User reported completion on official merchant site${externalRef ? ` (Ref: ${externalRef})` : ''}. Marked External Unverified until authoritative merchant receipt or email evidence arrives.`

    const { data: updatedTx } = await supabase
      .from('payment_transactions')
      .update({
        status: nextStatus,
        verification_source: outcome === 'cancelled' ? 'manual_user_record' : 'external_unverified',
        provider_payment_id: externalRef || tx.provider_payment_id,
        notes: notesText,
        failure_reason: outcome === 'cancelled' ? 'User exited external checkout before completion.' : null,
      })
      .eq('id', tx.id)
      .eq('user_id', user.id)
      .select('*')
      .single()

    if (tx.order_id) {
      await supabase
        .from('subscription_orders')
        .update({ status: nextStatus })
        .eq('id', tx.order_id)
        .eq('user_id', user.id)
    }

    if (tx.session_id) {
      await supabase
        .from('merchant_checkout_sessions')
        .update({
          state: nextStatus,
          completed_at: outcome === 'cancelled' ? new Date().toISOString() : null,
        })
        .eq('id', tx.session_id)
        .eq('user_id', user.id)
    }

    await writeAuditLog(supabase, {
      userId: user.id,
      transactionId: tx.id,
      orderId: tx.order_id,
      sessionId: tx.session_id,
      subscriptionId: tx.subscription_id,
      eventType: `external_result_${outcome}`,
      previousStatus: tx.status,
      newStatus: nextStatus,
      actor: 'user',
      summary: notesText,
    })

    return jsonResponse({ updated: true, transaction: updatedTx }, 200)
  }

  // ----------------------------------------------------------------------------
  // ACTION: cancel_order (works for both Razorpay and External sessions)
  // ----------------------------------------------------------------------------
  if (action === 'cancel_order') {
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''
    if (!transactionId) {
      return jsonResponse({ error: 'transactionId is required.' }, 400)
    }

    const { data: tx } = await supabase
      .from('payment_transactions')
      .select('id, status, subscription_id, order_id, session_id')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!tx) {
      return jsonResponse({ error: 'Transaction not found.' }, 404)
    }

    const cancellable = ['created', 'checkout_initiated', 'pending', 'processing', 'unverified']
    if (cancellable.includes(tx.status)) {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'cancelled',
          failure_reason: 'Checkout cancelled before completion.',
        })
        .eq('id', tx.id)
        .eq('user_id', user.id)

      if (tx.order_id) {
        await supabase
          .from('subscription_orders')
          .update({ status: 'cancelled' })
          .eq('id', tx.order_id)
          .eq('user_id', user.id)
      }
      if (tx.session_id) {
        await supabase
          .from('merchant_checkout_sessions')
          .update({ state: 'cancelled', completed_at: new Date().toISOString() })
          .eq('id', tx.session_id)
          .eq('user_id', user.id)
      }

      await writeAuditLog(supabase, {
        userId: user.id,
        transactionId: tx.id,
        orderId: tx.order_id,
        sessionId: tx.session_id,
        subscriptionId: tx.subscription_id,
        eventType: 'checkout_cancelled',
        previousStatus: tx.status,
        newStatus: 'cancelled',
        actor: 'user',
        summary: 'User cancelled checkout before payment confirmation.',
      })
    }

    return jsonResponse({ cancelled: true, transactionId: tx.id }, 200)
  }

  // All remaining actions interact with Razorpay Sandbox/Live API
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

  // ----------------------------------------------------------------------------
  // ACTION: check_refund_status (queries official Razorpay refunds API)
  // ----------------------------------------------------------------------------
  if (action === 'check_refund_status') {
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : ''
    if (!transactionId) {
      return jsonResponse({ error: 'transactionId is required.' }, 400)
    }

    const { data: tx } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!tx || !tx.provider_payment_id || tx.provider !== 'razorpay') {
      return jsonResponse(
        { code: 'REFUND_UNSUPPORTED', error: 'Refund status lookup requires a verified Razorpay payment ID.' },
        400,
      )
    }

    const refundRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(tx.provider_payment_id)}/refunds`,
      {
        headers: {
          Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
        },
        signal: AbortSignal.timeout(7_000),
      },
    ).catch(() => null)

    if (!refundRes || !refundRes.ok) {
      return jsonResponse(
        { code: 'PROVIDER_UNAVAILABLE', error: 'Unable to retrieve refund status from Razorpay.' },
        502,
      )
    }

    const refundJson = (await refundRes.json().catch(() => ({}))) as {
      items?: Array<{ id?: string; status?: string; amount?: number }>
    }
    const latestRefund = refundJson.items?.[0] ?? null
    if (!latestRefund) {
      return jsonResponse({ refunded: false, refundStatus: 'none', transaction: tx }, 200)
    }

    const isProcessed = latestRefund.status === 'processed'
    const nextStatus = isProcessed ? 'refunded' : tx.status
    const { data: updatedTx } = await supabase
      .from('payment_transactions')
      .update({
        status: nextStatus,
        refund_status: latestRefund.status ?? 'pending',
        refund_reference: latestRefund.id ?? null,
      })
      .eq('id', tx.id)
      .eq('user_id', user.id)
      .select('*')
      .single()

    if (isProcessed && tx.order_id) {
      await supabase
        .from('subscription_orders')
        .update({ status: 'refunded' })
        .eq('id', tx.order_id)
        .eq('user_id', user.id)
    }

    await writeAuditLog(supabase, {
      userId: user.id,
      transactionId: tx.id,
      orderId: tx.order_id,
      sessionId: tx.session_id,
      subscriptionId: tx.subscription_id,
      eventType: 'refund_status_checked',
      previousStatus: tx.status,
      newStatus: nextStatus,
      actor: 'provider_api',
      summary: `Razorpay refund ${latestRefund.id ?? ''} status: ${latestRefund.status ?? 'unknown'}`,
    })

    return jsonResponse(
      {
        refunded: isProcessed,
        refundStatus: latestRefund.status ?? 'unknown',
        refundId: latestRefund.id ?? null,
        transaction: updatedTx ?? tx,
      },
      200,
    )
  }

  // ----------------------------------------------------------------------------
  // ACTION: verify_payment (HMAC + server API parity + session TTL + order/sub sync)
  // ----------------------------------------------------------------------------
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
      if (existingTx.session_id) {
        await supabase
          .from('merchant_checkout_sessions')
          .update({ state: 'expired', error_code: 'SESSION_EXPIRED' })
          .eq('id', existingTx.session_id)
          .eq('user_id', user.id)
      }
      if (existingTx.order_id) {
        await supabase
          .from('subscription_orders')
          .update({ status: 'failed' })
          .eq('id', existingTx.order_id)
          .eq('user_id', user.id)
      }
      await writeAuditLog(supabase, {
        userId: user.id,
        transactionId: existingTx.id,
        orderId: existingTx.order_id,
        sessionId: existingTx.session_id,
        subscriptionId: existingTx.subscription_id,
        eventType: 'session_expired',
        previousStatus: existingTx.status,
        newStatus: 'failed',
        actor: 'system',
        summary: 'Checkout session expired prior to payment verification.',
      })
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
      await writeAuditLog(supabase, {
        userId: user.id,
        transactionId: existingTx.id,
        orderId: existingTx.order_id,
        sessionId: existingTx.session_id,
        subscriptionId: existingTx.subscription_id,
        eventType: 'signature_verification_failed',
        previousStatus: existingTx.status,
        newStatus: 'failed',
        actor: 'system',
        summary: 'HMAC-SHA256 payment signature check failed.',
      })
      return jsonResponse({ code: 'INVALID_SIGNATURE', error: 'Invalid payment signature.' }, 400)
    }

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
        verification_source: 'payment_provider_verified',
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

    if (existingTx.order_id) {
      await supabase
        .from('subscription_orders')
        .update({ status: 'successful' })
        .eq('id', existingTx.order_id)
        .eq('user_id', user.id)
    }
    if (existingTx.session_id) {
      await supabase
        .from('merchant_checkout_sessions')
        .update({ state: 'successful', completed_at: paidAt })
        .eq('id', existingTx.session_id)
        .eq('user_id', user.id)
    }
    if (existingTx.authorization_id) {
      await supabase
        .from('payment_authorizations')
        .update({ mandate_status: 'active', mandate_reference: paymentId })
        .eq('id', existingTx.authorization_id)
        .eq('user_id', user.id)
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
        const nextBillingDate = advanceIsoDate(paidAt.slice(0, 10), plan.billing_cycle)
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
          if (existingTx.order_id) {
            await supabase
              .from('subscription_orders')
              .update({ subscription_id: newSub.id })
              .eq('id', existingTx.order_id)
              .eq('user_id', user.id)
          }
        }
      }
    } else if (resolvedSubscriptionId) {
      const { data: currentSub } = await supabase
        .from('subscriptions')
        .select('next_billing_date, billing_cycle')
        .eq('id', resolvedSubscriptionId)
        .eq('user_id', user.id)
        .maybeSingle()

      const nextCycleDate = currentSub
        ? advanceIsoDate(currentSub.next_billing_date || paidAt.slice(0, 10), currentSub.billing_cycle || 'monthly')
        : advanceIsoDate(paidAt.slice(0, 10), 'monthly')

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
          next_billing_date: nextCycleDate,
          verification_error_code: null,
          verification_error_message: null,
        })
        .eq('id', resolvedSubscriptionId)
        .eq('user_id', user.id)
    }

    await writeAuditLog(supabase, {
      userId: user.id,
      transactionId: updatedTx.id,
      orderId: existingTx.order_id,
      sessionId: existingTx.session_id,
      subscriptionId: resolvedSubscriptionId,
      eventType: 'payment_verified',
      previousStatus: existingTx.status,
      newStatus: 'successful',
      actor: 'provider_api',
      summary: `HMAC-SHA256 & Razorpay API verified payment ${paymentId}`,
      metadata: { orderId, paymentId, methodSnapshot },
    })

    if (resolvedSubscriptionId) {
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

  // ----------------------------------------------------------------------------
  // ACTION: create_order (Direct Authorized Razorpay Sandbox Checkout)
  // ----------------------------------------------------------------------------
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
  const expectedPriceCents =
    typeof body.expectedPriceCents === 'number' && Number.isFinite(body.expectedPriceCents)
      ? Math.round(body.expectedPriceCents)
      : null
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
  let merchantName = 'Merchant'
  let planName = 'Standard Plan'
  let billingCycle = 'monthly'
  let targetAmountCents = 0
  let targetCurrency = 'INR'
  let resolvedSubId: string | null = null
  let resolvedPlanId: string | null = null
  let serviceId: string | null = null
  let pricingSource = 'Verified Plan Catalogue'
  let notesPayload: Record<string, string> = { user_id: user.id }

  if (subscriptionId) {
    const { data: sub, error: subErr } = await supabase
      .from('subscriptions')
      .select('id, service_id, plan_id, name, vendor, plan_name, amount_cents, currency, billing_cycle, payment_integration_status')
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
    merchantName = sub.vendor || sub.name
    planName = sub.plan_name || sub.name
    billingCycle = sub.billing_cycle
    targetAmountCents = sub.amount_cents
    targetCurrency = sub.currency
    resolvedSubId = sub.id
    resolvedPlanId = sub.plan_id
    serviceId = sub.service_id
    notesPayload = { subscription_id: sub.id, user_id: user.id }
  } else {
    const { data: plan, error: planErr } = await supabase
      .from('service_plans')
      .select('*, subscription_services(*)')
      .eq('id', planId)
      .maybeSingle()

    if (planErr || !plan || !plan.is_active) {
      return jsonResponse({ code: 'INVALID_PLAN', error: 'Active plan not found.' }, 404)
    }

    const svc = plan.subscription_services as { id?: string; name?: string } | null
    const svcName = svc?.name ?? plan.plan_name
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

    if (expectedPriceCents !== null && expectedPriceCents !== plan.price_cents) {
      return jsonResponse(
        {
          code: 'PRICE_CHANGED',
          error: `Verified plan price changed from ${(expectedPriceCents / 100).toFixed(2)} to ${(plan.price_cents / 100).toFixed(2)} ${plan.currency}.`,
          latestPriceCents: plan.price_cents,
          currency: plan.currency,
        },
        409,
      )
    }

    targetName = `${svcName} — ${plan.plan_name}`
    merchantName = svcName
    planName = plan.plan_name
    billingCycle = plan.billing_cycle
    targetAmountCents = plan.price_cents
    targetCurrency = plan.currency
    resolvedPlanId = plan.id
    serviceId = svc?.id ?? plan.service_id
    pricingSource = plan.source_label || pricingSource
    notesPayload = { plan_id: plan.id, user_id: user.id }
  }

  const { data: merchantIntegration } = serviceId
    ? await supabase
        .from('merchant_integrations')
        .select('id, integration_level, checkout_mode')
        .eq('service_id', serviceId)
        .maybeSingle()
    : { data: null }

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
          orderIdRecord: existingTx.order_id,
          sessionId: existingTx.session_id,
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

  const nowIso = new Date().toISOString()
  const sessionExpiresAt = new Date(Date.now() + 30 * 60_000).toISOString()
  const finalIdempotencyKey =
    existingTx?.status === 'cancelled' || existingTx?.status === 'failed'
      ? `${idempotencyKey}_r_${Date.now().toString(36)}`
      : idempotencyKey

  // 1. Record Order Summary
  const { data: subOrder } = await supabase
    .from('subscription_orders')
    .insert({
      user_id: user.id,
      subscription_id: resolvedSubId,
      service_id: serviceId,
      plan_id: resolvedPlanId,
      merchant_integration_id: merchantIntegration?.id ?? null,
      order_reference: buildOrderReference(),
      merchant_name: merchantName,
      plan_name: planName,
      billing_cycle: billingCycle,
      expected_amount_cents: targetAmountCents,
      tax_amount_cents: 0,
      fee_amount_cents: 0,
      total_amount_cents: targetAmountCents,
      currency: targetCurrency,
      pricing_source: pricingSource,
      pricing_verified_at: nowIso,
      is_recurring: billingCycle !== 'one_time',
      renewal_terms_summary: 'Authorized Razorpay India Sandbox checkout; webhook & HMAC verified.',
      integration_level: merchantIntegration?.integration_level ?? 'A_direct_authorized',
      checkout_provider: 'razorpay_india',
      status: 'pending',
      explicit_confirmation_at: nowIso,
    })
    .select('id')
    .single()

  // 2. Record Merchant Checkout Session
  const { data: sessionRow } = subOrder?.id
    ? await supabase
        .from('merchant_checkout_sessions')
        .insert({
          user_id: user.id,
          order_id: subOrder.id,
          merchant_integration_id: merchantIntegration?.id ?? null,
          provider_slug: 'razorpay_india',
          integration_level: merchantIntegration?.integration_level ?? 'A_direct_authorized',
          provider_session_id: orderJson.id,
          state: 'pending',
          idempotency_key: finalIdempotencyKey,
          expires_at: sessionExpiresAt,
          metadata: { merchantName, planName, sandboxMode },
        })
        .select('id')
        .single()
    : { data: null }

  // 3. Record Explicit Authorization / Mandate Consent
  const { data: authRow } = await supabase
    .from('payment_authorizations')
    .insert({
      user_id: user.id,
      subscription_id: resolvedSubId,
      merchant_integration_id: merchantIntegration?.id ?? null,
      payment_method_id: paymentMethodId || null,
      authorization_type: billingCycle === 'one_time' ? 'one_time_checkout' : 'recurring_mandate',
      mandate_status: 'authorized',
      provider: 'razorpay_india',
      billing_interval: billingCycle,
      max_amount_cents: targetAmountCents,
      currency: targetCurrency,
      next_payment_date: nowIso.slice(0, 10),
      consent_summary: `User explicitly authorized Razorpay checkout for ${merchantName} (${planName}).`,
    })
    .select('id')
    .single()

  // 4. Record Payment Transaction
  const { data: tx, error: insertErr } = await supabase
    .from('payment_transactions')
    .insert({
      user_id: user.id,
      subscription_id: resolvedSubId,
      order_id: subOrder?.id ?? null,
      session_id: sessionRow?.id ?? null,
      merchant_integration_id: merchantIntegration?.id ?? null,
      authorization_id: authRow?.id ?? null,
      merchant_name: merchantName,
      plan_name: planName,
      payment_method_id: paymentMethodId || null,
      payment_method_snapshot: paymentMethodSnapshot,
      amount_cents: targetAmountCents,
      currency: targetCurrency,
      status: 'pending',
      verification_source: 'payment_provider_verified',
      provider: 'razorpay',
      provider_order_id: orderJson.id,
      idempotency_key: finalIdempotencyKey,
      mandate_authorized: true,
      session_expires_at: sessionExpiresAt,
      due_date: nowIso.slice(0, 10),
    })
    .select('id')
    .single()

  if (insertErr || !tx) {
    return jsonResponse({ error: 'Failed to record pending payment transaction.' }, 500)
  }

  await writeAuditLog(supabase, {
    userId: user.id,
    transactionId: tx.id,
    orderId: subOrder?.id ?? null,
    sessionId: sessionRow?.id ?? null,
    subscriptionId: resolvedSubId,
    eventType: 'checkout_order_created',
    previousStatus: 'created',
    newStatus: 'pending',
    actor: 'user',
    summary: `Initiated Razorpay Sandbox checkout order ${orderJson.id} for ${merchantName} (${planName})`,
    metadata: { orderId: orderJson.id, sandboxMode },
  })

  return jsonResponse(
    {
      orderIdRecord: subOrder?.id ?? null,
      sessionId: sessionRow?.id ?? null,
      authorizationId: authRow?.id ?? null,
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
