import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

export const GMAIL_READONLY_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'openid',
  'email',
] as const

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

export interface OAuthServerConfig {
  supabaseUrl: string
  supabaseAnonKey: string
  serviceRoleKey: string
  googleClientId: string
  googleClientSecret: string
  encryptionSeed: string
  missingSecrets: string[]
  oauthConfigured: boolean
}

export interface AuthenticatedContext {
  config: OAuthServerConfig
  user: User
  userClient: SupabaseClient
  adminClient: SupabaseClient
}

export function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}

export function readOAuthServerConfig(): OAuthServerConfig {
  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.VITE_SUPABASE_URL?.trim() ||
    ''
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    ''
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    ''
  const googleClientId =
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    ''
  const googleClientSecret =
    process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    ''
  const encryptionSeed =
    process.env.OAUTH_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    serviceRoleKey

  const missingSecrets = [
    ...(!googleClientId ? ['GOOGLE_OAUTH_CLIENT_ID'] : []),
    ...(!googleClientSecret ? ['GOOGLE_OAUTH_CLIENT_SECRET'] : []),
  ]

  return {
    supabaseUrl,
    supabaseAnonKey,
    serviceRoleKey,
    googleClientId,
    googleClientSecret,
    encryptionSeed,
    missingSecrets,
    oauthConfigured: Boolean(googleClientId && googleClientSecret),
  }
}

export async function authenticateRequest(
  request: Request,
): Promise<{ ok: true; ctx: AuthenticatedContext } | { ok: false; response: Response }> {
  const config = readOAuthServerConfig()
  if (!config.supabaseUrl || !config.supabaseAnonKey || !config.serviceRoleKey) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Missing Supabase server configuration.' }, 500),
    }
  }

  const authHeader = request.headers.get('authorization')
  if (!authHeader) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Authorization header is required.' }, 401),
    }
  }

  const userClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser()

  if (authError || !user) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Unauthorized request.' }, 401),
    }
  }

  const adminClient = createClient(config.supabaseUrl, config.serviceRoleKey)
  return {
    ok: true,
    ctx: { config, user, userClient, adminClient },
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url')
}

export function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(str, 'base64url')
  const copy = new Uint8Array(new ArrayBuffer(buf.byteLength))
  copy.set(buf)
  return copy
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

export async function encryptToken(
  plaintext: string,
  secretSeed: string,
  ivBytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const key = await getAesKey(secretSeed)
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    new TextEncoder().encode(plaintext),
  )
  return toBase64Url(new Uint8Array(encrypted))
}

export async function decryptToken(
  ciphertext: string,
  ivStr: string,
  secretSeed: string,
): Promise<string> {
  const key = await getAesKey(secretSeed)
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64Url(ivStr) },
    key,
    fromBase64Url(ciphertext),
  )
  return new TextDecoder().decode(plainBuf)
}

export async function signOAuthState(
  payload: { uid: string; exp: number; nonce: string },
  secretSeed: string,
): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const key = await getHmacKey(secretSeed)
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded)))
  return `${encoded}.${toBase64Url(sig)}`
}

export async function verifyOAuthState(
  state: string,
  expectedUid: string,
  secretSeed: string,
): Promise<boolean> {
  const parts = state.split('.')
  if (parts.length !== 2) return false
  const [encoded, sig] = parts
  if (!encoded || !sig) return false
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

export function createRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length))
  crypto.getRandomValues(bytes)
  return bytes
}
