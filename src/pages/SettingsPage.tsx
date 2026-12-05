import { BellRing, Download, KeyRound, LogOut, Save, ShieldCheck, User } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { DropdownSelect, FormField } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ThemeMode } from '@/contexts'
import { broadcastSubscriptionSync, useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useTheme } from '@/hooks/useTheme'
import { requireSupabaseClient, supabase } from '@/integrations/supabase'
import { AppLayout } from '@/layouts/AppLayout'
import { COMMON_TIMEZONES, DEFAULT_CURRENCY, SUPPORTED_CURRENCIES } from '@/lib/constants'
import { env } from '@/lib/env'
import { intelligenceService } from '@/services'
import type { DateFormatOption, SelectOption, WorkspacePreferences } from '@/types'

const THEME_OPTIONS: readonly SelectOption<ThemeMode>[] = [
  { label: 'Light mode (Default)', value: 'light' },
  { label: 'Dark mode', value: 'dark' },
  { label: 'System preference', value: 'system' },
]

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  label: code,
  value: code,
}))

const DATE_FORMAT_OPTIONS: readonly SelectOption<DateFormatOption>[] = [
  { label: 'MMM d, yyyy (Dec 15, 2026)', value: 'MMM d, yyyy' },
  { label: 'MM/dd/yyyy (12/15/2026)', value: 'MM/dd/yyyy' },
  { label: 'dd/MM/yyyy (15/12/2026)', value: 'dd/MM/yyyy' },
  { label: 'yyyy-MM-dd (2026-12-15)', value: 'yyyy-MM-dd' },
]

const TIMEZONE_OPTIONS: readonly SelectOption<string>[] = COMMON_TIMEZONES.map((tz) => ({
  label: tz,
  value: tz,
}))

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { isConfigured, user, signOut } = useAuth()
  const { subscriptions } = useSubscriptions()
  const { notify } = useNotifications()

  const [prefs, setPrefs] = useState<WorkspacePreferences>({
    fullName: '',
    email: user?.email ?? '',
    defaultCurrency: DEFAULT_CURRENCY,
    monthlyBudgetCents: null,
    timezone: 'Asia/Kolkata',
    dateFormat: 'MMM d, yyyy',
    defaultReminderDays: 3,
    renewalRemindersEnabled: true,
    trialRemindersEnabled: true,
    priceChangeAlertsEnabled: true,
    weeklyDigestEnabled: true,
  })
  const [budgetInput, setBudgetInput] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingReset, setIsSendingReset] = useState(false)

  useEffect(() => {
    let active = true
    void intelligenceService
      .getPreferences(user?.id ?? null, user?.email ?? '')
      .then((res) => {
        if (active && !res.error && res.data) {
          setPrefs(res.data)
          setBudgetInput(
            res.data.monthlyBudgetCents !== null
              ? (res.data.monthlyBudgetCents / 100).toFixed(2)
              : '',
          )
        }
      })
    return () => {
      active = false
    }
  }, [user?.email, user?.id])

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedBudget = budgetInput.trim() ? Number.parseFloat(budgetInput) : null
    const nextPrefs: WorkspacePreferences = {
      ...prefs,
      email: user?.email ?? prefs.email,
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
      title: 'Workspace settings saved',
      description: 'Profile, preferences, and reminder defaults updated.',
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

  const handleSignOutAll = async () => {
    if (supabase) {
      await supabase.auth.signOut({ scope: 'global' })
    }
    await signOut()
    notify({ title: 'All sessions signed out', variant: 'info' })
  }

  const handleExportCsv = () => {
    const header = [
      'Name',
      'Vendor',
      'Category',
      'Amount',
      'Currency',
      'Billing Cycle',
      'Status',
      'Next Billing Date',
      'Payment Method',
    ]
    const rows = subscriptions.map((s) => [
      s.name,
      s.vendor ?? '',
      s.category,
      (s.amountCents / 100).toFixed(2),
      s.currency,
      s.billingCycle,
      s.status,
      s.nextBillingDate,
      s.paymentMethod ?? '',
    ])
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subpilot-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify({ title: 'CSV exported', description: `${subscriptions.length} record(s) exported.`, variant: 'success' })
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(subscriptions, null, 2)], {
      type: 'application/json;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subpilot-subscriptions-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify({ title: 'JSON exported', description: `${subscriptions.length} record(s) exported.`, variant: 'success' })
  }

  return (
    <AppLayout
      title="Settings"
      subtitle="Manage your profile, preferences, reminders, security, and exported data."
      backgroundVariant="settings"
    >
      <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">Workspace Settings</h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Configure your personal subscription intelligence workspace.
            </p>
          </div>
          <Button type="submit" isLoading={isSaving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Save changes
          </Button>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* PROFILE */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                Profile
              </CardTitle>
              <CardDescription>Identity details and monthly budget benchmark</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                label="Full Name"
                placeholder="Your name"
                value={prefs.fullName}
                onChange={(e) => setPrefs((p) => ({ ...p, fullName: e.target.value }))}
              />
              <FormField
                label="Email Address"
                value={user?.email ?? (prefs.email || 'Local workspace session')}
                readOnly
                disabled
              />
              <FormField
                label="Monthly Budget Target (optional)"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 150.00"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
              />
            </CardContent>
          </Card>

          {/* PREFERENCES */}
          <Card>
            <CardHeader>
              <CardTitle>Preferences</CardTitle>
              <CardDescription>Theme mode, default currency, and date formatting</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-foreground">Theme Mode</span>
                <DropdownSelect
                  value={theme}
                  onValueChange={setTheme}
                  options={THEME_OPTIONS}
                  ariaLabel="Theme mode"
                />
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Default Currency</span>
                  <DropdownSelect
                    value={prefs.defaultCurrency}
                    onValueChange={(val) => setPrefs((p) => ({ ...p, defaultCurrency: val }))}
                    options={CURRENCY_OPTIONS}
                    ariaLabel="Default currency"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Date Format</span>
                  <DropdownSelect
                    value={prefs.dateFormat}
                    onValueChange={(val) => setPrefs((p) => ({ ...p, dateFormat: val }))}
                    options={DATE_FORMAT_OPTIONS}
                    ariaLabel="Date format"
                  />
                </div>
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
            </CardContent>
          </Card>

          {/* REMINDERS */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
                Reminders &amp; Notifications
              </CardTitle>
              <CardDescription>Control renewal lead times and alert categories</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                label="Default Reminder Lead Window (days)"
                type="number"
                min="0"
                max="60"
                value={String(prefs.defaultReminderDays)}
                onChange={(e) =>
                  setPrefs((p) => ({
                    ...p,
                    defaultReminderDays: Math.min(60, Math.max(0, Number.parseInt(e.target.value || '3', 10) || 0)),
                  }))
                }
              />

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    key: 'renewalRemindersEnabled' as const,
                    label: 'Upcoming renewal reminders',
                    desc: 'Show notifications ahead of recurring charge dates',
                  },
                  {
                    key: 'trialRemindersEnabled' as const,
                    label: 'Trial expiration reminders',
                    desc: 'Flag trials before they convert to paid cycles',
                  },
                  {
                    key: 'priceChangeAlertsEnabled' as const,
                    label: 'Price change alerts',
                    desc: 'Generate a notification whenever you record a price increase or decrease',
                  },
                  {
                    key: 'weeklyDigestEnabled' as const,
                    label: 'Weekly renewal digest',
                    desc: 'Enable upcoming digest queries for edge-function summaries',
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
                        className="h-4 w-4 accent-[#FF641C]"
                      />
                    </label>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* SECURITY & DATA */}
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                  Security &amp; Session
                </CardTitle>
                <CardDescription>
                  Supabase Auth integration and RLS-enforced workspace verification
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="text-muted-foreground">Environment</span>
                  <Badge variant="secondary">{env.appEnv}</Badge>
                </div>
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="text-muted-foreground">Supabase Client</span>
                  <Badge variant={isConfigured ? 'success' : 'warning'}>
                    {isConfigured ? 'Configured' : 'Local Fallback'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between pb-1">
                  <span className="text-muted-foreground">Auth Session</span>
                  <Badge variant={user ? 'success' : 'outline'}>
                    {user ? user.email ?? 'Signed in' : 'Guest'}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={isSendingReset}
                    onClick={() => void handlePasswordReset()}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Send password reset
                  </Button>
                  {user && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSignOutAll()}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out all sessions
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                  Data Export
                </CardTitle>
                <CardDescription>
                  Download your stored subscription records anytime
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({subscriptions.length})
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleExportJson}>
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </AppLayout>
  )
}
