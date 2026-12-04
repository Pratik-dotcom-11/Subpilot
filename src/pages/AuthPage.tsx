import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING, popIn } from '@/animations'
import { ErrorState, FormField, FullPageLoader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AuthMode } from '@/features/auth'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ROUTES } from '@/lib/constants'
import { isValidEmail } from '@/utils/validation'

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  )
}

export function AuthPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const prefersReduced = useReducedMotion()
  const {
    user,
    isLoading,
    profileLoading,
    needsOnboarding,
    isRecoveryMode,
    isConfigured,
    error,
    signIn,
    signUp,
    signInWithGoogle,
    resendVerificationEmail,
    requestPasswordReset,
    updatePassword,
    clearError,
  } = useAuth()
  const { notify } = useNotifications()

  const queryMode = searchParams.get('mode')
  const redirectTarget = searchParams.get('redirect')
  const safeRedirect =
    redirectTarget && redirectTarget.startsWith('/') ? redirectTarget : ROUTES.dashboard

  const resolvedInitialMode: AuthMode =
    isRecoveryMode || queryMode === 'update-password'
      ? 'update-password'
      : queryMode === 'signup'
        ? 'signup'
        : queryMode === 'forgot-password'
          ? 'forgot-password'
          : 'signin'

  const [mode, setMode] = useState<AuthMode>(resolvedInitialMode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const [resendingEmail, setResendingEmail] = useState(false)

  if (isConfigured && (isLoading || profileLoading)) {
    return <FullPageLoader label="Checking session..." />
  }

  // Already signed-in user (except when updating password from recovery)
  if (isConfigured && user && mode !== 'update-password' && !isRecoveryMode) {
    return (
      <Navigate
        to={needsOnboarding ? ROUTES.onboarding : safeRedirect}
        replace
      />
    )
  }

  const switchMode = (nextMode: AuthMode) => {
    clearError()
    setValidationError(null)
    setResetEmailSent(false)
    setMode(nextMode)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearError()
    setValidationError(null)

    if (mode === 'forgot-password') {
      if (!isValidEmail(email)) {
        setValidationError('Enter a valid email address.')
        return
      }
      const ok = await requestPasswordReset(email)
      if (ok) {
        setResetEmailSent(true)
        notify({
          title: 'Reset email sent',
          description: 'Check your inbox for your Subpilot password recovery link.',
          variant: 'info',
        })
      }
      return
    }

    if (mode === 'update-password') {
      if (password.length < 8) {
        setValidationError('New password must be at least 8 characters.')
        return
      }
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match.')
        return
      }
      const ok = await updatePassword(password)
      if (ok) {
        notify({
          title: 'Password updated',
          description: 'Your Subpilot password has been updated cleanly.',
          variant: 'success',
        })
        navigate(needsOnboarding ? ROUTES.onboarding : ROUTES.dashboard, { replace: true })
      }
      return
    }

    if (!isValidEmail(email)) {
      setValidationError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters.')
      return
    }

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match.')
        return
      }
      const outcome = await signUp({ email, password, fullName })
      if (!outcome) return

      if (outcome.needsEmailVerification) {
        switchMode('verify-email')
        notify({
          title: 'Verification email sent',
          description: `Confirm your email address (${email}) to finish creating your account.`,
          variant: 'info',
        })
      } else {
        notify({
          title: 'Account created',
          description: 'Let us personalize your Subpilot workspace.',
          variant: 'success',
        })
        navigate(ROUTES.onboarding, { replace: true })
      }
      return
    }

    const success = await signIn({ email, password })
    if (success) {
      notify({
        title: 'Welcome back',
        description: 'Signed in to your Subpilot workspace.',
        variant: 'success',
      })
      navigate(safeRedirect, { replace: true })
    }
  }

  const handleResendVerification = async () => {
    if (!isValidEmail(email)) {
      setValidationError('Enter your email address first so we can resend verification.')
      return
    }
    setResendingEmail(true)
    const ok = await resendVerificationEmail(email)
    setResendingEmail(false)
    if (ok) {
      notify({
        title: 'Verification email resent',
        description: `A fresh confirmation link was sent to ${email}.`,
        variant: 'success',
      })
    }
  }

  const isEmailNotConfirmedError =
    error?.message.toLowerCase().includes('confirm') ||
    error?.code === 'email_not_confirmed'

  const headerTitle: Record<AuthMode, string> = {
    signin: 'Sign in to Subpilot',
    signup: 'Create your account',
    'forgot-password': 'Reset your password',
    'update-password': 'Set a new password',
    'verify-email': 'Verify your email',
  }

  const headerDesc: Record<AuthMode, string> = {
    signin: 'Access your personal subscription intelligence workspace.',
    signup: 'Track recurring expenses, renewals, and value scores in one place.',
    'forgot-password': 'Enter your account email and we will send a recovery link.',
    'update-password': 'Choose a strong password of at least 8 characters.',
    'verify-email': 'Confirm your email address to activate your Subpilot account.',
  }

  return (
    <AuthLayout>
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut }}
      >
        <Card className="shadow-lg">
          <CardHeader>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeOut }}
              >
                <CardTitle className="font-heading text-base font-bold">
                  {headerTitle[mode]}
                </CardTitle>
                <CardDescription className="font-ui mt-1.5">
                  {headerDesc[mode]}
                </CardDescription>
              </motion.div>
            </AnimatePresence>
          </CardHeader>

          <CardContent className="space-y-4">
            {!isConfigured && (
              <ErrorState
                title="Supabase Auth unavailable"
                message="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local to enable Google OAuth, email signup, verification, and cloud session sync. You can still test the local workspace."
              />
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={prefersReduced ? false : 'hidden'}
                  animate="visible"
                  exit="exit"
                  variants={popIn}
                  className="space-y-2"
                >
                  <ErrorState
                    title="Authentication error"
                    message={error.message}
                    code={error.code}
                  />
                  {isEmailNotConfirmedError && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      isLoading={resendingEmail}
                      onClick={() => void handleResendVerification()}
                    >
                      Resend verification email
                    </Button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {mode === 'verify-email' ? (
              <div className="space-y-4 rounded-xl border border-border bg-surface-elevated/50 p-4 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/12 text-primary">
                  <MailCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="font-heading text-sm font-semibold text-foreground">
                    Confirmation link sent
                  </p>
                  <p className="font-ui text-xs text-muted-foreground">
                    We sent an activation link to{' '}
                    <span className="font-semibold text-foreground">{email}</span>. Click it to
                    verify your email and begin onboarding.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={resendingEmail}
                    onClick={() => void handleResendVerification()}
                  >
                    Resend verification email
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => switchMode('signin')}
                  >
                    Back to sign in
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {(mode === 'signin' || mode === 'signup') && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full gap-2.5 bg-background font-medium"
                      disabled={!isConfigured || isLoading}
                      onClick={() => void signInWithGoogle(safeRedirect)}
                    >
                      <GoogleMark />
                      <span>Continue with Google</span>
                    </Button>

                    <div className="relative flex items-center py-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <span className="flex-1 border-t border-border" />
                      <span className="px-3">or email</span>
                      <span className="flex-1 border-t border-border" />
                    </div>
                  </>
                )}

                {mode === 'forgot-password' && resetEmailSent ? (
                  <div className="space-y-3 rounded-xl border border-success/30 bg-success/[0.06] p-4 text-center">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-success" aria-hidden="true" />
                    <p className="font-heading text-sm font-semibold text-foreground">
                      Check your inbox
                    </p>
                    <p className="font-ui text-xs text-muted-foreground">
                      If an account exists for <span className="font-medium text-foreground">{email}</span>,
                      we sent instructions to reset your password.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => switchMode('signin')}
                    >
                      Return to sign in
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => void handleSubmit(event)}
                    className="space-y-4"
                    noValidate
                  >
                    <AnimatePresence initial={false}>
                      {mode === 'signup' && (
                        <motion.div
                          initial={prefersReduced ? false : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                          transition={{
                            duration: ANIMATION_TIMING.dropdown,
                            ease: ANIMATION_EASING.easeOut,
                          }}
                          className="overflow-hidden"
                        >
                          <FormField
                            label="Full name"
                            placeholder="Alex Morgan"
                            value={fullName}
                            onChange={(event) => setFullName(event.target.value)}
                            autoComplete="name"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {mode !== 'update-password' && (
                      <FormField
                        label="Email"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                      />
                    )}

                    {(mode === 'signin' || mode === 'signup' || mode === 'update-password') && (
                      <div className="space-y-1.5">
                        <FormField
                          label={mode === 'update-password' ? 'New Password' : 'Password'}
                          type="password"
                          required
                          placeholder="Minimum 8 characters"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                          error={
                            mode === 'signin' ? (validationError ?? undefined) : undefined
                          }
                        />
                        {mode === 'signin' && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => switchMode('forgot-password')}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary hover:underline"
                            >
                              <KeyRound className="h-3 w-3" aria-hidden="true" />
                              Forgot password?
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {(mode === 'signup' || mode === 'update-password') && (
                      <FormField
                        label="Confirm Password"
                        type="password"
                        required
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        autoComplete="new-password"
                        error={validationError ?? undefined}
                      />
                    )}

                    {mode === 'forgot-password' && validationError && (
                      <p className="text-xs font-medium text-destructive">{validationError}</p>
                    )}

                    <Button
                      type="submit"
                      className="w-full"
                      isLoading={isLoading}
                      disabled={!isConfigured}
                    >
                      {mode === 'signin'
                        ? 'Sign in'
                        : mode === 'signup'
                          ? 'Create account'
                          : mode === 'forgot-password'
                            ? 'Send reset link'
                            : 'Update password'}
                    </Button>
                  </form>
                )}

                <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                  {mode === 'signin' ? (
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-medium text-primary hover:underline"
                    >
                      Need an account? Sign up
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-medium text-primary hover:underline"
                    >
                      Back to sign in
                    </button>
                  )}

                  {!isConfigured && (
                    <button
                      type="button"
                      onClick={() => navigate(ROUTES.dashboard)}
                      className="hover:text-foreground hover:underline"
                    >
                      Open local workspace →
                    </button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </AuthLayout>
  )
}
