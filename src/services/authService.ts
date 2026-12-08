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

  async isGoogleProviderEnabled(): Promise<boolean> {
    if (!env.supabaseUrl || !env.supabaseAnonKey) return false
    try {
      const res = await fetch(`${env.supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: env.supabaseAnonKey },
      })
      if (!res.ok) return false
      const json = (await res.json()) as { external?: { google?: boolean } }
      return Boolean(json.external?.google)
    } catch {
      return false
    }
  },

  async signInWithGoogle(nextPath = '/overview'): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const googleEnabled = await authService.isGoogleProviderEnabled()
      if (!googleEnabled) {
        throw {
          code: 'GOOGLE_PROVIDER_DISABLED',
          message:
            'Google Sign-In is not enabled in Supabase Authentication yet. Use Email & Password or Gmail OTP below, or enable Google under Supabase Auth -> Providers.',
        }
      }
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
    }, 'Unable to start Google sign-in. Ensure Google OAuth is enabled in Supabase Auth.')
  },

  async connectGmailWithSupabaseOAuth(
    nextPath = '/import?tab=gmail',
    preferLinkIdentity = false,
  ): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const googleEnabled = await authService.isGoogleProviderEnabled()
      if (!googleEnabled) {
        throw {
          code: 'GOOGLE_PROVIDER_DISABLED',
          message:
            'Neither Supabase Edge Function Secrets (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET) nor Supabase Auth Google Provider are configured yet.',
        }
      }
      const safeNext = sanitizeInternalRedirect(nextPath, '/import?tab=gmail')
      const redirectTo = `${getAppOrigin()}/auth/callback?gmail_consent=1&next=${encodeURIComponent(safeNext)}`
      const oauthOptions = {
        scopes: 'https://www.googleapis.com/auth/gmail.readonly',
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
        },
      }

      if (preferLinkIdentity && typeof client.auth.linkIdentity === 'function') {
        const linkRes = await client.auth.linkIdentity({
          provider: 'google',
          options: oauthOptions,
        })
        if (!linkRes.error) return
      }

      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: oauthOptions,
      })
      if (error) throw error
    }, 'Unable to open Google OAuth consent screen. Ensure Google Sign-In is enabled in Supabase Auth.')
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

  async sendGmailOtp(email: string, nextPath = '/overview'): Promise<ServiceResult<void>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const safeNext = sanitizeInternalRedirect(nextPath, '/overview')
      const redirectTo = `${getAppOrigin()}/auth/callback?next=${encodeURIComponent(safeNext)}`
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectTo,
        },
      })
      if (error) throw error
    }, 'Unable to send Gmail verification code.')
  },

  async verifyGmailOtp(params: {
    email: string
    token: string
    type?: 'email' | 'signup'
  }): Promise<ServiceResult<{ user: User | null; session: Session | null }>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.verifyOtp({
        email: params.email.trim(),
        token: params.token.trim(),
        type: params.type ?? 'email',
      })
      if (error) throw error
      return { user: data.user, session: data.session }
    }, 'Invalid or expired verification code.')
  },

  async exchangeCodeForSession(code: string): Promise<ServiceResult<Session | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.exchangeCodeForSession(code)
      if (error) throw error
      return data.session
    }, 'Authentication callback verification failed.')
  },

  async verifyTokenHash(
    tokenHash: string,
    type: 'signup' | 'email' | 'recovery' | 'magiclink',
  ): Promise<ServiceResult<Session | null>> {
    return executeService(async () => {
      const client = requireSupabaseClient()
      const { data, error } = await client.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      })
      if (error) throw error
      return data.session
    }, 'Email verification link is invalid or has expired.')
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
