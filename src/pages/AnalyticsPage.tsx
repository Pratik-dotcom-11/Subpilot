import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarRange,
  Download,
  FileSpreadsheet,
  Info,
  PieChart,
  ReceiptText,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BillingFrequencyPieChart,
  CategoryDonutChart,
  HealthDistributionBarChart,
  ProviderSpendBarChart,
  SpendTrendChart,
  SubscriptionCountLineChart,
} from '@/components/charts'
import { EmptyState, ErrorState, SectionAmbientGlow, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  buildMonthlySubscriptionReport,
  computeActualRecordedExpenses,
  computeBillingFrequencyDistribution,
  computeHealthDistribution,
  computeSpendByCategory,
  computeSpendingByProvider,
  computeSpendTrajectory,
  computeSubscriptionCountTimeline,
  computeSubscriptionSummary,
  filterPriceChangesInRange,
  resolveDateRange,
  serializeMonthlyReportToCsv,
  type DateRangePreset,
  type RecordedRenewalItem,
} from '@/features/analytics'
import { getTodayIsoInTimezone } from '@/features/calendar'
import { calculatePriceChangeMetrics, formatSignedPercentage } from '@/features/price-intelligence'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { DEFAULT_CURRENCY, ROUTES, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const DATE_PRESETS: readonly { id: DateRangePreset; label: string }[] = [
  { id: '30d', label: 'Last 30 days' },
  { id: '3m', label: 'Last 3 months' },
  { id: '6m', label: 'Last 6 months' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'custom', label: 'Custom date range' },
]

export function AnalyticsPage() {
  const { user, isConfigured } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, priceHistory, userTimezone, isLoading, error, refresh } =
    useSubscriptions()

  const todayIso = useMemo(() => getTodayIsoInTimezone(userTimezone), [userTimezone])

  const [preset, setPreset] = useState<DateRangePreset>('6m')
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date()
    d.setMonth(d.getMonth() - 3)
    return d.toISOString().slice(0, 10)
  })
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().slice(0, 10))
  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [selectedCurrency, setSelectedCurrency] = useState<string | undefined>(undefined)

  const [renewalRecords, setRenewalRecords] = useState<RecordedRenewalItem[]>([])
  const [recordsLoading, setRecordsLoading] = useState(true)
  const [recordsError, setRecordsError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      intelligenceService.listRenewalRecords(user?.id ?? null),
    ]).then(([prefRes, recRes]) => {
      if (!active) return
      setRecordsLoading(false)
      if (!prefRes.error && prefRes.data?.defaultCurrency) {
        setPreferredCurrency(prefRes.data.defaultCurrency)
      }
      if (recRes.error) {
        setRecordsError(recRes.error.message)
      } else {
        setRecordsError(null)
        setRenewalRecords(recRes.data ?? [])
      }
    })
    return () => {
      active = false
    }
  }, [user?.email, user?.id])

  const isCustomInvalid = preset === 'custom' && Boolean(customStart && customEnd && customStart > customEnd)

  const activeRange = useMemo(
    () => resolveDateRange(preset, todayIso, customStart, customEnd),
    [customEnd, customStart, preset, todayIso],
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
  const actualExpenses = useMemo(
    () => computeActualRecordedExpenses(renewalRecords, activeRange, displayCurrency),
    [activeRange, displayCurrency, renewalRecords],
  )
  const categoryData = useMemo(
    () => computeSpendByCategory(currencyScopedSubs),
    [currencyScopedSubs],
  )
  const providerData = useMemo(
    () => computeSpendingByProvider(currencyScopedSubs),
    [currencyScopedSubs],
  )
  const frequencyData = useMemo(
    () => computeBillingFrequencyDistribution(currencyScopedSubs),
    [currencyScopedSubs],
  )
  const countTimelineData = useMemo(
    () => computeSubscriptionCountTimeline(currencyScopedSubs, activeRange),
    [activeRange, currencyScopedSubs],
  )
  const healthDistributionData = useMemo(
    () => computeHealthDistribution(currencyScopedSubs),
    [currencyScopedSubs],
  )
  const forecastHorizonMonths = preset === '12m' ? 12 : preset === '3m' || preset === '30d' ? 3 : 6
  const forecastData = useMemo(
    () => computeSpendTrajectory(currencyScopedSubs, forecastHorizonMonths),
    [currencyScopedSubs, forecastHorizonMonths],
  )
  const rangePriceChanges = useMemo(
    () => filterPriceChangesInRange(priceHistory, activeRange),
    [activeRange, priceHistory],
  )

  const authenticatedUserId = user?.id ?? (!isConfigured ? 'local-workspace' : '')

  const monthlyReport = useMemo(() => {
    if (!authenticatedUserId) return null
    return buildMonthlySubscriptionReport({
      subscriptions,
      priceHistory,
      renewalRecords,
      authenticatedUserId,
      currency: displayCurrency,
      todayIso,
      range: activeRange,
      categoryLabels: SUBSCRIPTION_CATEGORY_LABELS,
    })
  }, [
    activeRange,
    authenticatedUserId,
    displayCurrency,
    priceHistory,
    renewalRecords,
    subscriptions,
    todayIso,
  ])

  const handleExportCsv = () => {
    if (!authenticatedUserId || !monthlyReport) {
      notify({
        title: 'Sign in required',
        description: 'Only authenticated users can export their scoped subscription report.',
        variant: 'error',
      })
      return
    }
    try {
      const csv = serializeMonthlyReportToCsv(monthlyReport, authenticatedUserId)
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `subpilot-monthly-report-${todayIso.slice(0, 7)}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      notify({
        title: 'Monthly report exported',
        description: `Downloaded CSV scoped to your account (${displayCurrency}).`,
        variant: 'success',
      })
    } catch (err) {
      notify({
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Unable to generate CSV export.',
        variant: 'error',
      })
    }
  }

  const combinedLoading = isLoading || recordsLoading

  return (
    <AppLayout
      title="Analytics"
      subtitle="Deep breakdown of actual recorded expenses, projected recurring costs, and exportable monthly reports."
      backgroundVariant="insights"
    >
      <div className="space-y-6">
        {/* Top Title + Date Range Filters + Export */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Expense{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Analytics &amp; Reports.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Historical actuals are separated cleanly from calculated projections ({activeRange.label}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.valueEngine}>Value Engine</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.insights}>Insights</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.simulator}>Savings Simulator</Link>
            </Button>
            {availableCurrencies.length > 1 && (
              <div
                className="inline-flex rounded-lg border border-border bg-background/80 p-0.5"
                role="group"
                aria-label="Filter analytics currency"
              >
                {availableCurrencies.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedCurrency(code)}
                    className={cn(
                      'font-numeric rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      displayCurrency === code
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
            <Button
              type="button"
              size="sm"
              onClick={handleExportCsv}
              disabled={combinedLoading || !monthlyReport}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV Report
            </Button>
          </div>
        </div>

        {/* Date Filter Bar */}
        <Card>
          <CardContent className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <CalendarRange className="h-3.5 w-3.5 text-primary" />
                Range:
              </span>
              {DATE_PRESETS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreset(opt.id)}
                  className={cn(
                    'font-ui rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    preset === opt.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {preset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  aria-label="Custom range start date"
                  className="h-8 w-36 text-xs"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  aria-label="Custom range end date"
                  className="h-8 w-36 text-xs"
                />
                {isCustomInvalid && (
                  <span className="text-xs font-medium text-destructive">
                    Start date must be before end date.
                  </span>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top-level Error State */}
        {(error || recordsError) && (
          <ErrorState
            title="Unable to load complete analytics"
            message={error?.message ?? recordsError ?? 'An unexpected error occurred.'}
            onRetry={() => void refresh()}
          />
        )}

        {/* 1, 2 & 9: Actual vs Projected KPIs + Potential Savings */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Actual Recorded Expenses"
            value={formatCurrencyFromCents(actualExpenses.totalCents, displayCurrency)}
            numericValue={actualExpenses.totalCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, displayCurrency)}
            description={`${actualExpenses.count} recorded paid charge(s) (${activeRange.label})`}
            icon={ReceiptText}
            trend={{ label: 'Actual Paid', tone: 'neutral' }}
            isLoading={combinedLoading}
          />
          <StatCard
            label="Monthly Spending (Projected)"
            value={formatCurrencyFromCents(summary.monthlySpendCents, displayCurrency)}
            numericValue={summary.monthlySpendCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, displayCurrency)}
            description="Normalized monthly equivalent of active plans"
            icon={TrendingUp}
            isLoading={combinedLoading}
          />
          <StatCard
            label="Annualized Spending (Projected)"
            value={formatCurrencyFromCents(summary.annualProjectedCents, displayCurrency)}
            numericValue={summary.annualProjectedCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, displayCurrency)}
            description="Calculated 12-mo projection (not spent)"
            icon={PieChart}
            isLoading={combinedLoading}
          />
          <StatCard
            label="Potential Annual Savings"
            value={formatCurrencyFromCents(summary.potentialAnnualSavingsCents, displayCurrency)}
            numericValue={summary.potentialAnnualSavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, displayCurrency)}
            description="Review/Low Value plans & active trials"
            icon={TrendingDown}
            trend={
              summary.potentialAnnualSavingsCents > 0
                ? { label: 'Opportunity', tone: 'positive' }
                : undefined
            }
            isLoading={combinedLoading}
          />
        </div>

        {/* Clarity Callout distinguishing actuals vs projections */}
        <p className="font-ui flex items-center gap-2 rounded-xl border border-border bg-card/80 px-4 py-2.5 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 text-primary" />
          <span>
            <strong className="text-foreground">Actual vs. Projected clarity:</strong> Annualized
            and monthly equivalents reflect calculated recurring commitments across active plans —
            not money already debited. Only completed payment entries in{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">renewal_records</code> count
            as Actual Recorded Expenses.
          </span>
        </p>

        {/* Empty Workspace State */}
        {!combinedLoading && subscriptions.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            scriptAccent="no analytics data yet"
            title="Add subscriptions to unlock Analytics & Reports"
            description="Once you track active subscriptions, Subpilot builds category donuts, provider bars, billing pie charts, timelines, forecasts, and exportable CSV reports."
            action={
              <Button asChild size="sm">
                <Link to={ROUTES.subscriptions}>Add Subscriptions</Link>
              </Button>
            }
          />
        ) : (
          <>
            {/* Charts Row 1: Area Chart (10. Forecast) & Donut Chart (3. Category) */}
            <div className="relative grid gap-5 lg:grid-cols-2">
              <SectionAmbientGlow tone="dual" withDots />
              <SpendTrendChart
                data={forecastData}
                currency={displayCurrency}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
              <CategoryDonutChart
                data={categoryData}
                currency={displayCurrency}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
            </div>

            {/* Charts Row 2: Bar Chart (4. Provider) & Pie Chart (5. Frequency) */}
            <div className="grid gap-5 lg:grid-cols-2">
              <ProviderSpendBarChart
                data={providerData}
                currency={displayCurrency}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
              <BillingFrequencyPieChart
                data={frequencyData}
                currency={displayCurrency}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
            </div>

            {/* Charts Row 3: Line Chart (6. Count Over Time) & Bar Chart (8. Health Distribution) */}
            <div className="grid gap-5 lg:grid-cols-2">
              <SubscriptionCountLineChart
                data={countTimelineData}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
              <HealthDistributionBarChart
                data={healthDistributionData}
                isLoading={combinedLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
            </div>

            {/* 7. Recorded Price Changes + Monthly Report Preview */}
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Price Changes in Range */}
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Price Changes ({activeRange.label})</CardTitle>
                  <CardDescription>
                    User-recorded price adjustments within your selected date window
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {rangePriceChanges.length === 0 ? (
                    <EmptyState
                      icon={TrendingUp}
                      scriptAccent="stable pricing"
                      title="No price changes in this date range"
                      description="Price edits recorded during the active filter window appear here."
                      className="py-8"
                    />
                  ) : (
                    <div className="divide-y divide-border">
                      {rangePriceChanges.map((entry) => {
                        const metrics = calculatePriceChangeMetrics(
                          entry.previousAmountCents,
                          entry.newAmountCents,
                        )
                        const isIncrease = metrics.direction === 'increase'
                        return (
                          <Link
                            key={entry.id}
                            to={ROUTES.subscriptionDetail(entry.subscriptionId)}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs transition-colors hover:bg-surface-elevated/40"
                          >
                            <div>
                              <p className="font-heading font-semibold text-foreground hover:underline">
                                {entry.subscriptionName}
                              </p>
                              <p className="font-numeric text-[11px] text-muted-foreground">
                                {formatShortDate(entry.effectiveOn)} ·{' '}
                                {formatCurrencyFromCents(
                                  metrics.previousAmountCents,
                                  entry.currency,
                                )}{' '}
                                → {formatCurrencyFromCents(metrics.newAmountCents, entry.currency)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  'font-numeric inline-flex items-center gap-0.5 font-bold',
                                  isIncrease ? 'text-destructive' : 'text-success',
                                )}
                              >
                                {isIncrease ? (
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowDownRight className="h-3.5 w-3.5" />
                                )}
                                {isIncrease ? '+' : '-'}
                                {formatCurrencyFromCents(
                                  metrics.absoluteDifferenceCents,
                                  entry.currency,
                                )}
                              </span>
                              <Badge
                                variant={isIncrease ? 'destructive' : 'success'}
                                className="font-numeric text-[10px]"
                              >
                                {formatSignedPercentage(metrics.percentageDifference)}
                              </Badge>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Monthly Subscription Report Preview + CSV Export */}
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
                      Monthly Subscription Report
                    </CardTitle>
                    <CardDescription>
                      Scoped exclusively to your authenticated account ({displayCurrency})
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportCsv}
                    disabled={!monthlyReport}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV
                  </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                  {monthlyReport ? (
                    <>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Projected Monthly</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                            {formatCurrencyFromCents(
                              monthlyReport.totalMonthlyExpensesCents,
                              monthlyReport.currency,
                            )}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Projected Annualized</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                            {formatCurrencyFromCents(
                              monthlyReport.annualizedRecurringExpensesCents,
                              monthlyReport.currency,
                            )}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Active Plans</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                            {monthlyReport.activeSubscriptionsCount} ({monthlyReport.trialSubscriptionsCount}{' '}
                            trial)
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Health Summary</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                            {monthlyReport.healthSummary.averageScore !== null
                              ? `${monthlyReport.healthSummary.averageScore}/100 avg`
                              : 'Not rated'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Upcoming (30d)</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                            {monthlyReport.upcomingRenewals.length} renewal(s)
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] text-muted-foreground">Potential Savings</p>
                          <p className="font-numeric mt-0.5 text-sm font-bold text-success">
                            {formatCurrencyFromCents(
                              monthlyReport.potentialAnnualSavingsCents,
                              monthlyReport.currency,
                            )}
                            /yr
                          </p>
                        </div>
                      </div>

                      {monthlyReport.categoryBreakdown.length > 0 && (
                        <div className="rounded-xl border border-border bg-background/50 p-3">
                          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Category Breakdown
                          </p>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {monthlyReport.categoryBreakdown.map((cat) => (
                              <div
                                key={cat.category}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="text-muted-foreground">{cat.category}</span>
                                <span className="font-numeric font-semibold text-foreground">
                                  {formatCurrencyFromCents(cat.monthlyCents, monthlyReport.currency)}/mo (
                                  {cat.sharePercent}%)
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Sign in to generate and export your monthly subscription report.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}
