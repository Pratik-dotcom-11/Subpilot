// Supabase Edge Function: intelligence-sync
// Automated & on-demand Subscription Intelligence Engine synchronization:
//   - Modular provider integration resolution (direct_provider_available, gmail_discovery_available, manual_tracking_only)
//   - Unified status priority: authoritative provider > payment history > Gmail evidence > user confirmed > manual
//   - Incremental rate-limited Gmail checking (never scans full inbox repeatedly)
//   - Graceful error classification (expired token, revoked permission, missing info, outdated info, conflicting status)
//   - Persists verification metadata, next_verification_at, sync jobs, and activity audit logs

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { parseSubscriptionEmail } from './parser.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

type ProviderIntegrationState =
  | 'direct_provider_available'
  | 'gmail_discovery_available'
  | 'manual_tracking_only'

type VerificationErrorCode =
  | 'EXPIRED_TOKEN'
  | 'REVOKED_PERMISSION'
  | 'PROVIDER_UNAVAILABLE'
  | 'INVALID_RESPONSE'
  | 'MISSING_SUBSCRIPTION_INFO'
  | 'OUTDATED_INFORMATION'
  | 'CONFLICTING_STATUS'

interface StatusSignal {
  source: 'provider_api' | 'payment_history' | 'gmail_evidence' | 'user_confirmed' | 'manually_entered'
  status: string
  observedAt: string
  evidenceRef: string | null
  confidence: 'high' | 'medium' | 'low'
  confidenceScore: number
  summary: string
}

const SOURCE_PRIORITY: Record<StatusSignal['source'], number> = {
  provider_api: 4,
  payment_history: 3,
  gmail_evidence: 2,
  user_confirmed: 1,
  manually_entered: 0,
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

function mapSourceToStatusSource(source: StatusSignal['source']) {
  if (source === 'provider_api' || source === 'payment_history') return 'provider_verified'
  if (source === 'gmail_evidence') return 'gmail_evidence'
  if (source === 'user_confirmed') return 'user_confirmed'
  return 'manually_entered'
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

  const targetSubscriptionId =
    typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : ''
  const forceSync = Boolean(body.force) || Boolean(targetSubscriptionId)
  const triggerType =
    body.triggerType === 'scheduled' || body.triggerType === 'webhook'
      ? body.triggerType
      : 'manual'

  const adminClient = createClient(supabaseUrl, serviceRoleKey)
  const now = new Date()
  const nowIso = now.toISOString()

  // Enforce fair per-user rate limit on full-workspace manual syncs (max once per 5 minutes unless forced for single subscription)
  if (!targetSubscriptionId) {
    const { data: recentJob } = await adminClient
      .from('subscription_sync_jobs')
      .select('id, started_at')
      .eq('user_id', user.id)
      .in('status', ['completed', 'partial', 'running'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (recentJob?.started_at && !forceSync) {
      const elapsedMs = now.getTime() - new Date(recentJob.started_at).getTime()
      if (elapsedMs < 5 * 60_000) {
        const nextAllowedIso = new Date(new Date(recentJob.started_at).getTime() + 5 * 60_000).toISOString()
        await adminClient.from('subscription_sync_jobs').insert({
          user_id: user.id,
          trigger_type: triggerType,
          status: 'rate_limited',
          rate_limited_until: nextAllowedIso,
          error_summary: 'Sync cooldown active (max 1 workspace intelligence run per 5 minutes).',
          completed_at: nowIso,
        })
        return jsonResponse(
          {
            code: 'RATE_LIMITED',
            rateLimitedUntil: nextAllowedIso,
            error: 'Intelligence sync recently completed. Please wait a few minutes before syncing all services again.',
          },
          429,
        )
      }
    }
  }

  const { data: jobRow } = await adminClient
    .from('subscription_sync_jobs')
    .insert({
      user_id: user.id,
      trigger_type: triggerType,
      status: 'running',
      started_at: nowIso,
    })
    .select('id')
    .single()

  const [subsRes, servicesRes, detectionsRes, gmailAcctRes, txRes] = await Promise.all([
    userClient
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .is('archived_at', null)
      .order('next_billing_date', { ascending: true }),
    userClient.from('subscription_services').select('*'),
    userClient
      .from('detected_subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .order('evidence_date', { ascending: false })
      .limit(150),
    adminClient
      .from('connected_email_accounts')
      .select('id, email, status, token_expires_at, last_synced_at')
      .eq('user_id', user.id)
      .eq('provider', 'gmail')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    userClient
      .from('payment_transactions')
      .select('id, subscription_id, status, verification_source, provider_payment_id, paid_at, created_at, failure_reason')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  const allSubs = subsRes.data ?? []
  const targetSubs = targetSubscriptionId
    ? allSubs.filter((s) => s.id === targetSubscriptionId)
    : allSubs.slice(0, 20)
  const services = servicesRes.data ?? []
  const cachedDetections = detectionsRes.data ?? []
  const transactions = txRes.data ?? []
  const gmailAcct = gmailAcctRes.data

  // Inspect Gmail token health cleanly without throwing unhandled errors
  let tokenState: 'valid' | 'expired' | 'revoked' | 'not_connected' = 'not_connected'
  let liveAccessToken: string | null = null

  if (gmailAcct) {
    if (gmailAcct.status === 'revoked') {
      tokenState = 'revoked'
    } else if (gmailAcct.status === 'expired') {
      tokenState = 'expired'
    } else if (gmailAcct.status === 'connected') {
      const expiresMs = gmailAcct.token_expires_at
        ? new Date(gmailAcct.token_expires_at).getTime()
        : 0
      if (expiresMs > 0 && expiresMs < now.getTime() + 30_000) {
        tokenState = 'expired'
        await adminClient
          .from('connected_email_accounts')
          .update({
            status: 'expired',
            error_message: 'Gmail access token expired. Reconnect read-only access.',
          })
          .eq('id', gmailAcct.id)
      } else {
        const { data: secretRow } = await adminClient
          .schema('private')
          .from('connected_email_secrets')
          .select('access_token_ciphertext, iv')
          .eq('account_id', gmailAcct.id)
          .maybeSingle()

        if (secretRow) {
          liveAccessToken = await decryptToken(
            secretRow.access_token_ciphertext,
            secretRow.iv,
            encryptionSeed,
          ).catch(() => null)
          tokenState = liveAccessToken ? 'valid' : 'expired'
        } else {
          tokenState = 'expired'
        }
      }
    }
  }

  let servicesChecked = 0
  let statusesUpdated = 0
  let conflictsDetected = 0
  let failuresCount = 0
  const updatedSummaries: Array<{
    subscriptionId: string
    name: string
    status: string
    statusSource: string
    integrationState: ProviderIntegrationState
    errorCode: VerificationErrorCode | null
    conflictSummary: string | null
  }> = []

  // Incremental watermark so targeted checks only scan messages newer than last_synced_at
  const incrementalEpoch = gmailAcct?.last_synced_at
    ? Math.max(0, Math.floor(new Date(gmailAcct.last_synced_at).getTime() / 1000) - 86_400)
    : Math.floor((now.getTime() - 30 * 86_400_000) / 1000)

  for (const sub of targetSubs) {
    servicesChecked += 1
    const svc = services.find(
      (s) => s.id === sub.service_id || normalizeKey(s.name) === normalizeKey(sub.name),
    )

    const isDirectProvider =
      sub.payment_integration_status === 'direct_razorpay' ||
      svc?.payment_integration_status === 'direct_razorpay'

    let integrationState: ProviderIntegrationState = 'manual_tracking_only'
    if (isDirectProvider) {
      integrationState = 'direct_provider_available'
    } else if (tokenState === 'valid') {
      integrationState = 'gmail_discovery_available'
    }

    // 1. Authoritative provider / Razorpay verified payment signal
    const subTxs = transactions.filter((t) => t.subscription_id === sub.id)
    const verifiedTx = subTxs.find((t) => t.verification_source === 'razorpay_verified')
    let providerSignal: StatusSignal | null = null
    if (isDirectProvider && verifiedTx) {
      providerSignal = {
        source: 'provider_api',
        status: verifiedTx.status === 'failed' ? 'payment_failed' : verifiedTx.status === 'completed' ? 'active' : sub.status,
        observedAt: verifiedTx.paid_at ?? verifiedTx.created_at,
        evidenceRef: verifiedTx.provider_payment_id ?? verifiedTx.id,
        confidence: 'high',
        confidenceScore: 98,
        summary: `Verified Razorpay Sandbox event (${verifiedTx.status})`,
      }
    }

    // 2. Payment history ledger signal
    const latestTx = subTxs[0]
    let paymentSignal: StatusSignal | null = null
    if (!providerSignal && latestTx && (latestTx.status === 'completed' || latestTx.status === 'failed')) {
      paymentSignal = {
        source: 'payment_history',
        status: latestTx.status === 'failed' ? 'payment_failed' : 'active',
        observedAt: latestTx.paid_at ?? latestTx.created_at,
        evidenceRef: latestTx.id,
        confidence: latestTx.verification_source === 'razorpay_verified' ? 'high' : 'medium',
        confidenceScore: latestTx.verification_source === 'razorpay_verified' ? 92 : 70,
        summary:
          latestTx.status === 'failed'
            ? `Recent payment failed${latestTx.failure_reason ? `: ${latestTx.failure_reason}` : ''}`
            : 'Recent completed payment recorded',
      }
    }

    // 3. Cached Gmail evidence + bounded targeted incremental check if due
    const svcKey = normalizeKey(sub.name)
    const domainRoot = (svc?.logo_domain ?? '').toLowerCase()
    let matchedDet = cachedDetections.find((d) => {
      const detKey = normalizeKey(d.service_name)
      return (
        d.subscription_id === sub.id ||
        detKey === svcKey ||
        detKey.includes(svcKey) ||
        svcKey.includes(detKey) ||
        (domainRoot && d.sender_email.toLowerCase().includes(domainRoot))
      )
    })

    let transientProviderError: VerificationErrorCode | null = null
    const isDueForCheck =
      targetSubscriptionId === sub.id ||
      !sub.next_verification_at ||
      new Date(sub.next_verification_at).getTime() <= now.getTime()

    if (tokenState === 'valid' && liveAccessToken && isDueForCheck && (!matchedDet || targetSubscriptionId === sub.id)) {
      const domainClause = domainRoot ? ` OR from:${domainRoot}` : ''
      const query = `after:${incrementalEpoch} ("${sub.name.replace(/"/g, '')}"${domainClause}) (subscription OR receipt OR invoice OR renewal OR trial OR billing OR cancel OR "payment failed")`
      const searchUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({
        q: query,
        maxResults: '3',
      }).toString()}`

      const searchRes = await fetch(searchUrl, {
        headers: { Authorization: `Bearer ${liveAccessToken}` },
        signal: AbortSignal.timeout(7_000),
      }).catch(() => null)

      if (!searchRes) {
        transientProviderError = 'PROVIDER_UNAVAILABLE'
      } else if (searchRes.status === 401 || searchRes.status === 403) {
        tokenState = 'revoked'
        await adminClient
          .from('connected_email_accounts')
          .update({ status: 'revoked', error_message: 'Gmail read-only permission revoked.' })
          .eq('id', gmailAcct!.id)
      } else if (searchRes.status === 429 || searchRes.status >= 500) {
        transientProviderError = 'PROVIDER_UNAVAILABLE'
      } else if (searchRes.ok) {
        const searchJson = (await searchRes.json().catch(() => null)) as {
          messages?: Array<{ id: string; threadId?: string }>
        } | null
        if (!searchJson) {
          transientProviderError = 'INVALID_RESPONSE'
        } else {
          const msgId = searchJson.messages?.[0]?.id
          if (msgId) {
            const msgRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msgId)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
              {
                headers: { Authorization: `Bearer ${liveAccessToken}` },
                signal: AbortSignal.timeout(7_000),
              },
            ).catch(() => null)
            if (msgRes?.ok) {
              const msgJson = (await msgRes.json().catch(() => null)) as {
                id?: string
                threadId?: string
                snippet?: string
                internalDate?: string
                payload?: { headers?: Array<{ name?: string; value?: string }> }
              } | null
              if (msgJson) {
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
                  const { data: savedDet } = await adminClient
                    .from('detected_subscriptions')
                    .upsert(
                      {
                        user_id: user.id,
                        account_id: gmailAcct!.id,
                        subscription_id: sub.id,
                        source_message_id: msgId,
                        source_thread_id: msgJson.threadId ?? null,
                        sender_email: fromHeader.slice(0, 180) || 'unknown',
                        subject: subjectHeader.slice(0, 240) || '(No subject)',
                        service_name: sub.name,
                        logo_url: svc?.logo_url ?? null,
                        plan_name: parsed.planName,
                        amount_cents: parsed.amountCents,
                        currency: parsed.currency,
                        billing_cycle: parsed.billingCycle,
                        next_billing_date: parsed.nextBillingDate,
                        last_payment_date: parsed.lastPaymentDate,
                        detected_status: parsed.detectedStatus,
                        detection_category_status: parsed.detectionCategoryStatus,
                        payment_method: parsed.paymentMethod,
                        category: sub.category,
                        email_category: parsed.emailCategory,
                        confidence: parsed.confidence,
                        confidence_score: parsed.confidenceScore,
                        evidence_date: parsed.evidenceDate,
                        raw_excerpt: parsed.rawExcerpt,
                      },
                      { onConflict: 'user_id,source_message_id' },
                    )
                    .select('*')
                    .maybeSingle()
                  if (savedDet) matchedDet = savedDet
                }
              }
            }
          }
        }
      }
    }

    let gmailSignal: StatusSignal | null = null
    if (matchedDet) {
      const mappedStatus =
        matchedDet.detection_category_status === 'cancelled'
          ? 'canceled'
          : matchedDet.detection_category_status === 'possibly_expired' &&
              matchedDet.detected_status !== 'payment_failed'
            ? 'expired'
            : matchedDet.detected_status
      gmailSignal = {
        source: 'gmail_evidence',
        status: mappedStatus,
        observedAt: matchedDet.evidence_date ?? matchedDet.created_at,
        evidenceRef: matchedDet.source_message_id,
        confidence: (matchedDet.confidence as 'high' | 'medium' | 'low') ?? 'medium',
        confidenceScore: matchedDet.confidence_score ?? 65,
        summary: `Gmail ${matchedDet.email_category.replace(/_/g, ' ')}: "${matchedDet.subject}"`,
      }
    }

    // 4. User-confirmed / manually entered fallback
    const userSignal: StatusSignal = {
      source: sub.status_source === 'user_confirmed' ? 'user_confirmed' : 'manually_entered',
      status: sub.status,
      observedAt: sub.updated_at,
      evidenceRef: null,
      confidence: sub.status_source === 'user_confirmed' ? 'medium' : 'low',
      confidenceScore: sub.status_source === 'user_confirmed' ? 60 : 40,
      summary: `Workspace record (${sub.status_source})`,
    }

    // Resolve unified priority (provider_api > payment_history > gmail_evidence > user_confirmed > manually_entered)
    const signals = [providerSignal, paymentSignal, gmailSignal, userSignal].filter(
      (s): s is StatusSignal => Boolean(s),
    )
    signals.sort((a, b) => {
      const diff = SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source]
      return diff !== 0 ? diff : new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime()
    })

    const winner = signals[0]!
    const authoritative = providerSignal ?? paymentSignal
    let conflictSummary: string | null = null

    if (
      authoritative &&
      gmailSignal &&
      authoritative.status !== gmailSignal.status &&
      authoritative.status !== 'unknown' &&
      gmailSignal.status !== 'unknown'
    ) {
      conflictSummary = `Authoritative ${authoritative.source.replace(/_/g, ' ')} reports "${authoritative.status}", while Gmail reports "${gmailSignal.status}". Keeping authoritative status.`
      conflictsDetected += 1
    } else if (!authoritative && gmailSignal && sub.status !== gmailSignal.status && sub.status_source === 'user_confirmed') {
      conflictSummary = `Gmail evidence suggests "${gmailSignal.status}" while your confirmed status is "${sub.status}". Updating to latest Gmail evidence.`
      conflictsDetected += 1
    }

    const winnerAgeMs = Math.max(0, now.getTime() - new Date(winner.observedAt).getTime())
    const isOutdated = winnerAgeMs > 30 * 86_400_000
    const missingFields = sub.amount_cents === null || !sub.next_billing_date

    let errorCode: VerificationErrorCode | null = transientProviderError
    let errorMessage: string | null = null
    if (tokenState === 'revoked') {
      errorCode = 'REVOKED_PERMISSION'
      errorMessage = 'Gmail OAuth permission revoked. Reconnect Gmail in Import Applications.'
    } else if (tokenState === 'expired') {
      errorCode = 'EXPIRED_TOKEN'
      errorMessage = 'Gmail OAuth token expired. Reconnect Gmail to restore email checks.'
    } else if (conflictSummary) {
      errorCode = 'CONFLICTING_STATUS'
      errorMessage = conflictSummary
    } else if (missingFields) {
      errorCode = 'MISSING_SUBSCRIPTION_INFO'
      errorMessage = 'Missing price or renewal date details.'
    } else if (isOutdated) {
      errorCode = 'OUTDATED_INFORMATION'
      errorMessage = 'Latest evidence is older than 30 days.'
    } else if (transientProviderError === 'PROVIDER_UNAVAILABLE') {
      errorMessage = 'Upstream API temporarily unavailable; retained latest verified state.'
    } else if (transientProviderError === 'INVALID_RESPONSE') {
      errorMessage = 'Upstream API returned an unexpected payload.'
    }

    if (errorCode && errorCode !== 'CONFLICTING_STATUS') {
      failuresCount += 1
    }

    const nextDays =
      winner.status === 'trial' || winner.status === 'payment_failed' || winner.status === 'unknown'
        ? 1
        : 7
    const nextVerificationAt = new Date(now.getTime() + nextDays * 86_400_000).toISOString()
    const nextStatusSource = mapSourceToStatusSource(winner.source)
    const nextEvidenceStatus =
      winner.source === 'provider_api'
        ? 'provider_api_verified'
        : winner.source === 'gmail_evidence'
          ? 'gmail_verified'
          : sub.evidence_status

    const statusChanged = winner.status !== sub.status || nextStatusSource !== sub.status_source

    await adminClient
      .from('subscriptions')
      .update({
        status: winner.status,
        status_source: nextStatusSource,
        evidence_status: nextEvidenceStatus,
        integration_state: integrationState,
        verification_confidence: winner.confidence,
        verification_confidence_score: winner.confidenceScore,
        verification_evidence_ref: winner.evidenceRef,
        last_evidence_checked_at: nowIso,
        next_verification_at: nextVerificationAt,
        verification_error_code: errorCode,
        verification_error_message: errorMessage,
        status_conflict_summary: conflictSummary,
      })
      .eq('id', sub.id)
      .eq('user_id', user.id)

    if (statusChanged) {
      statusesUpdated += 1
      await adminClient.from('subscription_activity_logs').insert({
        user_id: user.id,
        subscription_id: sub.id,
        event_type: 'intelligence_status_updated',
        summary: `Intelligence Engine updated status to ${winner.status} (${nextStatusSource}): ${winner.summary}`,
        source: triggerType === 'scheduled' ? 'background_sync' : 'intelligence_engine',
        metadata: {
          previousStatus: sub.status,
          nextStatus: winner.status,
          confidenceScore: winner.confidenceScore,
          evidenceRef: winner.evidenceRef,
          errorCode,
        },
      })
    }

    updatedSummaries.push({
      subscriptionId: sub.id,
      name: sub.name,
      status: winner.status,
      statusSource: nextStatusSource,
      integrationState,
      errorCode,
      conflictSummary,
    })
  }

  const finalJobStatus =
    failuresCount > 0 && statusesUpdated === 0 && servicesChecked === failuresCount
      ? 'failed'
      : failuresCount > 0
        ? 'partial'
        : 'completed'

  if (jobRow?.id) {
    await adminClient
      .from('subscription_sync_jobs')
      .update({
        status: finalJobStatus,
        services_checked: servicesChecked,
        statuses_updated: statusesUpdated,
        conflicts_detected: conflictsDetected,
        failures_count: failuresCount,
        error_code:
          tokenState === 'revoked'
            ? 'REVOKED_PERMISSION'
            : tokenState === 'expired'
              ? 'EXPIRED_TOKEN'
              : null,
        error_summary:
          tokenState === 'revoked'
            ? 'Gmail permission revoked during intelligence check.'
            : tokenState === 'expired'
              ? 'Gmail OAuth token expired during intelligence check.'
              : null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobRow.id)
  }

  return jsonResponse(
    {
      syncedAt: nowIso,
      jobId: jobRow?.id ?? null,
      status: finalJobStatus,
      servicesChecked,
      statusesUpdated,
      conflictsDetected,
      failuresCount,
      tokenState,
      results: updatedSummaries,
    },
    200,
  )
})
