import {
  authenticateRequest,
  CORS_HEADERS,
  createRandomBytes,
  decryptToken,
  encryptToken,
  GMAIL_READONLY_SCOPES,
  jsonResponse,
  signOAuthState,
  toBase64Url,
  verifyOAuthState,
} from './_shared/gmailOAuthCore.ts'

export async function OPTIONS(): Promise<Response> {
  return new Response('ok', { headers: CORS_HEADERS })
}

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await authenticateRequest(request)
    if (!auth.ok) return auth.response
    const { config, user, userClient } = auth.ctx

    const { data: account } = await userClient
      .from('connected_email_accounts')
      .select('id, provider, email, scopes, status, token_expires_at, last_synced_at, error_message, created_at, updated_at')
      .eq('user_id', user.id)
      .eq('provider', 'gmail')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    return jsonResponse(
      {
        oauthConfigured: config.oauthConfigured,
        missingSecrets: config.missingSecrets,
        minimumScopes: [...GMAIL_READONLY_SCOPES],
        account: account ?? null,
      },
      200,
    )
  } catch (err) {
    console.error('gmail-oauth GET failed:', err)
    return jsonResponse({ error: 'Unable to check Gmail OAuth status.' }, 500)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await authenticateRequest(request)
    if (!auth.ok) return auth.response
    const { config, user, adminClient } = auth.ctx

    let body: Record<string, unknown> = {}
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
    }

    const action = typeof body.action === 'string' ? body.action : ''

    if (action === 'disconnect') {
      const { data: account } = await adminClient
        .from('connected_email_accounts')
        .select('id')
        .eq('user_id', user.id)
        .eq('provider', 'gmail')
        .maybeSingle()

      let revokedWithGoogle = false
      if (account?.id) {
        const { data: secretRow } = await adminClient
          .schema('private')
          .from('connected_email_secrets')
          .select('access_token_ciphertext, refresh_token_ciphertext, iv')
          .eq('account_id', account.id)
          .maybeSingle()

        if (secretRow && config.encryptionSeed) {
          const tokenToRevoke = secretRow.refresh_token_ciphertext
            ? await decryptToken(secretRow.refresh_token_ciphertext, secretRow.iv, config.encryptionSeed).catch(() => null)
            : await decryptToken(secretRow.access_token_ciphertext, secretRow.iv, config.encryptionSeed).catch(() => null)
          if (tokenToRevoke) {
            const revokeRes = await fetch('https://oauth2.googleapis.com/revoke', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({ token: tokenToRevoke }),
              signal: AbortSignal.timeout(6_000),
            }).catch(() => null)
            revokedWithGoogle = Boolean(revokeRes?.ok)
          }
        }

        await adminClient.schema('private').from('connected_email_secrets').delete().eq('account_id', account.id)
        await adminClient
          .from('connected_email_accounts')
          .update({ status: 'disconnected', error_message: null, token_expires_at: null })
          .eq('id', account.id)
          .eq('user_id', user.id)
      }

      return jsonResponse({ disconnected: true, revokedWithGoogle }, 200)
    }

    if (action === 'store_provider_tokens') {
      const providerToken = typeof body.providerToken === 'string' ? body.providerToken.trim() : ''
      const providerRefreshToken =
        typeof body.providerRefreshToken === 'string' && body.providerRefreshToken.trim()
          ? body.providerRefreshToken.trim()
          : null

      if (!providerToken) {
        return jsonResponse({ error: 'Google provider access token is required.' }, 400)
      }

      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(providerToken)}`,
        { signal: AbortSignal.timeout(8_000) },
      ).catch(() => null)

      if (!tokenInfoRes?.ok) {
        return jsonResponse({ error: 'Unable to verify Google OAuth token.' }, 401)
      }

      const tokenInfo = (await tokenInfoRes.json().catch(() => ({}))) as {
        scope?: string
        expires_in?: string | number
        email?: string
      }
      const grantedScopes = (tokenInfo.scope ?? '').split(/\s+/).filter(Boolean)
      if (!grantedScopes.some((s) => s.includes('gmail.readonly'))) {
        return jsonResponse(
          {
            code: 'MISSING_GMAIL_READONLY_SCOPE',
            error: 'Read-only Gmail permission (gmail.readonly) was not granted.',
          },
          403,
        )
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${providerToken}` },
        signal: AbortSignal.timeout(8_000),
      }).catch(() => null)
      const userInfo = (userInfoRes?.ok ? await userInfoRes.json().catch(() => ({})) : {}) as {
        email?: string
      }
      const connectedEmail =
        userInfo.email?.trim() || tokenInfo.email?.trim() || user.email || 'gmail-connected'
      const expiresSec = Number(tokenInfo.expires_in) || 3600
      const expiresAt = new Date(Date.now() + expiresSec * 1000).toISOString()

      const { data: upsertedAccount, error: acctError } = await adminClient
        .from('connected_email_accounts')
        .upsert(
          {
            user_id: user.id,
            provider: 'gmail',
            email: connectedEmail,
            scopes: grantedScopes,
            status: 'connected',
            token_expires_at: expiresAt,
            error_message: null,
          },
          { onConflict: 'user_id,provider,email' },
        )
        .select('id, provider, email, scopes, status, token_expires_at, last_synced_at')
        .single()

      if (acctError || !upsertedAccount) {
        return jsonResponse({ error: 'Failed to store Gmail connection metadata.' }, 500)
      }

      const iv = createRandomBytes(12)
      const accessCiphertext = await encryptToken(providerToken, config.encryptionSeed, iv)
      const refreshCiphertext = providerRefreshToken
        ? await encryptToken(providerRefreshToken, config.encryptionSeed, iv)
        : null

      const { error: secretError } = await adminClient
        .schema('private')
        .from('connected_email_secrets')
        .upsert(
          {
            account_id: upsertedAccount.id,
            user_id: user.id,
            access_token_ciphertext: accessCiphertext,
            refresh_token_ciphertext: refreshCiphertext,
            iv: toBase64Url(iv),
          },
          { onConflict: 'account_id' },
        )

      if (secretError) {
        return jsonResponse({ error: 'Failed to encrypt OAuth credentials.' }, 500)
      }

      return jsonResponse({ account: upsertedAccount }, 200)
    }

    if (!config.oauthConfigured) {
      return jsonResponse(
        {
          code: 'GMAIL_OAUTH_NOT_CONFIGURED',
          error:
            'Google OAuth credentials (GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET) are not configured.',
        },
        503,
      )
    }

    const redirectUri = typeof body.redirectUri === 'string' ? body.redirectUri.trim() : ''
    if (!redirectUri || !/^https?:\/\/.+/.test(redirectUri)) {
      return jsonResponse({ error: 'Valid redirectUri is required.' }, 400)
    }

    if (action === 'authorize_url') {
      const nonce = toBase64Url(createRandomBytes(12))
      const state = await signOAuthState(
        { uid: user.id, exp: Date.now() + 10 * 60_000, nonce },
        config.encryptionSeed,
      )

      const params = new URLSearchParams({
        client_id: config.googleClientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: GMAIL_READONLY_SCOPES.join(' '),
        access_type: 'offline',
        include_granted_scopes: 'true',
        prompt: 'consent',
        state,
      })

      return jsonResponse(
        {
          authorizeUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
          scopes: [...GMAIL_READONLY_SCOPES],
        },
        200,
      )
    }

    if (action === 'exchange') {
      const code = typeof body.code === 'string' ? body.code.trim() : ''
      const state = typeof body.state === 'string' ? body.state.trim() : ''
      if (!code || !state) {
        return jsonResponse({ error: 'OAuth code and state are required.' }, 400)
      }

      const validState = await verifyOAuthState(state, user.id, config.encryptionSeed)
      if (!validState) {
        return jsonResponse({ error: 'Invalid or expired OAuth state parameter.' }, 400)
      }

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: config.googleClientId,
          client_secret: config.googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      })

      const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string
        refresh_token?: string
        expires_in?: number
        scope?: string
        error?: string
        error_description?: string
      }

      if (!tokenRes.ok || !tokenJson.access_token) {
        return jsonResponse(
          {
            error: tokenJson.error_description || tokenJson.error || 'Failed to exchange Google OAuth code.',
          },
          400,
        )
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      })
      const userInfo = (await userInfoRes.json().catch(() => ({}))) as { email?: string }
      const connectedEmail = userInfo.email?.trim() || user.email || 'gmail-connected'

      const grantedScopes = (tokenJson.scope ?? GMAIL_READONLY_SCOPES.join(' ')).split(/\s+/).filter(Boolean)
      const expiresAt = new Date(Date.now() + (tokenJson.expires_in ?? 3600) * 1000).toISOString()

      const { data: upsertedAccount, error: acctError } = await adminClient
        .from('connected_email_accounts')
        .upsert(
          {
            user_id: user.id,
            provider: 'gmail',
            email: connectedEmail,
            scopes: grantedScopes,
            status: 'connected',
            token_expires_at: expiresAt,
            error_message: null,
          },
          { onConflict: 'user_id,provider,email' },
        )
        .select('id, provider, email, scopes, status, token_expires_at, last_synced_at')
        .single()

      if (acctError || !upsertedAccount) {
        return jsonResponse({ error: 'Failed to store Gmail connection metadata.' }, 500)
      }

      const iv = createRandomBytes(12)
      const accessCiphertext = await encryptToken(tokenJson.access_token, config.encryptionSeed, iv)
      const refreshCiphertext = tokenJson.refresh_token
        ? await encryptToken(tokenJson.refresh_token, config.encryptionSeed, iv)
        : null

      const { error: secretError } = await adminClient
        .schema('private')
        .from('connected_email_secrets')
        .upsert(
          {
            account_id: upsertedAccount.id,
            user_id: user.id,
            access_token_ciphertext: accessCiphertext,
            refresh_token_ciphertext: refreshCiphertext,
            iv: toBase64Url(iv),
          },
          { onConflict: 'account_id' },
        )

      if (secretError) {
        return jsonResponse({ error: 'Failed to store encrypted OAuth credentials.' }, 500)
      }

      return jsonResponse({ account: upsertedAccount }, 200)
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400)
  } catch (err) {
    console.error('gmail-oauth POST failed:', err)
    return jsonResponse({ error: 'Gmail OAuth request failed.' }, 500)
  }
}
