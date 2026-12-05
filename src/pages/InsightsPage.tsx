import {
  ArrowDownRight,
  ArrowUpRight,
  HeartPulse,
  Info,
  PieChart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CategoryBreakdownChart, SpendTrendChart } from '@/components/charts'
import { DropdownSelect, EmptyState, SectionAmbientGlow, ServiceAvatar, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
} from '@/features/analytics'
import {
  calculatePriceChangeMetrics,
  formatSignedPercentage,
} from '@/features/price-intelligence'
import { useSubscriptions } from '@/features/subscriptions'
import { ValueEngineWorkspace } from '@/features/value-engine'
import { AppLayout } from '@/layouts/AppLayout'
import { ROUTES, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { SelectOption } from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const HORIZON_OPTIONS: readonly SelectOption<string>[] = [
  { value: '3', label: 'Next 3 months' },
  { value: '6', label: 'Next 6 months' },
  { value: '12', label: 'Next 12 months' },
]

export function InsightsPage() {
  const { subscriptions, priceHistory, isLoading, error, refresh } = useSubscriptions()
  const [horizonMonths, setHorizonMonths] = useState('6')

  const summary = useMemo(() => computeSubscriptionSummary(subscriptions), [subscriptions])
  const categoryData = useMemo(() => computeSpendByCategory(subscriptions), [subscriptions])
  const trajectoryData = useMemo(
    () => computeSpendTrajectory(subscriptions, Number.parseInt(horizonMonths, 10) || 6),
    [horizonMonths, subscriptions],
  )

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'active' || s.status === 'trial'),
    [subscriptions],
  )

  const expensiveSubs = useMemo(() => {
    return [...activeSubs]
      .sort(
        (a, b) =>
          normalizeToAnnualCents(b.amountCents, b.billingCycle) -
          normalizeToAnnualCents(a.amountCents, a.billingCycle),
      )
      .slice(0, 5)
  }, [activeSubs])

  const averageHealthScore = useMemo(() => {
    const scored = activeSubs.filter((s) => Boolean(s.evaluation))
    if (scored.length === 0) return null
    return Math.round(
      scored.reduce((sum, s) => sum + (s.evaluation?.score ?? 0), 0) / scored.length,
    )
  }, [activeSubs])

  return (
    <AppLayout
      title="Insights"
      subtitle="Understand your recurring spending and discover where your money goes."
      backgroundVariant="insights"
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Financial clarity &amp;{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                value intelligence.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Understand your recurring spending and discover where your money goes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <DropdownSelect
                value={horizonMonths}
                onValueChange={setHorizonMonths}
                options={HORIZON_OPTIONS}
                ariaLabel="Projection window"
              />
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.analytics}>Analytics &amp; CSV Report →</Link>
            </Button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Normalized Monthly Spend"
            value={formatCurrencyFromCents(summary.monthlySpendCents, summary.currency)}
            numericValue={summary.monthlySpendCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
            description="Equivalent monthly total across active plans"
            icon={TrendingUp}
            isLoading={isLoading}
          />
          <StatCard
            label="Annualized Expenses"
            value={formatCurrencyFromCents(summary.annualProjectedCents, summary.currency)}
            numericValue={summary.annualProjectedCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
            description="Projected 12-month recurring commitment"
            icon={PieChart}
            isLoading={isLoading}
          />
          <StatCard
            label="Potential Annual Savings"
            value={formatCurrencyFromCents(summary.potentialAnnualSavingsCents, summary.currency)}
            numericValue={summary.potentialAnnualSavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
            description="From review candidates & active trials"
            icon={TrendingDown}
            isLoading={isLoading}
          />
          <StatCard
            label="Average Health Score"
            value={averageHealthScore !== null ? `${averageHealthScore}/100` : 'Not rated'}
            numericValue={averageHealthScore ?? undefined}
            formatNumericValue={(v) => `${v}/100`}
            description="Across self-evaluated subscriptions"
            icon={HeartPulse}
            isLoading={isLoading}
          />
        </div>

        {/* Charts */}
        <div className="relative grid gap-5 lg:grid-cols-2">
          <SectionAmbientGlow tone="neutral" withDots />
          <SpendTrendChart
            data={trajectoryData}
            currency={summary.currency}
            isLoading={isLoading}
            errorMessage={error?.message}
            onRetry={() => void refresh()}
          />
          <CategoryBreakdownChart
            data={categoryData}
            currency={summary.currency}
            isLoading={isLoading}
            errorMessage={error?.message}
            onRetry={() => void refresh()}
          />
        </div>

        {/* Subscription Value Engine */}
        <div className="relative">
          <SectionAmbientGlow tone="dual" />
          <ValueEngineWorkspace compact />
        </div>

        {/* Most Expensive Subscriptions & Historical Price Changes */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Most Expensive Subscriptions</CardTitle>
              <CardDescription>Ranked by annualized cost across active plans</CardDescription>
            </CardHeader>
            <CardContent>
              {expensiveSubs.length === 0 ? (
                <p className="font-ui py-6 text-center text-xs text-muted-foreground">
                  No active subscriptions to rank yet.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {expensiveSubs.map((sub, idx) => {
                    const annualCents = normalizeToAnnualCents(sub.amountCents, sub.billingCycle)
                    const monthlyCents = normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
                    return (
                      <div key={sub.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-numeric w-5 text-xs font-semibold text-muted-foreground">
                            #{idx + 1}
                          </span>
                          <ServiceAvatar name={sub.name} category={sub.category} size="sm" />
                          <div className="min-w-0">
                            <p className="font-heading truncate text-xs font-semibold text-foreground">
                              {sub.name}
                            </p>
                            <p className="font-ui text-[11px] text-muted-foreground">
                              {SUBSCRIPTION_CATEGORY_LABELS[sub.category]}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-numeric text-xs font-bold text-foreground">
                            {formatCurrencyFromCents(annualCents, sub.currency)}/yr
                          </p>
                          <p className="font-numeric text-[11px] text-muted-foreground">
                            {formatCurrencyFromCents(monthlyCents, sub.currency)}/mo
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Historical Price Changes</CardTitle>
              <CardDescription>
                Recorded automatically whenever a subscription price is edited
              </CardDescription>
            </CardHeader>
            <CardContent>
              {priceHistory.length === 0 ? (
                <EmptyState
                  icon={TrendingUp}
                  scriptAccent="no recorded hikes"
                  title="No price changes recorded yet"
                  description="When you update a subscription's price in Edit details, the previous and new amounts are logged here."
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  <div className="divide-y divide-border">
                    {priceHistory.map((entry) => {
                      const metrics = calculatePriceChangeMetrics(
                        entry.previousAmountCents,
                        entry.newAmountCents,
                      )
                      const isIncrease = metrics.direction === 'increase'
                      return (
                        <Link
                          key={entry.id}
                          to={ROUTES.subscriptionDetail(entry.subscriptionId)}
                          className="flex flex-wrap items-center justify-between gap-3 py-2.5 transition-colors hover:bg-surface-elevated/40"
                        >
                          <div>
                            <p className="font-heading text-xs font-semibold text-foreground hover:underline">
                              {entry.subscriptionName}
                            </p>
                            <p className="font-numeric text-[11px] text-muted-foreground">
                              Effective {formatShortDate(entry.effectiveOn)} ·{' '}
                              {formatCurrencyFromCents(metrics.previousAmountCents, entry.currency)}{' '}
                              → {formatCurrencyFromCents(metrics.newAmountCents, entry.currency)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'font-numeric inline-flex items-center gap-0.5 text-xs font-bold',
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
                  <p className="font-ui flex items-center gap-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                    <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
                    Only includes user-recorded changes or supported verified integrations.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}
