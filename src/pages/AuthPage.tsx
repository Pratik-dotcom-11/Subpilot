import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, KeyRound, Mail, MailCheck, ShieldCheck } from 'lucide-react'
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
import { cn } from '@/lib/utils'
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
    sendGmailOtp,
    verifyGmailOtp,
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
        : queryMode === 'gmail-otp'
          ? 'gmail-otp'
          : queryMode === 'forgot-password'
            ? 'forgot-password'
            : 'signin'

  const [mode, setMode] = useState<AuthMode>(resolvedInitialMode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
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
    setOtpCode('')
    if (nextMode !== 'gmail-otp') {
      setOtpSent(false)
    }
    setMode(nextMode)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearError()
    setValidationError(null)

    if (mode === 'gmail-otp') {
      if (!isValidEmail(email)) {
        setValidationError('Enter a valid Gmail address.')
        return
      }
      if (!otpSent) {
        const ok = await sendGmailOtp(email, safeRedirect)
        if (ok) {
          setOtpSent(true)
          setResendCooldownSec(60)
          notify({
            title: 'Gmail verification code sent',
            description: `Check ${email} for your 6-digit code or sign-in link.`,
            variant: 'info',
          })
        }
        return
      }
      const cleanToken = otpCode.trim()
      if (!/^\d{6,8}$/.test(cleanToken)) {
        setValidationError('Enter the verification code sent to your Gmail.')
        return
      }
      const verified = await verifyGmailOtp({ email, token: cleanToken, type: 'email' })
      if (verified) {
        notify({
          title: 'Signed in with Gmail',
          description: 'Welcome to your Subpilot workspace.',
          variant: 'success',
        })
      }
      return
    }

    if (mode === 'forgot-password') {
      if (!isValidEmail(email)) {
        setValidationError('Enter a valid Gmail address.')
        return
      }
      const ok = await requestPasswordReset(email)
      if (ok) {
        setResetEmailSent(true)
        notify({
          title: 'Reset email sent',
          description: 'Check your Gmail inbox for your Subpilot password recovery link.',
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
      setValidationError('Enter a valid Gmail address.')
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
          title: 'Verification sent to your Gmail',
          description: `Confirm ${email} using the verification code or link sent to your inbox.`,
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

  const handleVerifySignupCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearError()
    setValidationError(null)
    const cleanToken = otpCode.trim()
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setValidationError('Enter the verification code sent to your Gmail.')
      return
    }
    const verified = await verifyGmailOtp({ email, token: cleanToken, type: 'signup' })
    if (verified) {
      notify({
        title: 'Gmail verified',
        description: 'Your Subpilot account is now active.',
        variant: 'success',
      })
    }
  }

  const handleResendVerification = async () => {
    if (!isValidEmail(email)) {
      setValidationError('Enter your Gmail address first so we can resend verification.')
      return
    }
    if (resendCooldownSec > 0) return
    setResendingEmail(true)
    const ok = await resendVerificationEmail(email)
    setResendingEmail(false)
    if (ok) {
      setResendCooldownSec(60)
      notify({
        title: 'Verification email resent',
        description: `A fresh confirmation link & code was sent to ${email}.`,
        variant: 'success',
      })
    }
  }

  const handleSwitchToGmailOtpFromError = async () => {
    if (!isValidEmail(email)) {
      switchMode('gmail-otp')
      return
    }
    clearError()
    setValidationError(null)
    setMode('gmail-otp')
    const ok = await sendGmailOtp(email, safeRedirect)
    if (ok) {
      setOtpSent(true)
      setResendCooldownSec(60)
      notify({
        title: 'Gmail verification code sent',
        description: `Enter the code sent to ${email} to sign in immediately.`,
        variant: 'info',
      })
    }
  }

  const isEmailNotConfirmedError =
    error?.message.toLowerCase().includes('confirm') ||
    error?.code === 'email_not_confirmed'

  const showMethodSwitcher = mode === 'signin' || mode === 'signup' || mode === 'gmail-otp'

  const headerTitle: Record<AuthMode, string> = {
    signin: 'Sign in with Gmail',
    signup: 'Create your Subpilot account',
    'gmail-otp': 'Continue with Gmail code',
    'forgot-password': 'Reset your password',
    'update-password': 'Set a new password',
    'verify-email': 'Verify your Gmail',
  }

  const headerDesc: Record<AuthMode, string> = {
    signin: 'Sign in using your Gmail address and password.',
    signup: 'Any user can sign up with their own Gmail address in seconds.',
    'gmail-otp': 'Sign up or sign in with a verification link or code sent to your Gmail.',
    'forgot-password': 'Enter your Gmail address and we will send a recovery link.',
    'update-password': 'Choose a strong password of at least 8 characters.',
    'verify-email': 'Click the link or enter the verification code sent to your Gmail inbox.',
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
                  Google Sign-In authenticates your identity only — Gmail inbox scanning requires a separate read-only consent inside your workspace.
                </p>

                <div className="relative flex items-center py-0.5">
                  <div className="h-px flex-1 bg-border" />
                  <span className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Or use Gmail directly
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <div
                  role="tablist"
                  aria-label="Gmail authentication method"
                  className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/60 p-1"
                >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin' || mode === 'signup'}
                  onClick={() => switchMode(mode === 'signup' ? 'signup' : 'signin')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                    mode === 'signin' || mode === 'signup'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gmail &amp; Password</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'gmail-otp'}
                  onClick={() => switchMode('gmail-otp')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                    mode === 'gmail-otp'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gmail One-Time Code</span>
                </button>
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
                    <div className="grid gap-2 sm:grid-cols-2">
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
                          ? `Resend in ${resendCooldownSec}s`
                          : 'Resend verification email'}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => void handleSwitchToGmailOtpFromError()}
                      >
                        Sign in via Gmail code
                      </Button>
                    </div>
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
                    Check your Gmail inbox
                  </p>
                  <p className="font-ui text-xs text-muted-foreground">
                    Open the email sent to{' '}
                    <span className="font-semibold text-foreground">{email}</span> and click{' '}
                    <strong className="text-foreground">Confirm email address</strong>—or enter the
                    6-digit code below if included in your email.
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
                          title: 'Gmail confirmed',
                          description: 'Signed in to your Subpilot workspace.',
                          variant: 'success',
                        })
                      }
                    }}
                  >
                    I clicked the link in Gmail — Sign in
                  </Button>
                )}

                <form onSubmit={(event) => void handleVerifySignupCode(event)} className="space-y-3 text-left">
                  <FormField
                    label="Verification Code (if shown in email)"
                    inputMode="numeric"
                    placeholder="Enter 6-digit code from Gmail"
                    value={otpCode}
                    onChange={(event) => setOtpCode(event.target.value)}
                    error={validationError ?? undefined}
                  />
                  <Button type="submit" variant={password.length >= 8 ? 'secondary' : 'default'} className="w-full" isLoading={isLoading}>
                    Verify Code &amp; Continue
                  </Button>
                </form>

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
                      : 'Resend verification email'}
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
                      Check your Gmail inbox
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
                        label="Gmail / Email"
                        type="email"
                        required
                        placeholder="you@gmail.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        disabled={mode === 'gmail-otp' && otpSent}
                      />
                    )}

                    {mode === 'gmail-otp' && otpSent && (
                      <div className="space-y-2">
                        <FormField
                          label="Gmail Verification Code"
                          inputMode="numeric"
                          required
                          placeholder="6-digit code from Gmail"
                          value={otpCode}
                          onChange={(event) => setOtpCode(event.target.value)}
                          error={validationError ?? undefined}
                        />
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <button
                            type="button"
                            onClick={() => {
                              setOtpSent(false)
                              setOtpCode('')
                              setValidationError(null)
                            }}
                            className="hover:text-foreground hover:underline"
                          >
                            Use a different Gmail
                          </button>
                          <button
                            type="button"
                            disabled={resendCooldownSec > 0 || isLoading}
                            onClick={() => {
                              void sendGmailOtp(email, safeRedirect).then((ok) => {
                                if (ok) setResendCooldownSec(60)
                              })
                            }}
                            className="text-primary hover:underline disabled:opacity-50"
                          >
                            {resendCooldownSec > 0
                              ? `Resend code in ${resendCooldownSec}s`
                              : 'Resend code'}
                          </button>
                        </div>
                      </div>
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

                    {(mode === 'forgot-password' || (mode === 'gmail-otp' && !otpSent)) &&
                      validationError && (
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
                          : mode === 'gmail-otp'
                            ? otpSent
                              ? 'Verify & Sign in'
                              : 'Send Gmail code'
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

                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('gmail-otp')}
                      className="hover:text-foreground hover:underline"
                    >
                      Sign in without password →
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
