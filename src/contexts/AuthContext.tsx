import type { Session, User } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import { authService, type SignInCredentials, type SignUpCredentials } from '@/services/authService'
import type { AppErrorShape } from '@/types'
import { AuthContext, type AuthContextValue } from './context-instances'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase))
  const [error, setError] = useState<AppErrorShape | null>(null)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let isMounted = true

    void authService.getSession().then((result) => {
      if (!isMounted) return
      if (result.error) {
        setError(result.error)
      } else {
        setSession(result.data)
        setUser(result.data?.user ?? null)
      }
      setIsLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (credentials: SignInCredentials): Promise<boolean> => {
    setError(null)
    setIsLoading(true)
    const result = await authService.signInWithPassword(credentials)
    setIsLoading(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }, [])

  const signUp = useCallback(async (credentials: SignUpCredentials): Promise<boolean> => {
    setError(null)
    setIsLoading(true)
    const result = await authService.signUpWithPassword(credentials)
    setIsLoading(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }, [])

  const signInWithGoogle = useCallback(async () => {
    setError(null)
    const result = await authService.signInWithGoogle()
    if (result.error) {
      setError(result.error)
    }
  }, [])

  const signOut = useCallback(async () => {
    setError(null)
    const result = await authService.signOut()
    if (result.error) {
      setError(result.error)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isLoading,
      isConfigured: env.isSupabaseConfigured,
      error,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      clearError,
    }),
    [user, session, isLoading, error, signIn, signUp, signInWithGoogle, signOut, clearError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
