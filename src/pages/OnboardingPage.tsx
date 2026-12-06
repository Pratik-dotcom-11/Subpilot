import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BellRing, CheckCircle2, Globe2, MailCheck, ShieldCheck, Sparkles } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import { DropdownSelect, FormField, FullPageLoader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AuthLayout } from '@/layouts/AuthLayout'
import {
  COMMON_TIMEZONES,
  DEFAULT_CURRENCY,
  ROUTES,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import type { SelectOption } from '@/types'

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  value: code,
  label: code === 'INR' ? 'INR (₹ Indian Rupee)' : code,
}))

function getInitialDisplayName(
  meta: Record<string, unknown> | undefined,
  email: string | undefined,
): string {
  const fromMeta =
    (typeof meta?.full_name === 'string' && meta.full_name) ||
    (typeof meta?.name === 'string' && meta.name) ||
    ''
  if (fromMeta.trim()) return fromMeta.trim()
  if (email) {
    const local = email.split('@')[0] ?? ''
    return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  }
  return ''
}

function getDefaultTimezone(): string {
  if (typeof Intl === 'undefined') return 'Asia/Kolkata'
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
}

export function OnboardingPage() {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const { notify } = useNotifications()
  const {
    user,
    isLoading,
    profileLoading,
    isConfigured,
    completeOnboarding,
  } = useAuth()

  const userMeta = user?.user_metadata as Record<string, unknown> | undefined
  const [displayName, setDisplayName] = useState(() =>
    getInitialDisplayName(userMeta, user?.email),
  )
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [budgetInput, setBudgetInput] = useState('')
  const [timezone, setTimezone] = useState<string>(getDefaultTimezone)
  const [renewalRemindersEnabled, setRenewalRemindersEnabled] = useState(true)
  const [trialRemindersEnabled, setTrialRemindersEnabled] = useState(true)
  const [reminderDays, setReminderDays] = useState('3')
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const timezoneOptions = useMemo<SelectOption<string>[]>(() => {
    const all = Array.from(new Set([timezone, ...COMMON_TIMEZONES]))
    return all.map((tz) => ({ value: tz, label: tz }))
  }, [timezone])

  if (isConfigured && (isLoading || profileLoading)) {
    return <FullPageLoader label="Preparing onboarding..." />
  }

  if (isConfigured && !user) {
    return <Navigate to={ROUTES.auth} replace />
  }

  const saveOnboardingAndGo = async (destination: string) => {
    setFormError(null)

    if (!displayName.trim()) {
      setFormError('Please enter a display name for your workspace.')
      return
    }

    const parsedBudget = budgetInput.trim() ? Number.parseFloat(budgetInput) : null
    if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 0)) {
      setFormError('Monthly budget must be zero or positive.')
      return
    }

    setIsSubmitting(true)
    const ok = await completeOnboarding({
      fullName: displayName.trim(),
      defaultCurrency: currency,
      monthlyBudgetCents: parsedBudget !== null ? Math.round(parsedBudget * 100) : null,
      timezone,
      renewalRemindersEnabled,
      trialRemindersEnabled,
      defaultReminderDays: Math.min(60, Math.max(0, Number.parseInt(reminderDays || '3', 10) || 3)),
    })
    setIsSubmitting(false)

    if (!ok) {
      setFormError('Unable to save onboarding details. Please retry.')
      return
    }

    notify({
      title: `Welcome, ${displayName.trim()}`,
      description: 'Your Subpilot workspace preferences are ready.',
      variant: 'success',
    })
    navigate(destination, { replace: true })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await saveOnboardingAndGo(ROUTES.dashboard)
  }

  const greetingHandle = displayName.trim() || user?.email?.split('@')[0] || 'there'

  return (
    <AuthLayout>
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.98, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut }}
      >
        <Card className="shadow-lg">
          <CardHeader className="space-y-2 pb-4">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="default" className="gap-1">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                First-time setup
              </Badge>
              <span className="font-script text-xl leading-none text-primary">
                tailored clarity
              </span>
            </div>
            <CardTitle className="type-h3 text-foreground">
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Welcome
              </span>
              , {greetingHandle}.
            </CardTitle>
            <CardDescription className="font-ui">
              Configure your currency, optional monthly budget, reminders, and time zone before
              entering your Overview dashboard.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <FormField
                label="Display Name"
                required
                placeholder="How should Subpilot greet you?"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">
                    Preferred Currency
                  </span>
                  <DropdownSelect
                    value={currency}
                    onValueChange={setCurrency}
                    options={CURRENCY_OPTIONS}
                    ariaLabel="Preferred Currency"
                  />
                </div>
                <FormField
                  label={`Monthly Budget (optional, ${currency})`}
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={currency === 'INR' ? 'e.g. 2500' : 'e.g. 50'}
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Globe2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Time Zone
                  </span>
                  <DropdownSelect
                    value={timezone}
                    onValueChange={setTimezone}
                    options={timezoneOptions}
                    ariaLabel="Time Zone"
                  />
                </div>
                <FormField
                  label="Reminder Lead (days)"
                  type="number"
                  min="0"
                  max="60"
                  value={reminderDays}
                  onChange={(e) => setReminderDays(e.target.value)}
                />
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-surface-elevated/50 p-3.5">
                <p className="font-heading flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <BellRing className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Notification Preferences
                </p>
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                  <span className="font-ui text-muted-foreground">
                    Notify me before recurring renewals
                  </span>
                  <input
                    type="checkbox"
                    checked={renewalRemindersEnabled}
                    onChange={(e) => setRenewalRemindersEnabled(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                  <span className="font-ui text-muted-foreground">
                    Alert me before free trials convert
                  </span>
                  <input
                    type="checkbox"
                    checked={trialRemindersEnabled}
                    onChange={(e) => setTrialRemindersEnabled(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                <p className="font-heading flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MailCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Recommended: Automatic Gmail Discovery (Read-Only)
                </p>
                <p className="font-ui text-xs leading-relaxed text-muted-foreground">
                  Connect your Gmail inbox in read-only mode (<code className="text-foreground">gmail.readonly</code>) so Subpilot can detect billing receipts, free trials, and renewals automatically. Never modifies or deletes email; you confirm every detected plan.
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>You can also skip and import manually or from the service directory.</span>
                </p>
              </div>

              {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}

              <div className="grid gap-2.5 sm:grid-cols-2">
                <Button
                  type="button"
                  isLoading={isSubmitting}
                  onClick={() => void saveOnboardingAndGo(`${ROUTES.import}?tab=gmail`)}
                >
                  <MailCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Connect Gmail Next</span>
                </Button>
                <Button type="submit" variant="outline" isLoading={isSubmitting}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Skip to Overview</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </AuthLayout>
  )
}
