import {
  ArrowRight,
  CalendarClock,
  CreditCard,
  DollarSign,
  HeartPulse,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  ROUTES,
  SUBSCRIPTION_CATEGORY_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type { CreateSubscriptionInput, SelectOption, Subscription } from '@/types'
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
  const [isRefreshing, setIsRefreshing] = useState(false)

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)

  useEffect(() => {
    let active = true
    const loadPrefs = () => {
      void intelligenceService
        .getPreferences(user?.id ?? null, user?.email ?? '')
        .then((res) => {
          if (!active || res.error || !res.data) return
          setDisplayName(res.data.fullName)
          setPreferredCurrency(res.data.defaultCurrency || DEFAULT_CURRENCY)
          setMonthlyBudgetCents(res.data.monthlyBudgetCents)
        })
    }
    loadPrefs()
    window.addEventListener('subpilot:subscriptions-changed', loadPrefs)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', loadPrefs)
    }
  }, [user?.email, user?.id])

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
    await refresh()
    setIsRefreshing(false)
    notify({ title: 'Dashboard refreshed', variant: 'info', durationMs: 2500 })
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
              <Link to={ROUTES.import}>Import &amp; Gmail</Link>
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
              Quick Add Subscription
            </Button>
          </div>
        </div>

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
                label="Total Monthly Spending"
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
                label="Estimated Yearly Spending"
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
                label="Active Subscriptions"
                value={String(summary.activeCount)}
                numericValue={summary.activeCount}
                formatNumericValue={(count) => String(count)}
                description={
                  canceledCount > 0
                    ? `${summary.trialCount} trial(s) · ${canceledCount} canceled excluded`
                    : `${summary.trialCount} active trial(s)`
                }
                icon={CreditCard}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Upcoming Renewals"
                value={String(summary.upcomingRenewalsCount)}
                numericValue={summary.upcomingRenewalsCount}
                formatNumericValue={(count) => String(count)}
                description="Due within the next 14 days"
                icon={CalendarClock}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Payment Failures"
                value={String(summary.paymentFailedCount)}
                numericValue={summary.paymentFailedCount}
                formatNumericValue={(count) => String(count)}
                description={
                  summary.paymentFailedCount > 0
                    ? 'Review in Payment Center'
                    : 'All active bills clear'
                }
                icon={ShieldAlert}
                trend={
                  summary.paymentFailedCount > 0
                    ? { label: 'Action needed', tone: 'negative' }
                    : undefined
                }
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Potential Annual Savings"
                value={formatCurrencyFromCents(
                  summary.potentialAnnualSavingsCents,
                  summary.currency,
                )}
                numericValue={summary.potentialAnnualSavingsCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Flagged low-value & trials"
                icon={TrendingDown}
                trend={
                  summary.potentialAnnualSavingsCents > 0
                    ? { label: 'Reviewable', tone: 'positive' }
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
                    <CardDescription>Click a card to inspect details</CardDescription>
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
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSub(sub)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-card"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ServiceAvatar name={sub.name} category={sub.category} size="sm" />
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
                        </button>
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
                      Manage
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="space-y-2">
                    {recentlyAdded.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSub(sub)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-card"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ServiceAvatar name={sub.name} category={sub.category} size="sm" />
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
                      </button>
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
