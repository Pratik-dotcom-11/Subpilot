import {
  ArrowRight,
  CalendarClock,
  CreditCard,
  DollarSign,
  HeartPulse,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
import {
  CategoryDonutChart,
  MonthlySpendingBarChart,
  SpendTrendChart,
} from '@/components/charts'
import {
  DropdownSelect,
  EmptyState,
  SectionAmbientGlow,
  ServiceAvatar,
  StatCard,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
  generateAdvisorRecommendations,
} from '@/features/analytics'
import {
  SubscriptionDetailModal,
  SubscriptionFormModal,
  useSubscriptions,
} from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  PAYMENT_STATUS_LABELS,
  ROUTES,
  SUBSCRIPTION_CATEGORY_LABELS,
  VERIFICATION_ERROR_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService, paymentService } from '@/services'
import type {
  CreateSubscriptionInput,
  PaymentTransactionRecord,
  SelectOption,
  Subscription,
} from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

const DATE_HORIZON_OPTIONS: readonly SelectOption<string>[] = [
  { value: '3', label: 'Next 3 months' },
  { value: '6', label: 'Next 6 months' },
  { value: '12', label: 'Next 12 months' },
]

function OnboardingIllustration() {
  return (
    <svg
      viewBox="0 0 260 140"
      className="mx-auto mb-4 h-32 w-60"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="130" cy="70" r="60" fill="#7C3AED" fillOpacity="0.1" />
      <circle cx="130" cy="70" r="42" stroke="#8B5CF6" strokeOpacity="0.28" strokeDasharray="4 4" />
      {/* Back green card */}
      <g transform="rotate(-10 92 78)">
        <rect x="46" y="42" width="84" height="58" rx="10" fill="#22C55E" />
        <rect x="56" y="52" width="28" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="56" y="78" width="44" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.3" />
      </g>
      {/* Middle dark card */}
      <g transform="rotate(8 168 78)">
        <rect x="130" y="42" width="84" height="58" rx="10" fill="#181822" stroke="#FFFFFF" strokeOpacity="0.14" />
        <rect x="140" y="52" width="34" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="140" y="78" width="40" height="8" rx="4" fill="#8B5CF6" fillOpacity="0.88" />
      </g>
      {/* Front violet card */}
      <rect
        x="84"
        y="34"
        width="92"
        height="64"
        rx="12"
        fill="#1E1E28"
        stroke="#8B5CF6"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <rect x="96" y="46" width="16" height="16" rx="5" fill="#7C3AED" fillOpacity="0.22" />
      <path d="M100 50H108L104 58L100 50Z" fill="#A78BFA" />
      <rect x="118" y="48" width="44" height="6" rx="3" fill="#F4F4F7" />
      <rect x="118" y="58" width="28" height="4" rx="2" fill="#9A9AA8" fillOpacity="0.7" />
      <rect x="96" y="74" width="68" height="10" rx="5" fill="#121218" />
      <rect x="99" y="77" width="38" height="4" rx="2" fill="#22C55E" />
    </svg>
  )
}

export function DashboardPage() {
  const { user, isConfigured } = useAuth()
  const { notify } = useNotifications()
  const {
    subscriptions,
    isLoading,
    error,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()

  const [periodMode, setPeriodMode] = useState<'monthly' | 'yearly'>('monthly')
  const [horizonMonths, setHorizonMonths] = useState('6')
  const [displayName, setDisplayName] = useState('')
  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [selectedCurrency, setSelectedCurrency] = useState<string | undefined>(undefined)
  const [monthlyBudgetCents, setMonthlyBudgetCents] = useState<number | null>(null)
  const [recentTransactions, setRecentTransactions] = useState<PaymentTransactionRecord[]>([])
  const [paymentsLoading, setPaymentsLoading] = useState(true)
  const [paymentsError, setPaymentsError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)

  const loadOverviewExtras = useCallback(async () => {
    setPaymentsLoading(true)
    const [prefRes, txRes] = await Promise.all([
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      paymentService.listTransactions(user?.id ?? null),
    ])
    if (!prefRes.error && prefRes.data) {
      setDisplayName(prefRes.data.fullName)
      setPreferredCurrency(prefRes.data.defaultCurrency || DEFAULT_CURRENCY)
      setMonthlyBudgetCents(prefRes.data.monthlyBudgetCents)
    }
    if (txRes.error) {
      setPaymentsError(txRes.error.message)
    } else {
      setPaymentsError(null)
      setRecentTransactions(txRes.data ?? [])
    }
    setPaymentsLoading(false)
  }, [user?.email, user?.id])

  useEffect(() => {
    let active = true
    const run = () => {
      if (active) void loadOverviewExtras()
    }
    void Promise.resolve().then(run)
    window.addEventListener('subpilot:subscriptions-changed', run)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', run)
    }
  }, [loadOverviewExtras])

  const greetingName = useMemo(() => {
    if (displayName.trim()) return displayName.trim()
    const meta = user?.user_metadata as Record<string, unknown> | undefined
    if (typeof meta?.full_name === 'string' && meta.full_name.trim()) {
      return meta.full_name.trim()
    }
    if (user?.email) {
      return user.email.split('@')[0] ?? 'there'
    }
    return 'Workspace'
  }, [displayName, user])

  const [currentDateLabel] = useState(() =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date()),
  )

  const availableCurrencies = useMemo(() => {
    const active = subscriptions.filter(
      (s) => !s.archivedAt && (s.status === 'active' || s.status === 'trial'),
    )
    return Array.from(new Set(active.map((s) => s.currency))).sort((a, b) => {
      if (a === preferredCurrency) return -1
      if (b === preferredCurrency) return 1
      return a.localeCompare(b)
    })
  }, [preferredCurrency, subscriptions])

  const displayCurrency =
    selectedCurrency && availableCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : availableCurrencies.includes(preferredCurrency)
        ? preferredCurrency
        : (availableCurrencies[0] ?? preferredCurrency)

  const currencyScopedSubs = useMemo(() => {
    if (availableCurrencies.length <= 1) return subscriptions
    return subscriptions.filter((s) => s.currency === displayCurrency)
  }, [availableCurrencies.length, displayCurrency, subscriptions])

  const summary = useMemo(
    () => computeSubscriptionSummary(currencyScopedSubs, displayCurrency),
    [currencyScopedSubs, displayCurrency],
  )
  const categoryData = useMemo(
    () => computeSpendByCategory(currencyScopedSubs),
    [currencyScopedSubs],
  )
  const trajectoryData = useMemo(
    () => computeSpendTrajectory(currencyScopedSubs, Number.parseInt(horizonMonths, 10) || 6),
    [currencyScopedSubs, horizonMonths],
  )
  const advisorInsights = useMemo(
    () => generateAdvisorRecommendations(currencyScopedSubs).slice(0, 4),
    [currencyScopedSubs],
  )

  const activeSubs = useMemo(
    () => currencyScopedSubs.filter((s) => s.status === 'active' || s.status === 'trial'),
    [currencyScopedSubs],
  )
  const canceledCount = useMemo(
    () => currencyScopedSubs.filter((s) => s.status === 'canceled').length,
    [currencyScopedSubs],
  )

  const upcomingRenewals = useMemo(() => {
    return activeSubs
      .map((sub) => ({ sub, days: daysUntilDate(sub.nextBillingDate) }))
      .filter((item) => item.days !== null && item.days >= 0)
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
      .slice(0, 5)
  }, [activeSubs])

  const recentlyAdded = useMemo(() => {
    return [...subscriptions]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
  }, [subscriptions])

  const healthSummary = useMemo(() => {
    const scored = activeSubs
      .filter((s) => Boolean(s.evaluation))
      .sort((a, b) => (a.evaluation?.score ?? 100) - (b.evaluation?.score ?? 100))
    const avg =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, s) => sum + (s.evaluation?.score ?? 0), 0) / scored.length,
          )
        : null
    return { items: scored.slice(0, 4), avg, totalScored: scored.length }
  }, [activeSubs])

  const subNameMap = useMemo(
    () => new Map(subscriptions.map((s) => [s.id, s.name])),
    [subscriptions],
  )

  const attentionItems = useMemo(() => {
    return subscriptions
      .map((sub) => {
        if (sub.status === 'payment_failed') {
          return {
            sub,
            reason: 'Payment failed — update payment method or retry checkout',
            badge: 'Payment failed',
            variant: 'destructive' as const,
            targetPath: ROUTES.payments,
          }
        }
        const trialDays =
          sub.status === 'trial'
            ? daysUntilDate(sub.trialEndsAt ?? sub.nextBillingDate)
            : null
        if (trialDays !== null && trialDays <= 7) {
          return {
            sub,
            reason:
              trialDays <= 0
                ? 'Free trial ends today — verify cancellation or billing'
                : `Free trial ends in ${trialDays} day(s)`,
            badge: 'Trial ending',
            variant: 'warning' as const,
            targetPath: ROUTES.subscriptionDetail(sub.id),
          }
        }
        if (sub.verificationErrorCode || sub.statusConflictSummary) {
          return {
            sub,
            reason:
              sub.statusConflictSummary ||
              sub.verificationErrorMessage ||
              'Conflicting status signals detected',
            badge: sub.verificationErrorCode
              ? VERIFICATION_ERROR_LABELS[sub.verificationErrorCode]
              : 'Status conflict',
            variant: 'warning' as const,
            targetPath: ROUTES.subscriptionDetail(sub.id),
          }
        }
        if (sub.evidenceStatus === 'unverified') {
          return {
            sub,
            reason: 'Run intelligence check or confirm active plan status',
            badge: 'Needs verification',
            variant: 'secondary' as const,
            targetPath: ROUTES.subscriptionDetail(sub.id),
          }
        }
        return null
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
  }, [subscriptions])

  const recentPaymentsFeed = useMemo(() => recentTransactions.slice(0, 5), [recentTransactions])

  const topExpense = useMemo(() => {
    if (activeSubs.length === 0) return null
    return [...activeSubs].sort(
      (a, b) =>
        normalizeToMonthlyCents(b.amountCents, b.billingCycle) -
        normalizeToMonthlyCents(a.amountCents, a.billingCycle),
    )[0]
  }, [activeSubs])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await Promise.all([refresh(), loadOverviewExtras()])
    setIsRefreshing(false)
    notify({ title: 'Overview refreshed', variant: 'info', durationMs: 2500 })
  }

  const handleSave = async (input: CreateSubscriptionInput): Promise<boolean> => {
    const result = editingSub
      ? await updateSubscription(editingSub.id, input)
      : await createSubscription(input)
    if (result.error) {
      notify({
        title: 'Could not save subscription',
        description: result.error.message,
        variant: 'error',
      })
      return false
    }
    notify({
      title: editingSub ? 'Subscription updated' : 'Subscription added',
      description: `${input.name} saved to your workspace.`,
      variant: 'success',
    })
    return true
  }

  const showNewUserEmpty = subscriptions.length === 0 && !isLoading && !error

  return (
    <AppLayout
      title="Overview"
      subtitle="Your recurring financial clarity center."
      backgroundVariant="overview"
    >
      <div className="space-y-6">
        {/* TOP SECTION: Welcome Message, Current Date, Filters, Refresh & Quick Add */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-numeric text-xs font-medium text-muted-foreground">
              {currentDateLabel}
            </p>
            <h2 className="type-h3 mt-1 text-foreground">
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Welcome back,
              </span>{' '}
              {greetingName}.
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Live spending totals exclude canceled plans and normalize every billing cadence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availableCurrencies.length > 1 && (
              <div
                className="inline-flex rounded-lg border border-border bg-card p-0.5"
                role="group"
                aria-label="Dashboard currency scope"
              >
                {availableCurrencies.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedCurrency(code)}
                    className={cn(
                      'font-numeric rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      displayCurrency === code
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                onClick={() => setPeriodMode('monthly')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  periodMode === 'monthly'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('yearly')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  periodMode === 'yearly'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Yearly
              </button>
            </div>

            <div className="w-36">
              <DropdownSelect
                value={horizonMonths}
                onValueChange={setHorizonMonths}
                options={DATE_HORIZON_OPTIONS}
                ariaLabel="Date horizon filter"
              />
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing || isLoading}
              aria-label="Refresh subscription data"
              title="Refresh data"
            >
              <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            </Button>

            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.import}>Discover Applications</Link>
            </Button>

            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.payments}>Payments</Link>
            </Button>

            <Button
              size="sm"
              onClick={() => {
                setEditingSub(null)
                setAddModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Custom App
            </Button>
          </div>
        </div>

        {error && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
              <div className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error.message}</span>
              </div>
              <Button size="sm" variant="outline" onClick={() => void handleRefresh()}>
                Retry Load
              </Button>
            </CardContent>
          </Card>
        )}

        {!isConfigured && (
          <Card className="border-warning/35 bg-warning/5">
            <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div>
                  <CardTitle>Local browser storage mode</CardTitle>
                  <CardDescription className="mt-1">
                    Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                    <code className="font-mono">.env.local</code> to sync Overview data directly
                    from your Supabase PostgreSQL ledger.
                  </CardDescription>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.settings}>Setup</Link>
              </Button>
            </CardHeader>
          </Card>
        )}

        {/* SUMMARY CARDS (6 Metrics) */}
        <section aria-label="Key metrics">
          <MotionStaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <MotionStaggerItem>
              <StatCard
                label="Imported Applications"
                value={String(subscriptions.length)}
                numericValue={subscriptions.length}
                formatNumericValue={(count) => String(count)}
                description={
                  canceledCount > 0
                    ? `${canceledCount} canceled · ${summary.trialCount} trial`
                    : 'Total in workspace'
                }
                icon={Layers}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Active Subscriptions"
                value={String(summary.activeCount)}
                numericValue={summary.activeCount}
                formatNumericValue={(count) => String(count)}
                description={`${summary.trialCount} active trial(s)`}
                icon={CreditCard}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Monthly Spending"
                value={formatCurrencyFromCents(summary.monthlySpendCents, summary.currency)}
                numericValue={summary.monthlySpendCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Normalized monthly equivalent"
                icon={DollarSign}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Annual Spending"
                value={formatCurrencyFromCents(summary.annualProjectedCents, summary.currency)}
                numericValue={summary.annualProjectedCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Projected 12-month total"
                icon={TrendingUp}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Upcoming Renewals"
                value={String(summary.upcomingRenewalsCount)}
                numericValue={summary.upcomingRenewalsCount}
                formatNumericValue={(count) => String(count)}
                description="Due within 14 days"
                icon={CalendarClock}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Requires Attention"
                value={String(attentionItems.length)}
                numericValue={attentionItems.length}
                formatNumericValue={(count) => String(count)}
                description={
                  attentionItems.length > 0
                    ? `${summary.paymentFailedCount} failed · trials & checks`
                    : 'All applications verified'
                }
                icon={ShieldAlert}
                trend={
                  attentionItems.length > 0
                    ? { label: 'Action needed', tone: 'negative' }
                    : undefined
                }
                isLoading={isLoading}
              />
            </MotionStaggerItem>
          </MotionStaggerGroup>
        </section>

        {/* NEW USER EMPTY STATE */}
        {showNewUserEmpty ? (
          <div className="relative">
            <SectionAmbientGlow tone="dual" withDots />
            <Card className="border-dashed py-10 text-center">
              <CardContent className="mx-auto max-w-lg pt-4">
                <OnboardingIllustration />
                <p className="font-script text-2xl leading-none text-primary">
                  welcome to clarity
                </p>
                <h3 className="type-h3 mt-2 text-foreground">
                  Ready to organize your recurring spend?
                </h3>
                <p className="font-ui mt-2 text-sm text-muted-foreground">
                  Add your first recurring subscription to unlock normalized monthly/annual
                  analytics, category donut charts, renewal reminders, and Health Scores.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button asChild>
                    <Link to={ROUTES.import}>Explore Services &amp; Connect Gmail</Link>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingSub(null)
                      setAddModalOpen(true)
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Custom Subscription
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <>
            {/* SECTION 1 & 2: Monthly Spending Overview Bar + Subscription Distribution Donut */}
            <section aria-label="Monthly overview and distribution" className="relative grid gap-5 lg:grid-cols-2">
              <SectionAmbientGlow tone="dual" withDots />
              <MonthlySpendingBarChart
                data={trajectoryData}
                currency={summary.currency}
                isLoading={isLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
              <CategoryDonutChart
                data={categoryData}
                currency={summary.currency}
                periodMode={periodMode}
                isLoading={isLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
            </section>

            {/* SECTION 6 & 7: Spending Trend Chart + Quick Insights */}
            <section aria-label="Trend and quick insights" className="relative grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <SpendTrendChart
                  data={trajectoryData}
                  currency={summary.currency}
                  isLoading={isLoading}
                  errorMessage={error?.message}
                  onRetry={() => void refresh()}
                />
              </div>

              <Card className="flex flex-col lg:col-span-5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                      Quick Insights
                    </CardTitle>
                    <CardDescription>Signals computed directly from your ledger</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.advisor}>
                      Advisor
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1 space-y-2.5">
                  {monthlyBudgetCents !== null && monthlyBudgetCents > 0 && (
                    <div className="rounded-xl border border-border bg-background/70 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-heading font-semibold text-foreground">
                          Monthly Budget Status
                        </span>
                        <Badge
                          variant={
                            summary.monthlySpendCents <= monthlyBudgetCents ? 'success' : 'warning'
                          }
                        >
                          {summary.monthlySpendCents <= monthlyBudgetCents
                            ? 'Within target'
                            : 'Over budget'}
                        </Badge>
                      </div>
                      <p className="font-numeric mt-1 text-[11px] text-muted-foreground">
                        {formatCurrencyFromCents(summary.monthlySpendCents, summary.currency)} of{' '}
                        {formatCurrencyFromCents(monthlyBudgetCents, summary.currency)} budget
                      </p>
                    </div>
                  )}

                  {topExpense && (
                    <div className="rounded-xl border border-border bg-background/70 p-3 text-xs">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Highest Monthly Equivalent
                      </span>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="font-heading font-semibold text-foreground">
                          {topExpense.name}
                        </span>
                        <span className="font-numeric font-bold text-primary">
                          {formatCurrencyFromCents(
                            normalizeToMonthlyCents(topExpense.amountCents, topExpense.billingCycle),
                            topExpense.currency,
                          )}
                          /mo
                        </span>
                      </div>
                    </div>
                  )}

                  {advisorInsights.length > 0 ? (
                    advisorInsights.slice(0, 2).map((insight) => (
                      <div
                        key={insight.id}
                        className="rounded-xl border border-border bg-background/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading font-semibold text-foreground">
                            {insight.title}
                          </span>
                          <Badge
                            variant={
                              insight.severity === 'high'
                                ? 'destructive'
                                : insight.severity === 'medium'
                                  ? 'warning'
                                  : 'default'
                            }
                          >
                            {insight.categoryLabel}
                          </Badge>
                        </div>
                        <p className="font-ui mt-1 text-[11px] text-muted-foreground">
                          {insight.description}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="font-ui text-xs text-muted-foreground">
                      Your active subscriptions currently show no overlaps or urgent trial alerts.
                    </p>
                  )}
                </CardContent>
              </Card>
            </section>

            {/* ATTENTION & RECENT PAYMENTS */}
            <section aria-label="Attention and recent payments" className="grid gap-5 lg:grid-cols-2">
              <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
                      Applications Requiring Attention
                    </CardTitle>
                    <CardDescription>
                      Failed payments, expiring trials, and verification conflicts
                    </CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.subscriptions}>
                      My Apps
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  {attentionItems.length === 0 ? (
                    <EmptyState
                      icon={ShieldAlert}
                      scriptAccent="clear status"
                      title="No applications need attention"
                      description="All imported services are in healthy billing and verification standing."
                      className="py-7"
                    />
                  ) : (
                    <div className="space-y-2">
                      {attentionItems.slice(0, 5).map(({ sub, reason, badge, variant, targetPath }) => (
                        <Link
                          key={sub.id}
                          to={targetPath}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-card"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ServiceAvatar
                              name={sub.name}
                              category={sub.category}
                              websiteUrl={sub.websiteUrl}
                              logoUrl={sub.logoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-heading truncate text-xs font-semibold text-foreground">
                                {sub.name}
                              </p>
                              <p className="font-ui truncate text-[11px] text-muted-foreground">
                                {reason}
                              </p>
                            </div>
                          </div>
                          <Badge variant={variant} className="shrink-0 text-[10px]">
                            {badge}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                      Recent Payments
                    </CardTitle>
                    <CardDescription>
                      Verified Razorpay transactions &amp; manually recorded confirmations
                    </CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.payments}>
                      Payments
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  {paymentsLoading ? (
                    <div className="space-y-2 py-2">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-12 animate-pulse rounded-xl border border-border bg-background/60"
                        />
                      ))}
                    </div>
                  ) : paymentsError ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/5 p-3 text-xs">
                      <span className="text-destructive">{paymentsError}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void loadOverviewExtras()}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : recentPaymentsFeed.length === 0 ? (
                    <EmptyState
                      icon={Wallet}
                      scriptAccent="no ledger yet"
                      title="No payment transactions yet"
                      description="Gateway-verified checkouts and manual payment records appear here."
                      action={
                        <Button asChild size="sm" variant="outline">
                          <Link to={ROUTES.payments}>Open Payments</Link>
                        </Button>
                      }
                      className="py-7"
                    />
                  ) : (
                    <div className="space-y-2">
                      {recentPaymentsFeed.map((tx) => (
                        <Link
                          key={tx.id}
                          to={ROUTES.payments}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-card"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-heading truncate text-xs font-semibold text-foreground">
                                {(tx.subscriptionId && subNameMap.get(tx.subscriptionId)) ||
                                  'Subscription Payment'}
                              </span>
                              <Badge
                                variant={
                                  tx.status === 'successful' || tx.status === 'completed'
                                    ? 'success'
                                    : tx.status === 'failed'
                                      ? 'destructive'
                                      : 'secondary'
                                }
                                className="text-[10px]"
                              >
                                {PAYMENT_STATUS_LABELS[tx.status] ?? tx.status}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                {tx.verificationSource === 'razorpay_verified'
                                  ? 'Gateway Verified'
                                  : 'Manual Record'}
                              </Badge>
                            </div>
                            <p className="font-numeric text-[11px] text-muted-foreground">
                              {tx.paidAt
                                ? `Paid ${formatShortDate(tx.paidAt)}`
                                : formatShortDate(tx.createdAt)}
                              {tx.paymentMethodSnapshot ? ` · ${tx.paymentMethodSnapshot}` : ''}
                            </p>
                          </div>
                          <span className="font-numeric shrink-0 text-xs font-semibold text-foreground">
                            {formatCurrencyFromCents(tx.amountCents, tx.currency)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>

            {/* SECTION 3, 4 & 5: Upcoming Renewals + Recently Added + Subscription Health Summary */}
            <section aria-label="Workspace feeds" className="relative grid gap-5 lg:grid-cols-3">
              <SectionAmbientGlow tone="orange" />

              {/* 3. Upcoming Renewals */}
              <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                      Upcoming Renewals
                    </CardTitle>
                    <CardDescription>Click a card to open full details</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.calendar}>
                      Calendar
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  {upcomingRenewals.length === 0 ? (
                    <EmptyState
                      icon={CalendarClock}
                      scriptAccent="clear horizon"
                      title="No upcoming renewals"
                      description="Active plans with future renewal dates appear here."
                      className="py-7"
                    />
                  ) : (
                    <div className="space-y-2">
                      {upcomingRenewals.map(({ sub, days }) => (
                        <Link
                          key={sub.id}
                          to={ROUTES.subscriptionDetail(sub.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-card"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ServiceAvatar
                              name={sub.name}
                              category={sub.category}
                              websiteUrl={sub.websiteUrl}
                              logoUrl={sub.logoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-heading truncate text-xs font-semibold text-foreground">
                                {sub.name}
                              </p>
                              <p className="font-numeric text-[11px] text-muted-foreground">
                                {formatShortDate(sub.nextBillingDate)} ·{' '}
                                {BILLING_CYCLE_LABELS[sub.billingCycle]}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-numeric text-xs font-semibold text-foreground">
                              {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                            </p>
                            <Badge
                              variant={
                                sub.status === 'trial'
                                  ? 'warning'
                                  : (days ?? 99) <= 3
                                    ? 'default'
                                    : 'secondary'
                              }
                              className="mt-0.5 text-[10px]"
                            >
                              {days === 0 ? 'Today' : `In ${days}d`}
                            </Badge>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 4. Recently Added Subscriptions */}
              <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                      Recently Added
                    </CardTitle>
                    <CardDescription>Latest entries in your workspace</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.subscriptions}>
                      My Apps
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="space-y-2">
                    {recentlyAdded.map((sub) => (
                      <Link
                        key={sub.id}
                        to={ROUTES.subscriptionDetail(sub.id)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-card"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ServiceAvatar
                            name={sub.name}
                            category={sub.category}
                            websiteUrl={sub.websiteUrl}
                            logoUrl={sub.logoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-heading truncate text-xs font-semibold text-foreground">
                              {sub.name}
                            </p>
                            <p className="font-numeric text-[11px] text-muted-foreground">
                              Added {formatShortDate(sub.createdAt)} ·{' '}
                              {SUBSCRIPTION_CATEGORY_LABELS[sub.category]}
                            </p>
                          </div>
                        </div>
                        <span className="font-numeric shrink-0 text-xs font-semibold text-foreground">
                          {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* 5. Subscription Health Summary */}
              <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <HeartPulse className="h-4 w-4 text-success" aria-hidden="true" />
                      Health Summary
                    </CardTitle>
                    <CardDescription>
                      {healthSummary.avg !== null
                        ? `Avg ${healthSummary.avg}/100 across ${healthSummary.totalScored} scored`
                        : 'Self-reported value scores'}
                    </CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    <Link to={ROUTES.valueEngine}>
                      Score
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  {healthSummary.items.length === 0 ? (
                    <EmptyState
                      icon={HeartPulse}
                      scriptAccent="rate value"
                      title="No subscriptions scored"
                      description="Evaluate usage, importance, and satisfaction in the Value Engine to track Health Scores."
                      action={
                        <Button asChild variant="outline" size="sm">
                          <Link to={ROUTES.valueEngine}>Open Value Engine</Link>
                        </Button>
                      }
                      className="py-7"
                    />
                  ) : (
                    <div className="space-y-2.5">
                      {healthSummary.items.map((sub) => {
                        const ev = sub.evaluation!
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSelectedSub(sub)}
                            className="w-full rounded-xl border border-border bg-background/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-card"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-heading font-semibold text-foreground">
                                {sub.name}
                              </span>
                              <span className="font-numeric font-bold text-foreground">
                                {ev.score}/100
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  ev.score >= 80
                                    ? 'bg-success'
                                    : ev.score >= 60
                                      ? 'bg-emerald-500'
                                      : ev.score >= 40
                                        ? 'bg-primary'
                                        : 'bg-destructive',
                                )}
                                style={{ width: `${ev.score}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {ev.classification}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>
          </>
        )}

        {(addModalOpen || editingSub) && (
          <SubscriptionFormModal
            key={editingSub?.id ?? 'new'}
            open={addModalOpen || Boolean(editingSub)}
            onOpenChange={(open) => {
              if (!open) {
                setAddModalOpen(false)
                setEditingSub(null)
              }
            }}
            initialValue={editingSub}
            existingSubscriptions={subscriptions}
            defaultCurrency={preferredCurrency}
            monthlyBudgetCents={monthlyBudgetCents}
            onSubmit={handleSave}
          />
        )}

        <SubscriptionDetailModal
          subscription={selectedSub}
          open={Boolean(selectedSub)}
          onOpenChange={(open) => {
            if (!open) setSelectedSub(null)
          }}
          onEdit={(sub) => {
            setSelectedSub(null)
            setEditingSub(sub)
          }}
          onDelete={(sub) => {
            void deleteSubscription(sub.id).then((res) => {
              if (res.error) {
                notify({
                  title: 'Delete failed',
                  description: res.error.message,
                  variant: 'error',
                })
                return
              }
              setSelectedSub(null)
              notify({ title: `${sub.name} deleted`, variant: 'info' })
            })
          }}
        />
      </div>
    </AppLayout>
  )
}
