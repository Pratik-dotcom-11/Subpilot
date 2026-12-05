import type { Session, User } from '@supabase/supabase-js'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import { sanitizeInternalRedirect } from '@/utils/validation'
import { executeService, type ServiceResult } from './base'

export interface SignInCredentials {
  email: string
  password: string
}

export interface SignUpCredentials extends SignInCredentials {
  fullName?: string
}

export interface SignUpOutcome {
  user: User | null
  session: Session | null
  needsEmailVerification: boolean
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }
  return env.appUrl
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

  async signInWithPassword(
    credentials: SignInCredentials,
  ): Promise<ServiceResult<{ user: User | null; session: Session | null }>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.signInWithPassword({
        email: credentials.email.trim(),
        password: credentials.password,
      })
      if (error) throw error
      return { user: data.user, session: data.session }
    }, 'Unable to sign in with those credentials.')
  },

  async signUpWithPassword(
    credentials: SignUpCredentials,
  ): Promise<ServiceResult<SignUpOutcome>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const redirectTo = `${getAppOrigin()}/auth/callback`
      const { data, error } = await client.auth.signUp({
        email: credentials.email.trim(),
        password: credentials.password,
        options: {
          emailRedirectTo: redirectTo,
          data: credentials.fullName ? { full_name: credentials.fullName.trim() } : undefined,
        },
      })
      if (error) throw error
      const needsEmailVerification = Boolean(data.user && !data.session)
      return {
        user: data.user,
        session: data.session,
        needsEmailVerification,
      }
    }, 'Unable to create your account.')
  },

  async signInWithGoogle(nextPath = '/overview'): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeNext = sanitizeInternalRedirect(nextPath, '/overview')
      const redirectTo = `${getAppOrigin()}/auth/callback?next=${encodeURIComponent(safeNext)}`
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      })
      if (error) throw error
    }, 'Unable to start Google sign-in.')
  },

  async exchangeCodeForSession(code: string): Promise<ServiceResult<Session | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.exchangeCodeForSession(code)
      if (error) throw error
      return data.session
    }, 'Authentication callback verification failed.')
  },

  async resendVerificationEmail(email: string): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const redirectTo = `${getAppOrigin()}/auth/callback`
      const { error } = await client.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      })
      if (error) throw error
    }, 'Unable to resend verification email.')
  },

  async requestPasswordReset(email: string): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const redirectTo = `${getAppOrigin()}/auth/callback?type=recovery`
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      })
      if (error) throw error
    }, 'Unable to send password reset email.')
  },

  async updatePassword(newPassword: string): Promise<ServiceResult<User | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.updateUser({ password: newPassword })
      if (error) throw error
      return data.user
    }, 'Unable to update password.')
  },

  async signOut(scope: 'local' | 'global' = 'local'): Promise<ServiceResult<void>> {
    return executeService(async () => {
      if (!supabase) return
      const { error } = await supabase.auth.signOut({ scope })
      if (error) throw error
    }, 'Unable to sign out cleanly.')
  },
}
