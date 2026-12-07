import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  KeyRound,
  Laptop,
  Link2Off,
  LogOut,
  MailCheck,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DropdownSelect, FormField, Modal } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ThemeMode } from '@/contexts'
import {
  buildNotificationsExportCsv,
  buildSubscriptionsExportCsv,
  validateDeletionConfirmation,
  validatePasswordChange,
} from '@/features/settings'
import { broadcastSubscriptionSync, useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useTheme } from '@/hooks/useTheme'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { AppLayout } from '@/layouts/AppLayout'
import {
  COMMON_TIMEZONES,
  DEFAULT_CURRENCY,
  ROUTES,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'
import { authService, gmailService, intelligenceService, paymentService } from '@/services'
import type {
  BillingDisplayOption,
  ConnectedEmailAccount,
  DashboardViewOption,
  DateFormatOption,
  PaymentMethodRecord,
  SelectOption,
  UserNotificationRecord,
  WorkspacePreferences,
} from '@/types'
import { formatShortDate } from '@/utils/date'
import { sanitizeExternalHttpUrl } from '@/utils/validation'

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  label: code,
  value: code,
}))

const DATE_FORMAT_OPTIONS: readonly SelectOption<DateFormatOption>[] = [
  { label: 'MMM d, yyyy (Dec 05, 2026)', value: 'MMM d, yyyy' },
  { label: 'MM/dd/yyyy (12/05/2026)', value: 'MM/dd/yyyy' },
  { label: 'dd/MM/yyyy (05/12/2026)', value: 'dd/MM/yyyy' },
  { label: 'yyyy-MM-dd (2026-12-05)', value: 'yyyy-MM-dd' },
]

const DASHBOARD_VIEW_OPTIONS: readonly SelectOption<DashboardViewOption>[] = [
  { label: 'Overview Summary', value: 'overview' },
  { label: 'Compact Operations', value: 'compact' },
  { label: 'Analytics Focus', value: 'analytics' },
]

const BILLING_DISPLAY_OPTIONS: readonly SelectOption<BillingDisplayOption>[] = [
  { label: 'Monthly Equivalent', value: 'monthly_equivalent' },
  { label: 'Actual Billing Cycle', value: 'actual_cycle' },
  { label: 'Annualized Cost', value: 'annualized' },
]

const REMINDER_PRESETS = [
  { days: 7, label: '7 days before' },
  { days: 3, label: '3 days before' },
  { days: 1, label: '1 day before' },
  { days: 0, label: 'Same day' },
] as const

const TIMEZONE_OPTIONS: readonly SelectOption<string>[] = COMMON_TIMEZONES.map((tz) => ({
  label: tz,
  value: tz,
}))

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'SP'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function downloadBlob(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function SettingsPage() {
  const navigate = useNavigate()
  const { user, isConfigured, signOut } = useAuth()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { allSubscriptions } = useSubscriptions()
  const { notify } = useNotifications()

  const [prefs, setPrefs] = useState<WorkspacePreferences>({
    fullName: '',
    email: user?.email ?? '',
    avatarUrl: '',
    accountCreatedAt: user?.created_at ?? null,
    theme,
    defaultCurrency: DEFAULT_CURRENCY,
    monthlyBudgetCents: null,
    timezone: 'Asia/Kolkata',
    dateFormat: 'MMM d, yyyy',
    preferredDashboardView: 'overview',
    defaultBillingDisplay: 'monthly_equivalent',
    defaultReminderDays: 3,
    renewalRemindersEnabled: true,
    trialRemindersEnabled: true,
    priceChangeAlertsEnabled: true,
    emailNotificationsEnabled: true,
    inAppNotificationsEnabled: true,
    weeklyDigestEnabled: true,
  })
  const [budgetInput, setBudgetInput] = useState('')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [storedNotifications, setStoredNotifications] = useState<UserNotificationRecord[]>([])
  const [gmailAccount, setGmailAccount] = useState<ConnectedEmailAccount | null>(null)
  const [disconnectGmailOpen, setDisconnectGmailOpen] = useState(false)
  const [isDisconnectingGmail, setIsDisconnectingGmail] = useState(false)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([])
  const [razorpayStatus, setRazorpayStatus] = useState<{ configured: boolean; sandboxMode: boolean }>({
    configured: false,
    sandboxMode: false,
  })
  const [methodDeleteTarget, setMethodDeleteTarget] = useState<PaymentMethodRecord | null>(null)
  const [isDeletingMethod, setIsDeletingMethod] = useState(false)
  const [isLoadingSettings, setIsLoadingSettings] = useState(true)
  const [settingsLoadError, setSettingsLoadError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Security & Password State
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [isSendingReset, setIsSendingReset] = useState(false)

  // Account Deletion Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteReason, setDeleteReason] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)

  const loadSettingsData = useCallback(async () => {
    setIsLoadingSettings(true)
    setSettingsLoadError(null)
    const [prefRes, notifRes, gmailRes, methodsRes, rzpRes] = await Promise.all([
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      intelligenceService.listNotifications(user?.id ?? null),
      gmailService.getOAuthStatus(),
      paymentService.listPaymentMethods(user?.id ?? null),
      paymentService.checkRazorpayAvailability(),
    ])
    if (!prefRes.error && prefRes.data) {
      setPrefs(prefRes.data)
      setAvatarFailed(false)
      setBudgetInput(
        prefRes.data.monthlyBudgetCents !== null
          ? (prefRes.data.monthlyBudgetCents / 100).toFixed(2)
          : '',
      )
      if (prefRes.data.theme) {
        setTheme(prefRes.data.theme)
      }
    }
    if (!notifRes.error && notifRes.data) {
      setStoredNotifications(notifRes.data)
    }
    if (!gmailRes.error && gmailRes.data) {
      setGmailAccount(gmailRes.data.account)
    }
    if (!methodsRes.error && methodsRes.data) {
      setPaymentMethods(methodsRes.data)
    }
    if (!rzpRes.error && rzpRes.data) {
      setRazorpayStatus({
        configured: rzpRes.data.configured,
        sandboxMode: rzpRes.data.sandboxMode,
      })
    }
    const err = prefRes.error?.message || methodsRes.error?.message || null
    setSettingsLoadError(err)
    setIsLoadingSettings(false)
  }, [setTheme, user?.email, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadSettingsData()
    })
    return () => {
      active = false
    }
  }, [loadSettingsData])

  const authProviders = useMemo(() => {
    const raw = user?.app_metadata?.providers
    if (Array.isArray(raw)) return raw.map(String)
    const single = user?.app_metadata?.provider
    return single ? [String(single)] : []
  }, [user?.app_metadata?.provider, user?.app_metadata?.providers])

  const supportsPasswordChange =
    Boolean(user) && (authProviders.includes('email') || authProviders.length === 0)

  const handleSaveSettings = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    const parsedBudget = budgetInput.trim() ? Number.parseFloat(budgetInput) : null
    const nextPrefs: WorkspacePreferences = {
      ...prefs,
      email: user?.email ?? prefs.email,
      theme,
      monthlyBudgetCents:
        parsedBudget !== null && !Number.isNaN(parsedBudget) && parsedBudget >= 0
          ? Math.round(parsedBudget * 100)
          : null,
    }

    setIsSaving(true)
    const res = await intelligenceService.savePreferences(user?.id ?? null, nextPrefs, theme)
    setIsSaving(false)

    if (res.error) {
      notify({ title: 'Save failed', description: res.error.message, variant: 'error' })
      return
    }
    broadcastSubscriptionSync()
    notify({
      title: 'Settings saved',
      description: 'Profile, appearance, preferences, and notification settings synced.',
      variant: 'success',
    })
  }

  const handleThemeSelect = async (mode: ThemeMode) => {
    const previousMode = theme
    setTheme(mode)
    const nextPrefs: WorkspacePreferences = { ...prefs, theme: mode }
    setPrefs(nextPrefs)
    if (user?.id || !isConfigured) {
      const res = await intelligenceService.savePreferences(user?.id ?? null, nextPrefs, mode, {
        syncAuthMetadata: false,
      })
      if (res.error) {
        setTheme(previousMode)
        setPrefs((curr) => ({ ...curr, theme: previousMode }))
        notify({
          title: 'Could not persist theme',
          description: res.error.message,
          variant: 'error',
        })
      }
    }
  }

  const handleChangePassword = async () => {
    const validationErr = validatePasswordChange(newPassword, confirmPassword)
    if (validationErr) {
      setPasswordError(validationErr)
      return
    }
    if (!supabase || !user) {
      setPasswordError('Sign in with a Supabase account to update your password.')
      return
    }
    setPasswordError(null)
    setIsUpdatingPassword(true)
    const res = await authService.updatePassword(newPassword)
    setIsUpdatingPassword(false)

    if (res.error) {
      setPasswordError(res.error.message)
      return
    }
    setNewPassword('')
    setConfirmPassword('')
    notify({
      title: 'Password updated',
      description: 'Your account password has been changed securely.',
      variant: 'success',
    })
  }

  const handlePasswordReset = async () => {
    if (!supabase || !user?.email) {
      notify({
        title: 'Supabase Auth required',
        description: 'Sign in with an email account to request a password reset.',
        variant: 'info',
      })
      return
    }
    setIsSendingReset(true)
    const client = requireSupabaseClient()
    const { error } = await client.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    })
    setIsSendingReset(false)
    if (error) {
      notify({ title: 'Reset request failed', description: error.message, variant: 'error' })
      return
    }
    notify({
      title: 'Password reset sent',
      description: `Check ${user.email} for your recovery link.`,
      variant: 'success',
    })
  }

  const handleSignOut = async () => {
    await signOut('local')
    notify({ title: 'Signed out cleanly', variant: 'info' })
    navigate(ROUTES.auth)
  }

  const handleSignOutAll = async () => {
    await signOut('global')
    notify({ title: 'All sessions signed out', variant: 'info' })
    navigate(ROUTES.auth)
  }

  const scopedUserId = user?.id ?? (!isConfigured ? 'local-workspace' : '')

  const handleExportSubscriptionsCsv = () => {
    if (!scopedUserId) return
    const csv = buildSubscriptionsExportCsv(allSubscriptions, scopedUserId)
    const count = allSubscriptions.filter((s) => s.userId === scopedUserId).length
    downloadBlob(
      csv,
      'text/csv;charset=utf-8;',
      `subpilot-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`,
    )
    notify({
      title: 'Subscription CSV exported',
      description: `${count} record(s) exported for your account.`,
      variant: 'success',
    })
  }

  const handleExportSubscriptionsJson = () => {
    if (!scopedUserId) return
    const scoped = allSubscriptions.filter((s) => s.userId === scopedUserId)
    downloadBlob(
      JSON.stringify(scoped, null, 2),
      'application/json;charset=utf-8;',
      `subpilot-subscriptions-${new Date().toISOString().slice(0, 10)}.json`,
    )
    notify({
      title: 'Subscription JSON exported',
      description: `${scoped.length} record(s) exported for your account.`,
      variant: 'success',
    })
  }

  const handleExportNotificationsCsv = () => {
    const csv = buildNotificationsExportCsv(storedNotifications)
    downloadBlob(
      csv,
      'text/csv;charset=utf-8;',
      `subpilot-notifications-${new Date().toISOString().slice(0, 10)}.csv`,
    )
    notify({
      title: 'Notification history exported',
      description: `${storedNotifications.length} notification record(s) exported as CSV.`,
      variant: 'success',
    })
  }

  const handleExportNotificationsJson = () => {
    downloadBlob(
      JSON.stringify(storedNotifications, null, 2),
      'application/json;charset=utf-8;',
      `subpilot-notifications-${new Date().toISOString().slice(0, 10)}.json`,
    )
    notify({
      title: 'Notification history JSON exported',
      description: `${storedNotifications.length} record(s) exported.`,
      variant: 'success',
    })
  }

  const handleConfirmAccountDeletion = async () => {
    const validationErr = validateDeletionConfirmation(deleteConfirmation)
    if (validationErr) {
      setDeleteError(validationErr)
      return
    }
    setDeleteError(null)
    setIsDeletingAccount(true)

    const res = await intelligenceService.deleteAccountAndData(
      user?.id ?? null,
      deleteConfirmation,
      deleteReason,
    )

    setIsDeletingAccount(false)

    if (res.error || !res.data) {
      setDeleteError(res.error?.message ?? 'Account deletion failed. Please try again.')
      return
    }

    setDeleteModalOpen(false)
    setDeleteConfirmation('')
    setDeleteReason('')
    notify({
      title: 'Account & workspace data deleted',
      description: res.data.message,
      variant: 'info',
    })
    await signOut('local')
    navigate(ROUTES.landing)
  }

  const avatarInitials = getInitials(prefs.fullName, user?.email ?? prefs.email)
  const accountCreatedDisplay = prefs.accountCreatedAt
    ? formatShortDate(prefs.accountCreatedAt)
    : user?.created_at
      ? formatShortDate(user.created_at)
      : 'Local session'

  return (
    <AppLayout
      title="Settings"
      subtitle="Manage your account, Gmail integration, notifications, preferences, connected payment providers, and data."
      backgroundVariant="settings"
    >
      <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
        {/* Sticky Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Workspace{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Settings.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              All preferences sync to your Supabase account and stay consistent across logout and
              login.
            </p>
          </div>
          <Button type="submit" isLoading={isSaving || isLoadingSettings}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Save all changes
          </Button>
        </div>

        {settingsLoadError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs">
            <span className="text-destructive">{settingsLoadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadSettingsData()}>
              Retry Load
            </Button>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {/* 1. PROFILE SETTINGS */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                1. Profile Settings
              </CardTitle>
              <CardDescription>
                Display identity, avatar, verified email, and account creation metadata
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 rounded-xl border border-border bg-background/60 p-3.5">
                {sanitizeExternalHttpUrl(prefs.avatarUrl) && !avatarFailed ? (
                  <img
                    src={sanitizeExternalHttpUrl(prefs.avatarUrl)!}
                    alt={prefs.fullName || 'Profile avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="font-heading flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-base font-bold text-primary">
                    {avatarInitials}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-heading truncate text-sm font-bold text-foreground">
                    {prefs.fullName.trim() || 'Subpilot Member'}
                  </p>
                  <p className="font-ui truncate text-xs text-muted-foreground">
                    {user?.email ?? (prefs.email || 'Local workspace session')}
                  </p>
                  <p className="font-numeric mt-0.5 text-[11px] text-muted-foreground">
                    Account created: {accountCreatedDisplay}
                  </p>
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                  label="Display Name"
                  placeholder="Your display name"
                  value={prefs.fullName}
                  onChange={(e) => setPrefs((p) => ({ ...p, fullName: e.target.value }))}
                />
                <FormField
                  label="Profile Avatar URL (optional)"
                  type="url"
                  placeholder="https://example.com/avatar.png"
                  value={prefs.avatarUrl}
                  onChange={(e) => {
                    setAvatarFailed(false)
                    setPrefs((p) => ({ ...p, avatarUrl: e.target.value }))
                  }}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                  label="Email Address"
                  value={user?.email ?? (prefs.email || 'Local workspace session')}
                  readOnly
                  disabled
                />
                <FormField
                  label="Account Creation Date"
                  value={accountCreatedDisplay}
                  readOnly
                  disabled
                />
              </div>
            </CardContent>
          </Card>

          {/* 2. PREFERENCES */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                2. Preferences
              </CardTitle>
              <CardDescription>
                Default currency, timezone, formatting, dashboard layout, and billing display
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">
                    Default Currency
                  </span>
                  <DropdownSelect
                    value={prefs.defaultCurrency}
                    onValueChange={(val) => setPrefs((p) => ({ ...p, defaultCurrency: val }))}
                    options={CURRENCY_OPTIONS}
                    ariaLabel="Default currency"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Time Zone</span>
                  <DropdownSelect
                    value={prefs.timezone}
                    onValueChange={(val) => setPrefs((p) => ({ ...p, timezone: val }))}
                    options={
                      TIMEZONE_OPTIONS.some((o) => o.value === prefs.timezone)
                        ? TIMEZONE_OPTIONS
                        : [{ value: prefs.timezone, label: prefs.timezone }, ...TIMEZONE_OPTIONS]
                    }
                    ariaLabel="Time zone"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Date Format</span>
                  <DropdownSelect
                    value={prefs.dateFormat}
                    onValueChange={(val) => setPrefs((p) => ({ ...p, dateFormat: val }))}
                    options={DATE_FORMAT_OPTIONS}
                    ariaLabel="Date format"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">
                    Preferred Dashboard View
                  </span>
                  <DropdownSelect
                    value={prefs.preferredDashboardView}
                    onValueChange={(val) =>
                      setPrefs((p) => ({ ...p, preferredDashboardView: val }))
                    }
                    options={DASHBOARD_VIEW_OPTIONS}
                    ariaLabel="Preferred dashboard view"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">
                    Default Billing Display
                  </span>
                  <DropdownSelect
                    value={prefs.defaultBillingDisplay}
                    onValueChange={(val) =>
                      setPrefs((p) => ({ ...p, defaultBillingDisplay: val }))
                    }
                    options={BILLING_DISPLAY_OPTIONS}
                    ariaLabel="Default billing display"
                  />
                </div>
                <FormField
                  label="Monthly Subscription Budget (optional)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 2500.00"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* 3. APPEARANCE */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-primary" aria-hidden="true" />
                    3. Appearance
                  </CardTitle>
                  <CardDescription>
                    Choose light, dark, or system theme (saved to your account)
                  </CardDescription>
                </div>
                <Badge variant="outline" className="capitalize">
                  Active: {resolvedTheme}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      mode: 'light' as const,
                      label: 'Light mode',
                      desc: 'Warm off-white studio theme',
                      icon: Sun,
                    },
                    {
                      mode: 'dark' as const,
                      label: 'Dark mode',
                      desc: 'High-contrast charcoal slate',
                      icon: Moon,
                    },
                    {
                      mode: 'system' as const,
                      label: 'System theme',
                      desc: 'Match OS appearance setting',
                      icon: Laptop,
                    },
                  ] as const
                ).map(({ mode, label, desc, icon: Icon }) => {
                  const selected = theme === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => void handleThemeSelect(mode)}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all',
                        selected
                          ? 'border-primary bg-primary/[0.07] ring-1 ring-primary/30'
                          : 'border-border bg-background/60 hover:border-border-strong',
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={cn(
                            'h-4 w-4',
                            selected ? 'text-primary' : 'text-muted-foreground',
                          )}
                        />
                        {selected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                      </div>
                      <div>
                        <p className="font-heading text-xs font-bold text-foreground">{label}</p>
                        <p className="font-ui mt-0.5 text-[11px] text-muted-foreground">{desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* 4. NOTIFICATIONS */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
                4. Notifications
              </CardTitle>
              <CardDescription>
                Renewal, free-trial, price-change, channel, and timing controls
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <span className="block text-sm font-medium text-foreground">
                  Reminder Timing ({prefs.defaultReminderDays} day(s) before)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {REMINDER_PRESETS.map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({ ...p, defaultReminderDays: preset.days }))
                      }
                      className={cn(
                        'font-ui rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                        prefs.defaultReminderDays === preset.days
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <FormField
                  label="Custom Reminder Lead (days)"
                  type="number"
                  min="0"
                  max="60"
                  value={String(prefs.defaultReminderDays)}
                  onChange={(e) =>
                    setPrefs((p) => ({
                      ...p,
                      defaultReminderDays: Math.min(
                        60,
                        Math.max(0, Number.parseInt(e.target.value || '3', 10) || 0),
                      ),
                    }))
                  }
                />
              </div>

              <div className="space-y-2 text-xs">
                {[
                  {
                    key: 'renewalRemindersEnabled' as const,
                    label: 'Renewal reminders',
                    desc: 'Alert ahead of upcoming recurring charge dates',
                  },
                  {
                    key: 'trialRemindersEnabled' as const,
                    label: 'Free-trial reminders',
                    desc: 'Countdown notifications before trial expiration dates',
                  },
                  {
                    key: 'priceChangeAlertsEnabled' as const,
                    label: 'Price-change notifications',
                    desc: 'Alert whenever a recorded subscription price increases or decreases',
                  },
                  {
                    key: 'inAppNotificationsEnabled' as const,
                    label: 'In-app notification bell',
                    desc: 'Display alerts inside the workspace notification menu',
                  },
                  {
                    key: 'emailNotificationsEnabled' as const,
                    label: 'Email notification preferences',
                    desc: 'Allow scheduled email digests and trial reminders when enabled',
                  },
                  {
                    key: 'weeklyDigestEnabled' as const,
                    label: 'Weekly renewal digest',
                    desc: 'Include weekly summary in automated renewal digest queries',
                  },
                ].map((item) => {
                  const checked = prefs[item.key]
                  return (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3"
                    >
                      <div>
                        <p className="font-heading font-semibold text-foreground">{item.label}</p>
                        <p className="font-ui text-[11px] text-muted-foreground">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-primary"
                      />
                    </label>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* 5. SECURITY */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                5. Security
              </CardTitle>
              <CardDescription>
                Password management, account metadata, session sign-out, and deletion access
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Account Information */}
              <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Account Email</span>
                  <span className="font-semibold text-foreground">
                    {user?.email ?? 'Local Session'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Auth Provider</span>
                  <Badge variant="secondary" className="capitalize">
                    {authProviders.length > 0 ? authProviders.join(', ') : 'Local Fallback'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Account Created</span>
                  <span className="font-numeric text-foreground">{accountCreatedDisplay}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Last Sign-In</span>
                  <span className="font-numeric text-foreground">
                    {user?.last_sign_in_at ? formatShortDate(user.last_sign_in_at) : 'Current session'}
                  </span>
                </div>
              </div>

              {/* Connected Gmail Mailbox (Separate from Login) */}
              <div className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MailCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span className="font-heading font-bold text-foreground">
                      Connected Gmail Mailbox (Read-Only)
                    </span>
                  </div>
                  <Badge variant={gmailAccount?.status === 'connected' ? 'success' : 'secondary'}>
                    {gmailAccount?.status === 'connected' ? 'Connected' : 'Not Connected'}
                  </Badge>
                </div>
                {gmailAccount?.status === 'connected' ? (
                  <div className="space-y-2">
                    <p className="text-muted-foreground">
                      Inbox: <strong className="text-foreground">{gmailAccount.email}</strong>
                      {' · '}Scope: <code className="text-foreground">gmail.readonly</code>
                      {gmailAccount.lastSyncedAt
                        ? ` · Last synced: ${formatShortDate(gmailAccount.lastSyncedAt)}`
                        : ''}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`${ROUTES.import}?tab=gmail`)}
                      >
                        Open Gmail Discovery
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        isLoading={isDisconnectingGmail}
                        onClick={() => setDisconnectGmailOpen(true)}
                      >
                        <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Disconnect &amp; Revoke</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-muted-foreground">
                      Separate from Google Sign-In. Authorize <code className="text-foreground">gmail.readonly</code> only if you want automated receipt discovery.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`${ROUTES.import}?tab=gmail`)}
                    >
                      Review &amp; Connect Gmail
                    </Button>
                  </div>
                )}
              </div>

              {/* Password Management */}
              {supportsPasswordChange ? (
                <div className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3.5">
                  <p className="font-heading text-xs font-bold text-foreground">Change Password</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <FormField
                      label="New password"
                      type="password"
                      placeholder="New password (min 8 chars)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <FormField
                      label="Confirm new password"
                      type="password"
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  {passwordError && (
                    <p className="text-xs font-medium text-destructive">{passwordError}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      isLoading={isUpdatingPassword}
                      onClick={() => void handleChangePassword()}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Update password
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isLoading={isSendingReset}
                      onClick={() => void handlePasswordReset()}
                    >
                      Send reset email
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs">
                  <p className="font-heading font-semibold text-foreground">
                    {user
                      ? 'External OAuth Sign-In Active'
                      : 'Local Workspace Session'}
                  </p>
                  <p className="font-ui mt-1 text-muted-foreground">
                    {user
                      ? 'Password changes are managed through your OAuth provider unless an email password is linked.'
                      : 'Connect Supabase Auth to enable password management and cross-device security.'}
                  </p>
                </div>
              )}

              {/* Session & Deletion Controls */}
              <div className="flex flex-wrap gap-2 pt-1">
                {user && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSignOut()}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Log out
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSignOutAll()}
                    >
                      Sign out all sessions
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:border-destructive/40 hover:text-destructive"
                  onClick={() => setDeleteModalOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete account
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 6. DATA MANAGEMENT */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" aria-hidden="true" />
                6. Data Management
              </CardTitle>
              <CardDescription>
                Export your user-scoped subscriptions, export notification history, or request account
                deletion
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <p className="font-heading text-xs font-bold text-foreground">
                  Export Subscription Data ({allSubscriptions.length} records)
                </p>
                <p className="font-ui mt-0.5 text-[11px] text-muted-foreground">
                  Exports only records belonging to your authenticated account.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportSubscriptionsCsv}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Subscriptions CSV
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportSubscriptionsJson}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Subscriptions JSON
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <p className="font-heading text-xs font-bold text-foreground">
                  Export Notification History ({storedNotifications.length} records)
                </p>
                <p className="font-ui mt-0.5 text-[11px] text-muted-foreground">
                  Download price-change alerts and stored notification logs.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportNotificationsCsv}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Notifications CSV
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportNotificationsJson}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Notifications JSON
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-destructive/35 bg-destructive/[0.05] p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-xs font-bold text-destructive">
                      Request Account Deletion
                    </p>
                    <p className="font-ui mt-0.5 text-[11px] text-muted-foreground">
                      Permanently deletes your subscriptions, price history, Value Engine scores,
                      notification logs, and workspace preferences. Requires explicit confirmation.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="shrink-0"
                    onClick={() => setDeleteModalOpen(true)}
                  >
                    Delete Account
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 7. CONNECTED PAYMENT PROVIDERS & MASKED METHODS */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                  7. Connected Payment Providers &amp; Saved Methods
                </CardTitle>
                <CardDescription>
                  Inspect Razorpay Sandbox gateway status, external checkout policies, and masked payment labels.
                </CardDescription>
              </div>
              <Button asChild type="button" variant="outline" size="sm">
                <Link to={ROUTES.payments}>Manage in Payments</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div>
                    <p className="font-heading font-bold text-foreground">
                      Razorpay India Checkout &amp; Mandates
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Supports server-verified Sandbox orders via UPI AutoPay, Cards, and NetBanking for authorized services.
                    </p>
                  </div>
                  <Badge variant={razorpayStatus.configured ? 'success' : 'secondary'}>
                    {razorpayStatus.configured
                      ? razorpayStatus.sandboxMode
                        ? 'Sandbox Active'
                        : 'Live Active'
                      : 'Secrets Pending'}
                  </Badge>
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div>
                    <p className="font-heading font-bold text-foreground">
                      External Merchant Portals
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Unsupported providers require direct payment on their official site and are never charged without partnership.
                    </p>
                  </div>
                  <Badge variant="outline">External Checkout</Badge>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-heading font-bold text-foreground">
                  Saved Payment Method Labels ({paymentMethods.length})
                </p>
                {isLoadingSettings ? (
                  <div className="h-14 animate-pulse rounded-xl border border-border bg-background/60" />
                ) : paymentMethods.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-3 text-muted-foreground">
                    No masked card last-4 or UPI handles saved yet. Add one anytime from{' '}
                    <Link to={ROUTES.payments} className="font-medium text-primary hover:underline">
                      Payments → Payment Methods
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {paymentMethods.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-semibold text-foreground">{m.label}</span>
                            {m.isDefault && <Badge variant="success">Default</Badge>}
                            {m.mandateSupported && (
                              <Badge variant="outline">AutoPay / e-Mandate</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {m.methodType.toUpperCase()}
                            {m.brand ? ` · ${m.brand}` : ''}
                            {m.last4 ? ` · •••• ${m.last4}` : ''}
                            {m.upiHandleMasked ? ` · ${m.upiHandleMasked}` : ''}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${m.label}`}
                          onClick={() => setMethodDeleteTarget(m)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sticky Save Footer */}
        <div className="flex items-center justify-between rounded-xl border border-border bg-card/80 px-4 py-3 text-xs text-muted-foreground">
          <span>
            Environment: <strong className="text-foreground">{env.appEnv}</strong> · Storage:{' '}
            <strong className="text-foreground">
              {isConfigured ? 'Supabase RLS' : 'Local Workspace'}
            </strong>
          </span>
          <Button type="submit" size="sm" isLoading={isSaving}>
            <Save className="h-3.5 w-3.5" />
            Save changes
          </Button>
        </div>
      </form>

      {/* Confirm Disconnect Gmail Modal */}
      <Modal
        open={disconnectGmailOpen}
        onOpenChange={setDisconnectGmailOpen}
        title="Disconnect & revoke Gmail access?"
        description="Revokes your read-only OAuth grant with Google. Existing imported subscriptions remain in your workspace."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDisconnectGmailOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              isLoading={isDisconnectingGmail}
              onClick={() => {
                setIsDisconnectingGmail(true)
                void gmailService.disconnect().then((res) => {
                  setIsDisconnectingGmail(false)
                  setDisconnectGmailOpen(false)
                  if (res.error) {
                    notify({
                      title: 'Disconnect failed',
                      description: res.error.message,
                      variant: 'error',
                    })
                    return
                  }
                  setGmailAccount(null)
                  notify({
                    title: 'Gmail disconnected',
                    description: 'Read-only OAuth access revoked with Google.',
                    variant: 'success',
                  })
                })
              }}
            >
              Disconnect Gmail
            </Button>
          </div>
        }
      >
        <p className="font-ui text-xs text-muted-foreground">
          You can reconnect Gmail with read-only consent anytime from Settings or Discover Applications.
        </p>
      </Modal>

      {/* Confirm Remove Saved Payment Method Modal */}
      <Modal
        open={Boolean(methodDeleteTarget)}
        onOpenChange={(open) => !open && setMethodDeleteTarget(null)}
        title={`Remove "${methodDeleteTarget?.label ?? ''}"?`}
        description="Deletes this masked payment method label from your workspace."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMethodDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              isLoading={isDeletingMethod}
              onClick={() => {
                if (!methodDeleteTarget) return
                setIsDeletingMethod(true)
                void paymentService.deletePaymentMethod(methodDeleteTarget.id).then((res) => {
                  setIsDeletingMethod(false)
                  if (res.error) {
                    notify({
                      title: 'Delete failed',
                      description: res.error.message,
                      variant: 'error',
                    })
                    return
                  }
                  setPaymentMethods((prev) =>
                    prev.filter((item) => item.id !== methodDeleteTarget.id),
                  )
                  setMethodDeleteTarget(null)
                  notify({ title: 'Payment method removed', variant: 'info' })
                })
              }}
            >
              Remove Method
            </Button>
          </div>
        }
      >
        <p className="font-ui text-xs text-muted-foreground">
          No external subscriptions or Razorpay mandates are altered by deleting this label.
        </p>
      </Modal>

      {/* Explicit Account Deletion Confirmation Modal */}
      <Modal
        open={deleteModalOpen}
        onOpenChange={(open) => {
          setDeleteModalOpen(open)
          if (!open) {
            setDeleteError(null)
            setDeleteConfirmation('')
          }
        }}
        title="Permanently delete your Subpilot account?"
        description="This action permanently purges your subscription records, evaluations, price history, scenarios, notifications, and settings."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              isLoading={isDeletingAccount}
              onClick={() => void handleConfirmAccountDeletion()}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Confirm Permanent Deletion
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Export your CSV/JSON backups above before proceeding. External subscriptions with
              vendors are never canceled automatically by deleting Subpilot.
            </span>
          </div>

          <FormField
            label='Type "DELETE" to confirm'
            placeholder="DELETE"
            value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)}
            error={deleteError ?? undefined}
          />

          <FormField
            label="Optional reason (helps improve Subpilot)"
            placeholder="Optional feedback..."
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
          />
        </div>
      </Modal>
    </AppLayout>
  )
}
