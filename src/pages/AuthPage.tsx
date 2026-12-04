import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING, popIn } from '@/animations'
import { ErrorState, FormField } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AuthMode } from '@/features/auth'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ROUTES } from '@/lib/constants'
import { isValidEmail } from '@/utils/validation'

export function AuthPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const prefersReduced = useReducedMotion()
  const { signIn, signUp, signInWithGoogle, isLoading, isConfigured, error, clearError } = useAuth()
  const { notify } = useNotifications()

  const initialMode: AuthMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin'
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearError()
    setValidationError(null)

    if (!isValidEmail(email)) {
      setValidationError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters.')
      return
    }

    const success =
      mode === 'signin'
        ? await signIn({ email, password })
        : await signUp({ email, password, fullName })

    if (success) {
      notify({
        title: mode === 'signin' ? 'Welcome back' : 'Account created',
        description:
          mode === 'signin'
            ? 'Signed in to your Subpilot workspace.'
            : 'Check your email to confirm your account if verification is enabled.',
        variant: 'success',
      })
      navigate(ROUTES.dashboard)
    }
  }

  return (
    <AuthLayout>
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut }}
      >
        <Card>
          <CardHeader>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeOut }}
              >
                <CardTitle>
                  {mode === 'signin' ? 'Sign in to Subpilot' : 'Create your account'}
                </CardTitle>
                <CardDescription className="mt-1.5">
                  {mode === 'signin'
                    ? 'Access your personal subscription intelligence workspace.'
                    : 'Start tracking recurring spend with Supabase Auth.'}
                </CardDescription>
              </motion.div>
            </AnimatePresence>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isConfigured && (
              <ErrorState
                title="Supabase Auth unavailable"
                message="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local to enable cloud authentication. You can still use the workspace locally from Overview."
              />
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={prefersReduced ? false : 'hidden'}
                  animate="visible"
                  exit="exit"
                  variants={popIn}
                >
                  <ErrorState
                    title="Authentication error"
                    message={error.message}
                    code={error.code}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!isConfigured || isLoading}
              onClick={() => void signInWithGoogle()}
            >
              Continue with Google
            </Button>

            <div className="relative flex items-center py-1 text-[11px] uppercase tracking-wider text-muted-foreground">
              <span className="flex-1 border-t border-border" />
              <span className="px-3">or email</span>
              <span className="flex-1 border-t border-border" />
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
              <AnimatePresence initial={false}>
                {mode === 'signup' && (
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: ANIMATION_TIMING.dropdown, ease: ANIMATION_EASING.easeOut }}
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
              <FormField
                label="Email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
              <FormField
                label="Password"
                type="password"
                required
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                error={validationError ?? undefined}
              />

              <Button type="submit" className="w-full" isLoading={isLoading} disabled={!isConfigured}>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </Button>
            </form>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={() => {
                    clearError()
                    setValidationError(null)
                    setMode('signup')
                  }}
                  className="font-medium text-primary hover:underline"
                >
                  Need an account? Sign up
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    clearError()
                    setValidationError(null)
                    setMode('signin')
                  }}
                  className="font-medium text-primary hover:underline"
                >
                  Already have an account? Sign in
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate(ROUTES.dashboard)}
                className="hover:text-foreground hover:underline"
              >
                Open workspace →
              </button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </AuthLayout>
  )
}
