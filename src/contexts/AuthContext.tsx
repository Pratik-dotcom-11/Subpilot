import type { Session, User } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import {
  authService,
  type SignInCredentials,
  type SignUpCredentials,
  type SignUpOutcome,
} from '@/services/authService'
import { intelligenceService } from '@/services/intelligenceService'
import type { AppErrorShape } from '@/types'
import {
  AuthContext,
  type AuthContextValue,
  type OnboardingPayload,
} from './context-instances'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase))
  const [profileLoading, setProfileLoading] = useState<boolean>(Boolean(supabase))
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false)
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false)
  const [error, setError] = useState<AppErrorShape | null>(null)

  const resolveOnboardingForUser = useCallback(async (nextUser: User | null): Promise<boolean> => {
    if (!nextUser) {
      setNeedsOnboarding(false)
      setProfileLoading(false)
      return false
    }
    setProfileLoading(true)
    const completed = await intelligenceService.getOnboardingStatus(nextUser.id)
    const pending = !completed
    setNeedsOnboarding(pending)
    setProfileLoading(false)
    return pending
  }, [])

  useEffect(() => {
    if (!supabase) {
      return
    }

    let isMounted = true

    void authService.getSession().then(async (result) => {
      if (!isMounted) return
      if (result.error) {
        setError(result.error)
        setIsLoading(false)
        setProfileLoading(false)
        return
      }
      const restoredSession = result.data
      setSession(restoredSession)
      setUser(restoredSession?.user ?? null)
      setIsLoading(false)
      await resolveOnboardingForUser(restoredSession?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true)
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false)
        setNeedsOnboarding(false)
        setProfileLoading(false)
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void resolveOnboardingForUser(nextSession?.user ?? null)
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [resolveOnboardingForUser])

  const signIn = useCallback(
    async (credentials: SignInCredentials): Promise<boolean> => {
      setError(null)
      setIsLoading(true)
      const result = await authService.signInWithPassword(credentials)
      setIsLoading(false)
      if (result.error) {
        setError(result.error)
        return false
      }
      setSession(result.data?.session ?? null)
      setUser(result.data?.user ?? null)
      await resolveOnboardingForUser(result.data?.user ?? null)
      return true
    },
    [resolveOnboardingForUser],
  )

  const signUp = useCallback(
    async (credentials: SignUpCredentials): Promise<SignUpOutcome | null> => {
      setError(null)
      setIsLoading(true)
      const result = await authService.signUpWithPassword(credentials)
      setIsLoading(false)
      if (result.error || !result.data) {
        setError(
          result.error ?? { code: 'SIGNUP_FAILED', message: 'Unable to create your account.' },
        )
        return null
      }
      if (result.data.session) {
        setSession(result.data.session)
        setUser(result.data.user)
        await resolveOnboardingForUser(result.data.user)
      }
      return result.data
    },
    [resolveOnboardingForUser],
  )

  const signInWithGoogle = useCallback(async (nextPath = '/overview') => {
    setError(null)
    const result = await authService.signInWithGoogle(nextPath)
    if (result.error) {
      setError(result.error)
    }
  }, [])

  const resendVerificationEmail = useCallback(async (email: string): Promise<boolean> => {
    setError(null)
    setIsLoading(true)
    const result = await authService.resendVerificationEmail(email)
    setIsLoading(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }, [])

  const requestPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setError(null)
    setIsLoading(true)
    const result = await authService.requestPasswordReset(email)
    setIsLoading(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }, [])

  const updatePassword = useCallback(async (newPassword: string): Promise<boolean> => {
    setError(null)
    setIsLoading(true)
    const result = await authService.updatePassword(newPassword)
    setIsLoading(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    setIsRecoveryMode(false)
    return true
  }, [])

  const completeOnboarding = useCallback(
    async (payload: OnboardingPayload): Promise<boolean> => {
      setError(null)
      const result = await intelligenceService.completeOnboarding(user?.id ?? null, {
        email: user?.email ?? '',
        ...payload,
      })
      if (result.error) {
        setError(result.error)
        return false
      }
      setNeedsOnboarding(false)
      return true
    },
    [user?.email, user?.id],
  )

  const refreshOnboardingStatus = useCallback(async (): Promise<boolean> => {
    return resolveOnboardingForUser(user)
  }, [resolveOnboardingForUser, user])

  const signOut = useCallback(async () => {
    setError(null)
    const result = await authService.signOut()
    if (result.error) {
      setError(result.error)
      return
    }
    setSession(null)
    setUser(null)
    setIsRecoveryMode(false)
    setNeedsOnboarding(false)
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isLoading,
      profileLoading,
      needsOnboarding,
      isRecoveryMode,
      isConfigured: env.isSupabaseConfigured,
      error,
      signIn,
      signUp,
      signInWithGoogle,
      resendVerificationEmail,
      requestPasswordReset,
      updatePassword,
      completeOnboarding,
      refreshOnboardingStatus,
      signOut,
      clearError,
    }),
    [
      user,
      session,
      isLoading,
      profileLoading,
      needsOnboarding,
      isRecoveryMode,
      error,
      signIn,
      signUp,
      signInWithGoogle,
      resendVerificationEmail,
      requestPasswordReset,
      updatePassword,
      completeOnboarding,
      refreshOnboardingStatus,
      signOut,
      clearError,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
