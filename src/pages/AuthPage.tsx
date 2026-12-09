import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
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
import { isValidEmail, sanitizeInternalRedirect } from '@/utils/validation'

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
    signInWithGoogle,
    signUp,
    resendVerificationEmail,
    requestPasswordReset,
    updatePassword,
    clearError,
  } = useAuth()
  const { notify } = useNotifications()

  const queryMode = searchParams.get('mode')
  const redirectTarget = searchParams.get('redirect')
  const safeRedirect = sanitizeInternalRedirect(redirectTarget, ROUTES.dashboard)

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
  const [resendCooldownSec, setResendCooldownSec] = useState(0)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const [resendingEmail, setResendingEmail] = useState(false)

  useEffect(() => {
    if (resendCooldownSec <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldownSec])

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
        setResendCooldownSec(60)
        switchMode('verify-email')
        notify({
          title: 'Confirmation link sent',
          description: `Open the confirmation link sent to ${email} to finish activating your account.`,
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
    }
  }

  const handleResendVerification = async () => {
    if (!isValidEmail(email)) {
      setValidationError('Enter your email address first so we can resend the confirmation link.')
      return
    }
    if (resendCooldownSec > 0) return
    setResendingEmail(true)
    const ok = await resendVerificationEmail(email)
    setResendingEmail(false)
    if (ok) {
      setResendCooldownSec(60)
      notify({
        title: 'Confirmation email resent',
        description: `A fresh confirmation link was sent to ${email}.`,
        variant: 'success',
      })
    }
  }

  const isEmailNotConfirmedError =
    error?.message.toLowerCase().includes('confirm') ||
    error?.code === 'email_not_confirmed'

  const showMethodSwitcher = mode === 'signin' || mode === 'signup'

  const headerTitle: Record<AuthMode, string> = {
    signin: 'Sign in to Subpilot',
    signup: 'Create your Subpilot account',
    'forgot-password': 'Reset your password',
    'update-password': 'Set a new password',
    'verify-email': 'Confirm your email',
  }

  const headerDesc: Record<AuthMode, string> = {
    signin: 'Sign in using your email and password or Google.',
    signup: 'Create your Subpilot workspace account in seconds.',
    'forgot-password': 'Enter your email address and we will send a recovery link.',
    'update-password': 'Choose a strong password of at least 8 characters.',
    'verify-email': 'Open the confirmation link sent to your inbox, then continue into Subpilot.',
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
                message="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in .env.local or your Vercel project environment variables to connect your Subpilot Supabase backend."
              />
            )}

            {showMethodSwitcher && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2.5 border-border bg-background/70 hover:bg-secondary/70"
                  isLoading={isLoading}
                  disabled={!isConfigured}
                  onClick={() => {
                    clearError()
                    setValidationError(null)
                    void signInWithGoogle(safeRedirect)
                  }}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </Button>
                <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                  Sign in quickly with Google, or use your email and password below.
                </p>

                <div className="relative flex items-center py-0.5">
                  <div className="h-px flex-1 bg-border" />
                  <span className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Or continue with email
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              </>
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
                      disabled={resendCooldownSec > 0}
                      onClick={() => void handleResendVerification()}
                    >
                      {resendCooldownSec > 0
                        ? `Resend confirmation in ${resendCooldownSec}s`
                        : 'Resend confirmation email'}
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
                    Check your inbox
                  </p>
                  <p className="font-ui text-xs text-muted-foreground">
                    Open the confirmation link sent to{' '}
                    <span className="font-semibold text-foreground">{email}</span>, then sign in
                    directly below.
                  </p>
                </div>

                {password.length >= 8 && (
                  <Button
                    type="button"
                    className="w-full"
                    isLoading={isLoading}
                    onClick={async () => {
                      clearError()
                      const ok = await signIn({ email, password })
                      if (ok) {
                        notify({
                          title: 'Email confirmed',
                          description: 'Signed in to your Subpilot workspace.',
                          variant: 'success',
                        })
                      }
                    }}
                  >
                    I clicked the confirmation link — Sign in
                  </Button>
                )}

                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={resendingEmail}
                    disabled={resendCooldownSec > 0}
                    onClick={() => void handleResendVerification()}
                  >
                    {resendCooldownSec > 0
                      ? `Resend available in ${resendCooldownSec}s`
                      : 'Resend confirmation email'}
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
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </AuthLayout>
  )
}
