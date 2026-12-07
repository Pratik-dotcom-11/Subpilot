// Supabase Edge Function: service-discovery
// Checks a user's selected services against:
//   1. Cached `detected_subscriptions` from read-only Gmail sync
//   2. Live targeted Gmail API searches (when Gmail is connected & requested)
//   3. Modular provider integration adapters (authorized sandbox vs merchant_partnership_required)
// Records verifiable provenance in `public.subscription_evidence` and updates `subscriptions`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { parseSubscriptionEmail } from './parser.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function decryptToken(ciphertext: string, ivStr: string, secretSeed: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secretSeed))
  const key = await crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['decrypt'])
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64Url(ivStr) },
    key,
    fromBase64Url(ciphertext),
  )
  return new TextDecoder().decode(plainBuf)
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const encryptionSeed =
    Deno.env.get('OAUTH_TOKEN_ENCRYPTION_KEY')?.trim() || serviceRoleKey || ''

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Authorization header is required.' }, 401)
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser()

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized request.' }, 401)
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }

  const serviceIds = Array.isArray(body.serviceIds)
    ? body.serviceIds.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 20)
    : []
  const singleServiceId = typeof body.serviceId === 'string' ? body.serviceId.trim() : ''
  const selectedPlanId = typeof body.planId === 'string' ? body.planId.trim() : ''
  const action = typeof body.action === 'string' ? body.action.trim() : 'check_evidence'
  const subscriptionId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : ''
  const runLiveGmailSearch = Boolean(body.runLiveGmailSearch)

  const targetQueryIds = singleServiceId && serviceIds.length === 0 ? [singleServiceId] : serviceIds

  const adminClient = createClient(supabaseUrl, serviceRoleKey)

  const [servicesRes, subsRes, detectionsRes, gmailAcctRes, txRes] = await Promise.all([
    targetQueryIds.length > 0
      ? userClient.from('subscription_services').select('*').in('id', targetQueryIds)
      : userClient.from('subscription_services').select('*'),
    userClient
      .from('subscriptions')
      .select('id, name, vendor, service_id, plan_id, plan_name, status, status_source, amount_cents, currency, billing_cycle, next_billing_date, archived_at')
      .eq('user_id', user.id),
    userClient
      .from('detected_subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    adminClient
      .from('connected_email_accounts')
      .select('id, email, status, token_expires_at')
      .eq('user_id', user.id)
      .eq('provider', 'gmail')
      .eq('status', 'connected')
      .maybeSingle(),
    userClient
      .from('payment_transactions')
      .select('id, subscription_id, status, verification_source, provider_payment_id, paid_at')
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .eq('verification_source', 'razorpay_verified'),
  ])

  const services = servicesRes.data ?? []
  const userSubs = subsRes.data ?? []
  const cachedDetections = detectionsRes.data ?? []
  const verifiedPayments = txRes.data ?? []

  // Optional live targeted Gmail token if Gmail connected & live scan requested
  let liveAccessToken: string | null = null
  if (runLiveGmailSearch && gmailAcctRes.data?.id) {
    const expiresMs = gmailAcctRes.data.token_expires_at
      ? new Date(gmailAcctRes.data.token_expires_at).getTime()
      : 0
    if (expiresMs === 0 || expiresMs > Date.now() + 60_000) {
      const { data: secretRow } = await adminClient
        .schema('private')
        .from('connected_email_secrets')
        .select('access_token_ciphertext, iv')
        .eq('account_id', gmailAcctRes.data.id)
        .maybeSingle()
      if (secretRow) {
        liveAccessToken = await decryptToken(
          secretRow.access_token_ciphertext,
          secretRow.iv,
          encryptionSeed,
        ).catch(() => null)
      }
    }
  }

  const targetServices =
    subscriptionId && serviceIds.length === 0
      ? (() => {
          const targetSub = userSubs.find((s) => s.id === subscriptionId)
          if (!targetSub) return []
          const match = services.find(
            (svc) =>
              svc.id === targetSub.service_id ||
              normalizeKey(svc.name) === normalizeKey(targetSub.name),
          )
          return match ? [match] : []
        })()
      : services

  const results: Array<{
    serviceId: string
    serviceName: string
    evidenceStatus: 'gmail_verified' | 'provider_api_verified' | 'external_unverified'
    detectedStatus: string
    statusSource: 'provider_verified' | 'gmail_evidence' | 'user_confirmed'
    confidence: 'high' | 'medium' | 'low'
    providerIntegrationState: 'authorized_sandbox' | 'merchant_partnership_required'
    purchaseAvailability: 'direct_sandbox' | 'external_only' | 'unavailable'
    summary: string
    matchedEmailSubject: string | null
    matchedSender: string | null
    matchedMessageId: string | null
    duplicate: {
      id: string
      name: string
      status: string
      amountCents: number
      currency: string
      billingCycle: string
      archivedAt: string | null
    } | null
  }> = []

  const nowIso = new Date().toISOString()

  for (const svc of targetServices) {
    const matchingSub =
      (subscriptionId ? userSubs.find((s) => s.id === subscriptionId) : undefined) ??
      userSubs.find(
        (s) =>
          !s.archived_at &&
          (s.service_id === svc.id || normalizeKey(s.name) === normalizeKey(svc.name)),
      ) ??
      userSubs.find(
        (s) => s.service_id === svc.id || normalizeKey(s.name) === normalizeKey(svc.name),
      )

    const verifiedSandboxTx =
      svc.payment_integration_status === 'direct_razorpay' && matchingSub
        ? verifiedPayments.find((t) => t.subscription_id === matchingSub.id)
        : undefined

    let evidenceStatus: 'gmail_verified' | 'provider_api_verified' | 'external_unverified' =
      'external_unverified'
    let detectedStatus = 'unknown'
    let statusSource: 'provider_verified' | 'gmail_evidence' | 'user_confirmed' = 'user_confirmed'
    let confidence: 'high' | 'medium' | 'low' = 'low'
    let summary =
      svc.payment_integration_status === 'direct_razorpay'
        ? 'Supports authorized Razorpay Sandbox checkout; no completed checkout recorded yet.'
        : `No Gmail billing evidence matched for ${svc.name}. Direct merchant API requires an official ${svc.name} partnership — importing tracks your subscription without accessing your merchant account.`
    let matchedSubject: string | null = null
    let matchedSender: string | null = null
    let matchedMessageId: string | null = null

    if (verifiedSandboxTx) {
      evidenceStatus = 'provider_api_verified'
      detectedStatus = 'active'
      statusSource = 'provider_verified'
      confidence = 'high'
      summary = `Verified via Subpilot authorized Razorpay Sandbox checkout (${verifiedSandboxTx.provider_payment_id ?? 'verified'}).`
    } else {
      const svcKey = normalizeKey(svc.name)
      const domainRoot = (svc.logo_domain || '').toLowerCase()
      let emailMatch = cachedDetections.find((d) => {
        const detKey = normalizeKey(d.service_name)
        return (
          detKey === svcKey ||
          detKey.includes(svcKey) ||
          svcKey.includes(detKey) ||
          (domainRoot && d.sender_email.toLowerCase().includes(domainRoot))
        )
      })

      // Run targeted Gmail API search if connected and no cached detection was found
      if (!emailMatch && liveAccessToken && gmailAcctRes.data?.id) {
        const query = `("${svc.name.replace(/"/g, '')}" OR from:${domainRoot}) (subscription OR receipt OR invoice OR renewal OR trial OR billing OR "payment failed")`
        const searchUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({
          q: query,
          maxResults: '5',
        }).toString()}`
        const searchRes = await fetch(searchUrl, {
          headers: { Authorization: `Bearer ${liveAccessToken}` },
          signal: AbortSignal.timeout(8_000),
        }).catch(() => null)

        if (searchRes?.ok) {
          const searchJson = (await searchRes.json().catch(() => ({}))) as {
            messages?: Array<{ id: string; threadId?: string }>
          }
          const firstMsgId = searchJson.messages?.[0]?.id
          if (firstMsgId) {
            const msgRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(firstMsgId)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
              {
                headers: { Authorization: `Bearer ${liveAccessToken}` },
                signal: AbortSignal.timeout(8_000),
              },
            ).catch(() => null)

            if (msgRes?.ok) {
              const msgJson = (await msgRes.json().catch(() => ({}))) as {
                id?: string
                threadId?: string
                snippet?: string
                internalDate?: string
                payload?: { headers?: Array<{ name?: string; value?: string }> }
              }
              const headers = msgJson.payload?.headers ?? []
              const fromHeader = headers.find((h) => h.name?.toLowerCase() === 'from')?.value ?? ''
              const subjectHeader = headers.find((h) => h.name?.toLowerCase() === 'subject')?.value ?? ''
              const parsed = parseSubscriptionEmail({
                senderEmail: fromHeader,
                subject: subjectHeader,
                snippet: msgJson.snippet ?? '',
                internalDateMs: msgJson.internalDate
                  ? Number.parseInt(msgJson.internalDate, 10)
                  : undefined,
              })
              if (parsed) {
                const { data: insertedDet } = await adminClient
                  .from('detected_subscriptions')
                  .upsert(
                    {
                      user_id: user.id,
                      account_id: gmailAcctRes.data.id,
                      source_message_id: firstMsgId,
                      source_thread_id: msgJson.threadId ?? null,
                      sender_email: fromHeader.slice(0, 180) || 'unknown',
                      subject: subjectHeader.slice(0, 240) || '(No subject)',
                      service_name: svc.name,
                      logo_url: svc.logo_domain
                        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(svc.logo_domain)}&sz=64`
                        : null,
                      plan_name: parsed.planName,
                      amount_cents: parsed.amountCents,
                      currency: parsed.currency,
                      billing_cycle: parsed.billingCycle,
                      next_billing_date: parsed.nextBillingDate,
                      last_payment_date: parsed.lastPaymentDate,
                      detected_status: parsed.detectedStatus,
                      payment_method: parsed.paymentMethod,
                      category: svc.category,
                      email_category: parsed.emailCategory,
                      confidence: parsed.confidence,
                      confidence_score: parsed.confidenceScore,
                      evidence_date: parsed.evidenceDate,
                      detection_category_status: parsed.detectionCategoryStatus,
                      raw_excerpt: parsed.rawExcerpt,
                    },
                    { onConflict: 'user_id,source_message_id' },
                  )
                  .select('*')
                  .maybeSingle()

                if (insertedDet) {
                  emailMatch = insertedDet
                }
              }
            }
          }
        }
      }

      if (emailMatch) {
        evidenceStatus = 'gmail_verified'
        detectedStatus =
          emailMatch.detection_category_status === 'cancelled'
            ? 'canceled'
            : emailMatch.detection_category_status === 'possibly_expired' &&
                emailMatch.detected_status !== 'payment_failed'
              ? 'expired'
              : emailMatch.detected_status
        statusSource = 'gmail_evidence'
        confidence = (emailMatch.confidence as 'high' | 'medium' | 'low') ?? 'medium'
        matchedSubject = emailMatch.subject
        matchedSender = emailMatch.sender_email
        matchedMessageId = emailMatch.source_message_id
        summary = `Matched Gmail ${emailMatch.email_category.replace(/_/g, ' ')}: "${emailMatch.subject}" (${emailMatch.confidence} confidence).`
      }
    }

    await userClient.from('subscription_evidence').insert({
      user_id: user.id,
      subscription_id: matchingSub?.id ?? null,
      service_id: svc.id,
      source_type:
        evidenceStatus === 'provider_api_verified'
          ? 'checkout_verified'
          : evidenceStatus === 'gmail_verified'
            ? 'gmail_email'
            : 'provider_api',
      detected_status: detectedStatus === 'unknown' ? 'unverified' : detectedStatus,
      confidence,
      evidence_summary: summary,
      message_id: matchedMessageId,
      sender_email: matchedSender,
      subject: matchedSubject,
      observed_at: nowIso,
      metadata: {
        providerIntegrationStatus: svc.payment_integration_status,
        gmailConnected: Boolean(gmailAcctRes.data),
      },
    })

    if (matchingSub && action === 'check_evidence') {
      await userClient
        .from('subscriptions')
        .update({
          evidence_status: evidenceStatus,
          last_evidence_checked_at: nowIso,
          ...(matchingSub.service_id ? {} : { service_id: svc.id }),
        })
        .eq('id', matchingSub.id)
        .eq('user_id', user.id)
    }

    const providerIntegrationState =
      svc.payment_integration_status === 'direct_razorpay'
        ? 'authorized_sandbox'
        : 'merchant_partnership_required'
    const purchaseAvailability =
      svc.purchase_availability === 'direct_sandbox' || svc.purchase_availability === 'unavailable'
        ? svc.purchase_availability
        : svc.payment_integration_status === 'direct_razorpay'
          ? 'direct_sandbox'
          : 'external_only'

    results.push({
      serviceId: svc.id,
      serviceName: svc.name,
      evidenceStatus,
      detectedStatus,
      statusSource,
      confidence,
      providerIntegrationState,
      purchaseAvailability,
      summary,
      matchedEmailSubject: matchedSubject,
      matchedSender,
      matchedMessageId,
      duplicate: matchingSub
        ? {
            id: matchingSub.id,
            name: matchingSub.name,
            status: matchingSub.status,
            amountCents: matchingSub.amount_cents,
            currency: matchingSub.currency,
            billingCycle: matchingSub.billing_cycle,
            archivedAt: matchingSub.archived_at ?? null,
          }
        : null,
    })
  }

  let importRequest: Record<string, unknown> | null = null
  if (action === 'create_import_request' && results.length > 0) {
    const primary = results[0]!
    const { data: reqRow } = await userClient
      .from('subscription_import_requests')
      .insert({
        user_id: user.id,
        service_id: primary.serviceId,
        service_name: primary.serviceName,
        selected_plan_id: selectedPlanId || null,
        request_status: 'awaiting_confirmation',
        detected_status: primary.detectedStatus,
        status_source: primary.statusSource,
        provider_integration_state: primary.providerIntegrationState,
        purchase_availability: primary.purchaseAvailability,
        duplicate_subscription_id: primary.duplicate?.id ?? null,
        gmail_message_id: primary.matchedMessageId,
        evidence_summary: primary.summary,
      })
      .select('*')
      .single()

    importRequest = (reqRow as Record<string, unknown> | null) ?? null
  }

  return jsonResponse(
    {
      checkedAt: nowIso,
      gmailConnected: Boolean(gmailAcctRes.data),
      results,
      importRequest,
    },
    200,
  )
})
