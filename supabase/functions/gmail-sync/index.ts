// Supabase Edge Function: gmail-sync
// Synchronizes subscription-related messages incrementally from the user's connected
// read-only Gmail account, refreshes expired OAuth access tokens server-side,
// handles Gmail API rate limits/retries, and stores pending detections for review.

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

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function getAesKey(secretSeed: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secretSeed))
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

async function decryptToken(ciphertext: string, ivStr: string, secretSeed: string): Promise<string> {
  const key = await getAesKey(secretSeed)
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64Url(ivStr) },
    key,
    fromBase64Url(ciphertext),
  )
  return new TextDecoder().decode(plainBuf)
}

async function encryptToken(plaintext: string, ivBytes: Uint8Array, secretSeed: string): Promise<string> {
  const key = await getAesKey(secretSeed)
  const enc = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    new TextEncoder().encode(plaintext),
  )
  return toBase64Url(new Uint8Array(enc))
}

async function gmailFetchWithRetry(url: string, accessToken: string): Promise<Response> {
  let attempt = 0
  while (attempt < 3) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (res.status !== 429 && res.status < 500) {
      return res
    }
    attempt += 1
    await new Promise((r) => setTimeout(r, 350 * attempt))
  }
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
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
  const googleClientId =
    Deno.env.get('GOOGLE_OAUTH_CLIENT_ID')?.trim() ||
    Deno.env.get('GOOGLE_CLIENT_ID')?.trim() ||
    ''
  const googleClientSecret =
    Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET')?.trim() ||
    Deno.env.get('GOOGLE_CLIENT_SECRET')?.trim() ||
    ''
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

  const adminClient = createClient(supabaseUrl, serviceRoleKey)

  const { data: account } = await adminClient
    .from('connected_email_accounts')
    .select('id, email, status, token_expires_at, last_synced_at')
    .eq('user_id', user.id)
    .eq('provider', 'gmail')
    .eq('status', 'connected')
    .maybeSingle()

  if (!account) {
    return jsonResponse(
      { code: 'GMAIL_NOT_CONNECTED', error: 'No connected Gmail account found.' },
      400,
    )
  }

  const { data: secretRow } = await adminClient
    .schema('private')
    .from('connected_email_secrets')
    .select('access_token_ciphertext, refresh_token_ciphertext, iv')
    .eq('account_id', account.id)
    .maybeSingle()

  if (!secretRow) {
    return jsonResponse({ error: 'OAuth credentials not found. Please reconnect Gmail.' }, 401)
  }

  let accessToken = await decryptToken(secretRow.access_token_ciphertext, secretRow.iv, encryptionSeed)
  const expiresMs = account.token_expires_at ? new Date(account.token_expires_at).getTime() : 0

  if (expiresMs > 0 && expiresMs < Date.now() + 60_000) {
    if (!secretRow.refresh_token_ciphertext || !googleClientId || !googleClientSecret) {
      await adminClient
        .from('connected_email_accounts')
        .update({ status: 'expired', error_message: 'Gmail access token expired. Reconnect required.' })
        .eq('id', account.id)
      return jsonResponse({ code: 'OAUTH_TOKEN_EXPIRED', error: 'Gmail token expired.' }, 401)
    }

    const refreshToken = await decryptToken(
      secretRow.refresh_token_ciphertext,
      secretRow.iv,
      encryptionSeed,
    )
    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: googleClientId,
        client_secret: googleClientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    })
    const refreshJson = (await refreshRes.json().catch(() => ({}))) as {
      access_token?: string
      expires_in?: number
    }
    if (!refreshRes.ok || !refreshJson.access_token) {
      await adminClient
        .from('connected_email_accounts')
        .update({ status: 'expired', error_message: 'Failed to refresh Gmail OAuth token.' })
        .eq('id', account.id)
      return jsonResponse({ code: 'OAUTH_REFRESH_FAILED', error: 'Failed to refresh Gmail token.' }, 401)
    }

    accessToken = refreshJson.access_token
    const nextIv = crypto.getRandomValues(new Uint8Array(12))
    const nextAccessCipher = await encryptToken(accessToken, nextIv, encryptionSeed)
    const nextRefreshCipher = await encryptToken(refreshToken, nextIv, encryptionSeed)
    await adminClient
      .schema('private')
      .from('connected_email_secrets')
      .update({
        access_token_ciphertext: nextAccessCipher,
        refresh_token_ciphertext: nextRefreshCipher,
        iv: toBase64Url(nextIv),
      })
      .eq('account_id', account.id)

    await adminClient
      .from('connected_email_accounts')
      .update({ token_expires_at: new Date(Date.now() + (refreshJson.expires_in ?? 3600) * 1000).toISOString() })
      .eq('id', account.id)
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }

  let currentPageToken = typeof body.pageToken === 'string' ? body.pageToken : ''
  const afterEpoch = account.last_synced_at
    ? Math.max(0, Math.floor(new Date(account.last_synced_at).getTime() / 1000) - 86_400)
    : Math.floor((Date.now() - 90 * 86_400_000) / 1000)

  const gmailQuery = `after:${afterEpoch} (subscription OR receipt OR invoice OR renewal OR trial OR billing OR membership OR "payment failed")`

  const { data: jobRow } = await adminClient
    .from('email_sync_jobs')
    .insert({
      user_id: user.id,
      account_id: account.id,
      status: 'running',
    })
    .select('id')
    .single()

  let totalScanned = 0
  let createdCount = 0
  let pageCount = 0
  let finalNextPageToken: string | null = null

  while (pageCount < 3) {
    const listParams = new URLSearchParams({
      q: gmailQuery,
      maxResults: '20',
    })
    if (currentPageToken) listParams.set('pageToken', currentPageToken)

    const listRes = await gmailFetchWithRetry(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams.toString()}`,
      accessToken,
    )

    if (listRes.status === 429) {
      if (jobRow?.id) {
        await adminClient
          .from('email_sync_jobs')
          .update({
            status: 'rate_limited',
            messages_scanned: totalScanned,
            detections_created: createdCount,
            error_message: 'Gmail API rate limit reached.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobRow.id)
      }
      return jsonResponse({ error: 'Gmail API rate limit reached. Try again shortly.' }, 429)
    }

    if (listRes.status === 401 || listRes.status === 403) {
      await adminClient
        .from('connected_email_accounts')
        .update({ status: 'revoked', error_message: 'Gmail permission denied or revoked.' })
        .eq('id', account.id)
      if (jobRow?.id) {
        await adminClient
          .from('email_sync_jobs')
          .update({
            status: 'failed',
            messages_scanned: totalScanned,
            detections_created: createdCount,
            error_message: 'Gmail permission denied or revoked.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobRow.id)
      }
      return jsonResponse({ error: 'Gmail permission denied or token revoked.' }, listRes.status)
    }

    const listJson = (await listRes.json().catch(() => ({}))) as {
      messages?: Array<{ id: string; threadId?: string }>
      nextPageToken?: string
    }

    const messageRefs = listJson.messages ?? []
    totalScanned += messageRefs.length

    for (const ref of messageRefs) {
      const msgRes = await gmailFetchWithRetry(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
        accessToken,
      )
      if (!msgRes.ok) continue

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
        internalDateMs: msgJson.internalDate ? Number.parseInt(msgJson.internalDate, 10) : undefined,
      })

      if (!parsed) continue

      const { error: upsertErr } = await adminClient
        .from('detected_subscriptions')
        .upsert(
          {
            user_id: user.id,
            account_id: account.id,
            source_message_id: ref.id,
            source_thread_id: msgJson.threadId ?? ref.threadId ?? null,
            sender_email: fromHeader.slice(0, 180) || 'unknown',
            subject: subjectHeader.slice(0, 240) || '(No subject)',
            service_name: parsed.serviceName,
            logo_url: parsed.logoDomain
              ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.logoDomain)}&sz=64`
              : null,
            plan_name: parsed.planName,
            amount_cents: parsed.amountCents,
            currency: parsed.currency,
            billing_cycle: parsed.billingCycle,
            next_billing_date: parsed.nextBillingDate,
            last_payment_date: parsed.lastPaymentDate,
            detected_status: parsed.detectedStatus,
            detection_category_status: parsed.detectionCategoryStatus,
            payment_method: parsed.paymentMethod,
            category: parsed.category,
            email_category: parsed.emailCategory,
            confidence: parsed.confidence,
            confidence_score: parsed.confidenceScore,
            evidence_date: parsed.evidenceDate,
            raw_excerpt: parsed.rawExcerpt,
          },
          { onConflict: 'user_id,source_message_id', ignoreDuplicates: true },
        )

      if (!upsertErr) createdCount += 1
    }

    finalNextPageToken = listJson.nextPageToken ?? null
    if (!finalNextPageToken) break
    currentPageToken = finalNextPageToken
    pageCount += 1
  }

  const nowIso = new Date().toISOString()
  await adminClient
    .from('connected_email_accounts')
    .update({ last_synced_at: nowIso, error_message: null })
    .eq('id', account.id)

  if (jobRow?.id) {
    await adminClient
      .from('email_sync_jobs')
      .update({
        status: 'completed',
        messages_scanned: totalScanned,
        detections_created: createdCount,
        next_page_token: finalNextPageToken,
        completed_at: nowIso,
      })
      .eq('id', jobRow.id)
  }

  return jsonResponse(
    {
      messagesScanned: totalScanned,
      detectionsCreated: createdCount,
      nextPageToken: finalNextPageToken,
    },
    200,
  )
})
