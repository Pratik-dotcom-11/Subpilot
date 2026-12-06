import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from './types'

let clientInstance: SupabaseClient<Database> | null = null

if (env.isSupabaseConfigured) {
  clientInstance = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  })
}

export const supabase: SupabaseClient<Database> | null = clientInstance

/**
 * Returns the initialized Supabase client or throws a structured configuration error.
 */
export function requireSupabaseClient(): SupabaseClient<Database> {
  if (!clientInstance) {
    throw {
      code: 'SUPABASE_NOT_CONFIGURED',
      message:
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in your environment configuration.',
    }
  }
  return clientInstance
}
