import { parseSubscriptionEmail } from '../src/features/import/gmailParser.ts'
import {
  authenticateRequest,
  CORS_HEADERS,
  createRandomBytes,
  decryptToken,
  encryptToken,
  jsonResponse,
  toBase64Url,
} from './_shared/gmailOAuthCore.ts'

async function gmailFetchWithRetry(url: string, accessToken: string): Promise<Response> {
  const backoffAttempts = [1, 2, 3]
  for (const attempt of backoffAttempts) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (res.status !== 429 && res.status < 500) {
      return res
    }
    if (attempt < backoffAttempts.length) {
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt))
    }
  }
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
}

export async function OPTIONS(): Promise<Response> {
  return new Response('ok', { headers: CORS_HEADERS })
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await authenticateRequest(request)
    if (!auth.ok) return auth.response
    const { config, user, adminClient } = auth.ctx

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

    let accessToken = await decryptToken(
      secretRow.access_token_ciphertext,
      secretRow.iv,
      config.encryptionSeed,
    )
    const expiresMs = account.token_expires_at ? new Date(account.token_expires_at).getTime() : 0

    if (expiresMs > 0 && expiresMs < Date.now() + 60_000) {
      if (
        !secretRow.refresh_token_ciphertext ||
        !config.googleClientId ||
        !config.googleClientSecret
      ) {
        await adminClient
          .from('connected_email_accounts')
          .update({
            status: 'expired',
            error_message: 'Gmail access token expired. Reconnect required.',
          })
          .eq('id', account.id)
        return jsonResponse({ code: 'OAUTH_TOKEN_EXPIRED', error: 'Gmail token expired.' }, 401)
      }

      const refreshToken = await decryptToken(
        secretRow.refresh_token_ciphertext,
        secretRow.iv,
        config.encryptionSeed,
      )
      const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: config.googleClientId,
          client_secret: config.googleClientSecret,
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
      const nextIv = createRandomBytes(12)
      const nextAccessCipher = await encryptToken(accessToken, config.encryptionSeed, nextIv)
      const nextRefreshCipher = await encryptToken(refreshToken, config.encryptionSeed, nextIv)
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
        .update({
          token_expires_at: new Date(Date.now() + (refreshJson.expires_in ?? 3600) * 1000).toISOString(),
        })
        .eq('id', account.id)
    }

    let body: Record<string, unknown> = {}
    try {
      body = (await request.json()) as Record<string, unknown>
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
  } catch (err) {
    console.error('gmail-sync POST failed:', err)
    return jsonResponse({ error: 'Failed to sync Gmail inbox.' }, 500)
  }
}
