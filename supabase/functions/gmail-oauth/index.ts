// Supabase Edge Function: gmail-oauth
// Handles Google OAuth 2.0 read-only Gmail consent URL generation, server-side
// code exchange with AES-256-GCM token encryption in `private.connected_email_secrets`,
// status checks, and token revocation/disconnect.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const GMAIL_READONLY_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'openid',
  'email',
]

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

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function getAesKey(secretSeed: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secretSeed))
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

async function getHmacKey(secretSeed: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secretSeed),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

async function encryptToken(plaintext: string, secretSeed: string, ivBytes: Uint8Array): Promise<string> {
  const key = await getAesKey(secretSeed)
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    new TextEncoder().encode(plaintext),
  )
  return toBase64Url(new Uint8Array(encrypted))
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

async function signState(payload: { uid: string; exp: number; nonce: string }, secretSeed: string): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const key = await getHmacKey(secretSeed)
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded)))
  return `${encoded}.${toBase64Url(sig)}`
}

async function verifyState(state: string, expectedUid: string, secretSeed: string): Promise<boolean> {
  const parts = state.split('.')
  if (parts.length !== 2) return false
  const [encoded, sig] = parts
  try {
    const key = await getHmacKey(secretSeed)
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sig),
      new TextEncoder().encode(encoded),
    )
    if (!ok) return false
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as {
      uid?: string
      exp?: number
    }
    return parsed.uid === expectedUid && typeof parsed.exp === 'number' && parsed.exp > Date.now()
  } catch {
    return false
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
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

  const missingSecrets = [
    ...(!googleClientId ? ['GOOGLE_OAUTH_CLIENT_ID'] : []),
    ...(!googleClientSecret ? ['GOOGLE_OAUTH_CLIENT_SECRET'] : []),
  ]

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
  const oauthConfigured = Boolean(googleClientId && googleClientSecret)

  if (req.method === 'GET') {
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
        oauthConfigured,
        missingSecrets,
        minimumScopes: GMAIL_READONLY_SCOPES,
        account: account ?? null,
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

      if (secretRow && encryptionSeed) {
        const tokenToRevoke = secretRow.refresh_token_ciphertext
          ? await decryptToken(secretRow.refresh_token_ciphertext, secretRow.iv, encryptionSeed).catch(() => null)
          : await decryptToken(secretRow.access_token_ciphertext, secretRow.iv, encryptionSeed).catch(() => null)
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

    const iv = crypto.getRandomValues(new Uint8Array(12))
    const accessCiphertext = await encryptToken(providerToken, encryptionSeed, iv)
    const refreshCiphertext = providerRefreshToken
      ? await encryptToken(providerRefreshToken, encryptionSeed, iv)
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

  if (!oauthConfigured) {
    return jsonResponse(
      {
        code: 'GMAIL_OAUTH_NOT_CONFIGURED',
        error:
          'Google OAuth credentials (GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET) are not configured in Supabase Edge Function Secrets.',
      },
      503,
    )
  }

  const redirectUri = typeof body.redirectUri === 'string' ? body.redirectUri.trim() : ''
  if (!redirectUri || !/^https?:\/\/.+/.test(redirectUri)) {
    return jsonResponse({ error: 'Valid redirectUri is required.' }, 400)
  }

  if (action === 'authorize_url') {
    const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(12)))
    const state = await signState({ uid: user.id, exp: Date.now() + 10 * 60_000, nonce }, encryptionSeed)

    const params = new URLSearchParams({
      client_id: googleClientId,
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
        scopes: GMAIL_READONLY_SCOPES,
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

    const validState = await verifyState(state, user.id, encryptionSeed)
    if (!validState) {
      return jsonResponse({ error: 'Invalid or expired OAuth state parameter.' }, 400)
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: googleClientId,
        client_secret: googleClientSecret,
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

    // Read verified email identity from Google userinfo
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

    const iv = crypto.getRandomValues(new Uint8Array(12))
    const accessCiphertext = await encryptToken(tokenJson.access_token, encryptionSeed, iv)
    const refreshCiphertext = tokenJson.refresh_token
      ? await encryptToken(tokenJson.refresh_token, encryptionSeed, iv)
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
})
