export interface AppEnvironment {
  appName: string
  appTagline: string
  appEnv: 'development' | 'staging' | 'production'
  appUrl: string
  supabaseUrl: string
  supabasePublishableKey: string
  supabaseAnonKey: string
  isSupabaseConfigured: boolean
  enableAnalytics: boolean
}

function readOptionalEnv(key: keyof ImportMetaEnv): string {
  const value = import.meta.env[key]
  return typeof value === 'string' ? value.trim() : ''
}

function resolveAppEnv(raw: string): AppEnvironment['appEnv'] {
  if (raw === 'production' || raw === 'staging') {
    return raw
  }
  return 'development'
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

const supabaseUrl = readOptionalEnv('VITE_SUPABASE_URL')
const supabasePublishableKey =
  readOptionalEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readOptionalEnv('VITE_SUPABASE_ANON_KEY')

/**
 * Validated, read-only public client environment configuration.
 * Supports both `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_ANON_KEY`.
 * Only `VITE_*` variables are ever accessed in browser code.
 */
export const env: Readonly<AppEnvironment> = Object.freeze({
  appName: readOptionalEnv('VITE_APP_NAME') || 'Subpilot',
  appTagline:
    readOptionalEnv('VITE_APP_TAGLINE') ||
    'Your subscriptions. Your money. Your decisions.',
  appEnv: resolveAppEnv(readOptionalEnv('VITE_APP_ENV')),
  appUrl: readOptionalEnv('VITE_APP_URL') || 'http://localhost:5173',
  supabaseUrl,
  supabasePublishableKey,
  supabaseAnonKey: supabasePublishableKey,
  isSupabaseConfigured: isValidHttpUrl(supabaseUrl) && supabasePublishableKey.length > 0,
  enableAnalytics: readOptionalEnv('VITE_ENABLE_ANALYTICS') === 'true',
})
