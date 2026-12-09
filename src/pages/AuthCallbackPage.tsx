import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ErrorState, Spinner } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ROUTES } from '@/lib/constants'
import { authService } from '@/services/authService'
import { sanitizeInternalRedirect } from '@/utils/validation'

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { notify } = useNotifications()
  const {
    user,
    isLoading,
    profileLoading,
    needsOnboarding,
    isRecoveryMode,
    isConfigured,
    refreshOnboardingStatus,
  } = useAuth()

  const exchangedRef = useRef(false)
  const [callbackError, setCallbackError] = useState<string | null>(() => {
    const queryErr = searchParams.get('error_description') || searchParams.get('error')
    if (queryErr) return queryErr
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1))
      return hashParams.get('error_description') || hashParams.get('error')
    }
    return null
  })
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const callbackType = searchParams.get('type')
  const nextPath = searchParams.get('next')

  const [exchanging, setExchanging] = useState(() => Boolean(code || tokenHash))

  useEffect(() => {
    if (!isConfigured || callbackError || exchangedRef.current) {
      return
    }
    if (!code && !tokenHash) {
      return
    }
    exchangedRef.current = true

    if (code) {
      void authService.exchangeCodeForSession(code).then(async (res) => {
        if (res.error) {
          setCallbackError(res.error.message)
          setExchanging(false)
          return
        }
        await refreshOnboardingStatus()
        setExchanging(false)
      })
      return
    }

    if (tokenHash) {
      const otpType =
        callbackType === 'recovery' || callbackType === 'signup' || callbackType === 'magiclink'
          ? callbackType
          : 'email'
      void authService.verifyTokenHash(tokenHash, otpType).then(async (res) => {
        if (res.error) {
          setCallbackError(res.error.message)
        } else {
          await refreshOnboardingStatus()
        }
        setExchanging(false)
      })
    }
  }, [callbackError, callbackType, code, isConfigured, refreshOnboardingStatus, tokenHash])

  useEffect(() => {
    if (!isConfigured || callbackError || exchanging || isLoading || profileLoading) {
      return
    }

    if (callbackType === 'recovery' || isRecoveryMode) {
      navigate(`${ROUTES.auth}?mode=update-password`, { replace: true })
      return
    }

    if (user) {
      if (needsOnboarding) {
        navigate(ROUTES.onboarding, { replace: true })
        return
      }
      const target = sanitizeInternalRedirect(nextPath, ROUTES.dashboard)
      notify({
        title: 'Signed in',
        description: 'Welcome to your Subpilot workspace.',
        variant: 'success',
      })
      navigate(target, { replace: true })
      return
    }

    // No active session and no auth parameters returned — send back cleanly to /auth
    if (!code && !tokenHash) {
      navigate(ROUTES.auth, { replace: true })
    }
  }, [
    callbackError,
    callbackType,
    code,
    exchanging,
    isConfigured,
    isLoading,
    isRecoveryMode,
    navigate,
    needsOnboarding,
    nextPath,
    notify,
    profileLoading,
    tokenHash,
    user,
  ])

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>
            {callbackError ? 'Authentication could not complete' : 'Completing sign-in...'}
          </CardTitle>
          <CardDescription>
            {callbackError
              ? 'Please retry signing in or request a fresh verification link.'
              : 'Verifying your Supabase Auth session and workspace profile.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {callbackError ? (
            <>
              <ErrorState title="Callback Error" message={callbackError} />
              <Button className="w-full" onClick={() => navigate(ROUTES.auth, { replace: true })}>
                Return to Sign In
              </Button>
            </>
          ) : (
            <div className="flex items-center justify-center gap-3 py-8 text-sm text-muted-foreground">
              <Spinner />
              <span>Securing workspace session...</span>
            </div>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
