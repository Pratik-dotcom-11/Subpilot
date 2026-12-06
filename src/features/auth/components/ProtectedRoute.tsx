import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { FullPageLoader } from '@/components/common'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/lib/constants'

interface ProtectedRouteProps {
  children: ReactNode
  requireOnboarded?: boolean
}

/**
 * Guards private workspace routes when Supabase Auth is configured.
 * Handles session restoration, expired/signed-out redirects, and first-login onboarding enforcement.
 */
export function ProtectedRoute({
  children,
  requireOnboarded = true,
}: ProtectedRouteProps) {
  const { user, isLoading, profileLoading, needsOnboarding, isConfigured } = useAuth()
  const location = useLocation()

  if (!isConfigured) {
    const redirectTarget = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={`${ROUTES.auth}?redirect=${encodeURIComponent(redirectTarget)}`}
        replace
      />
    )
  }

  if (isLoading || profileLoading) {
    return <FullPageLoader label="Verifying Subpilot session..." />
  }

  if (!user) {
    const redirectTarget = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={`${ROUTES.auth}?redirect=${encodeURIComponent(redirectTarget)}`}
        replace
      />
    )
  }

  if (requireOnboarded && needsOnboarding && location.pathname !== ROUTES.onboarding) {
    return <Navigate to={ROUTES.onboarding} replace />
  }

  return <>{children}</>
}
