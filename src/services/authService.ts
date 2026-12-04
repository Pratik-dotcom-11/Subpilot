import type { Session, User } from '@supabase/supabase-js'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import { executeService, type ServiceResult } from './base'

export interface SignInCredentials {
  email: string
  password: string
}

export interface SignUpCredentials extends SignInCredentials {
  fullName?: string
}

export const authService = {
  async getSession(): Promise<ServiceResult<Session | null>> {
    if (!supabase) {
      return { data: null, error: null }
    }
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.getSession()
      if (error) throw error
      return data.session
    }, 'Unable to retrieve current session.')
  },

  async signInWithPassword(credentials: SignInCredentials): Promise<ServiceResult<User | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.signInWithPassword({
        email: credentials.email.trim(),
        password: credentials.password,
      })
      if (error) throw error
      return data.user
    }, 'Unable to sign in with those credentials.')
  },

  async signUpWithPassword(credentials: SignUpCredentials): Promise<ServiceResult<User | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.signUp({
        email: credentials.email.trim(),
        password: credentials.password,
        options: {
          data: credentials.fullName ? { full_name: credentials.fullName.trim() } : undefined,
        },
      })
      if (error) throw error
      return data.user
    }, 'Unable to create your account.')
  },

  async signInWithGoogle(): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/overview` : `${env.appUrl}/overview`
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      })
      if (error) throw error
    }, 'Unable to start Google sign-in.')
  },

  async signOut(): Promise<ServiceResult<void>> {
    return executeService(async () => {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    }, 'Unable to sign out cleanly.')
  },
}
