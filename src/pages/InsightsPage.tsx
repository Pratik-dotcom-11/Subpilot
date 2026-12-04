import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  HeartPulse,
  Info,
  PieChart,
  ShieldCheck,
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
  computeHealthEvaluation,
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
  getEvaluationBreakdown,
} from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type {
  AffordabilityLevel,
  ImportanceLevel,
  SelectOption,
  UsageFrequency,
} from '@/types'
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

const USAGE_OPTIONS: readonly SelectOption<UsageFrequency>[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'rarely', label: 'Rarely' },
  { value: 'unused', label: 'Unused' },
]

const IMPORTANCE_OPTIONS: readonly SelectOption<ImportanceLevel>[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

const AFFORDABILITY_OPTIONS: readonly SelectOption<AffordabilityLevel>[] = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'tight', label: 'Tight' },
]

const SATISFACTION_OPTIONS: readonly SelectOption<string>[] = [
  { value: '5', label: '5 / 5 — Essential' },
  { value: '4', label: '4 / 5 — Satisfied' },
  { value: '3', label: '3 / 5 — Neutral' },
  { value: '2', label: '2 / 5 — Underwhelming' },
  { value: '1', label: '1 / 5 — Poor' },
]

export function InsightsPage() {
  const { subscriptions, priceHistory, isLoading, error, refresh, saveEvaluation } =
    useSubscriptions()
  const { notify } = useNotifications()
  const [horizonMonths, setHorizonMonths] = useState('6')
  const [selectedSubId, setSelectedSubId] = useState<string>('')
  const [usageFreq, setUsageFreq] = useState<UsageFrequency>('weekly')
  const [importance, setImportance] = useState<ImportanceLevel>('medium')
  const [satisfaction, setSatisfaction] = useState('4')
  const [affordability, setAffordability] = useState<AffordabilityLevel>('comfortable')
  const [isSavingEval, setIsSavingEval] = useState(false)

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

  const activeTargetSub = useMemo(() => {
    if (activeSubs.length === 0) return null
    return activeSubs.find((s) => s.id === selectedSubId) ?? activeSubs[0] ?? null
  }, [activeSubs, selectedSubId])

  const handleSelectSubForEval = (id: string) => {
    setSelectedSubId(id)
    const found = activeSubs.find((s) => s.id === id)
    if (found?.evaluation) {
      setUsageFreq(found.evaluation.usageFrequency)
      setImportance(found.evaluation.importance)
      setSatisfaction(String(found.evaluation.satisfaction))
      setAffordability(found.evaluation.affordability)
    } else {
      setUsageFreq('weekly')
      setImportance('medium')
      setSatisfaction('4')
      setAffordability('comfortable')
    }
  }

  const liveEvalPreview = useMemo(() => {
    const factors = {
      usageFrequency: usageFreq,
      importance,
      satisfaction: Number.parseInt(satisfaction, 10) || 4,
      affordability,
    }
    return {
      evaluation: computeHealthEvaluation(factors),
      breakdown: getEvaluationBreakdown(factors),
    }
  }, [affordability, importance, satisfaction, usageFreq])

  const handleSaveEvaluation = async () => {
    if (!activeTargetSub) return
    setIsSavingEval(true)
    const res = await saveEvaluation(activeTargetSub.id, {
      usageFrequency: usageFreq,
      importance,
      satisfaction: Number.parseInt(satisfaction, 10) || 4,
      affordability,
    })
    setIsSavingEval(false)
    if (res.error) {
      notify({
        title: 'Could not save evaluation',
        description: res.error.message,
        variant: 'error',
      })
      return
    }
    notify({
      title: `Scored ${activeTargetSub.name}`,
      description: `${res.data?.score ?? liveEvalPreview.evaluation.score}/100 · ${res.data?.classification ?? liveEvalPreview.evaluation.classification}`,
      variant: 'success',
    })
  }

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
          <div className="w-full sm:w-44">
            <DropdownSelect
              value={horizonMonths}
              onValueChange={setHorizonMonths}
              options={HORIZON_OPTIONS}
              ariaLabel="Projection window"
            />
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
          <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                  Subscription Value Engine
                </CardTitle>
                <CardDescription>
                  Evaluate each subscription across usage frequency, importance, satisfaction, and
                  affordability.
                </CardDescription>
              </div>
              <Badge variant="outline">User-evaluated · Not automatic usage tracking</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {activeSubs.length === 0 ? (
              <EmptyState
                icon={HeartPulse}
                scriptAccent="evaluate your stack"
                title="No subscriptions to score yet"
                description="Add recurring services in Subscriptions to generate Health Scores."
                action={
                  <Button asChild size="sm">
                    <Link to={ROUTES.subscriptions}>Go to Subscriptions</Link>
                  </Button>
                }
                className="py-8"
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Left selector list */}
                <div className="space-y-2 lg:col-span-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Select Subscription ({activeSubs.length})
                  </p>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {activeSubs.map((sub) => {
                      const isSelected = activeTargetSub?.id === sub.id
                      const ev = sub.evaluation
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleSelectSubForEval(sub.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all',
                            isSelected
                              ? 'border-primary bg-primary/[0.06]'
                              : 'border-border bg-background/60 hover:border-border-strong',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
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
                          {ev ? (
                            <Badge
                              variant={
                                ev.score >= 75 || ev.score >= 55
                                  ? 'success'
                                  : ev.score >= 35
                                    ? 'warning'
                                    : 'destructive'
                              }
                            >
                              <span className="font-numeric">{ev.score}/100</span>
                            </Badge>
                          ) : (
                            <Badge variant="outline">Unscored</Badge>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Right scoring inspector & editor */}
                {activeTargetSub && (
                  <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <p className="font-heading text-sm font-bold text-foreground">
                          {activeTargetSub.name}
                        </p>
                        <p className="font-numeric text-xs text-muted-foreground">
                          {formatCurrencyFromCents(
                            activeTargetSub.amountCents,
                            activeTargetSub.currency,
                          )}{' '}
                          · {BILLING_CYCLE_LABELS[activeTargetSub.billingCycle]}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge
                          variant={
                            liveEvalPreview.evaluation.classification === 'High Value' ||
                            liveEvalPreview.evaluation.classification === 'Good Value'
                              ? 'success'
                              : liveEvalPreview.evaluation.classification === 'Review Recommended'
                                ? 'warning'
                                : 'destructive'
                          }
                        >
                          <span className="font-numeric text-sm font-bold">
                            {liveEvalPreview.evaluation.score}/100
                          </span>
                          <span>· {liveEvalPreview.evaluation.classification}</span>
                        </Badge>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                          Usage Frequency
                        </span>
                        <DropdownSelect
                          value={usageFreq}
                          onValueChange={setUsageFreq}
                          options={USAGE_OPTIONS}
                          ariaLabel="Usage Frequency"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                          Importance
                        </span>
                        <DropdownSelect
                          value={importance}
                          onValueChange={setImportance}
                          options={IMPORTANCE_OPTIONS}
                          ariaLabel="Importance"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                          Satisfaction
                        </span>
                        <DropdownSelect
                          value={satisfaction}
                          onValueChange={setSatisfaction}
                          options={SATISFACTION_OPTIONS}
                          ariaLabel="Satisfaction"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                          Affordability
                        </span>
                        <DropdownSelect
                          value={affordability}
                          onValueChange={setAffordability}
                          options={AFFORDABILITY_OPTIONS}
                          ariaLabel="Affordability"
                        />
                      </div>
                    </div>

                    {/* Transparent Factor Points */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {liveEvalPreview.breakdown.map((factor) => (
                        <div
                          key={factor.label}
                          className="rounded-lg border border-border bg-card px-2.5 py-2"
                        >
                          <p className="text-[10px] text-muted-foreground">{factor.label}</p>
                          <p className="font-numeric mt-0.5 text-xs font-bold text-foreground">
                            {factor.points}/{factor.maxPoints}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-border bg-card p-3 text-xs">
                      <p className="font-medium text-foreground">
                        {liveEvalPreview.evaluation.rationale}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        Suggested action: {liveEvalPreview.evaluation.suggestedAction}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Info className="h-3.5 w-3.5 text-primary" />
                        Calculated from your inputs; never automatic monitoring.
                      </span>
                      <Button
                        size="sm"
                        isLoading={isSavingEval}
                        onClick={() => void handleSaveEvaluation()}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Save evaluation
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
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
                <div className="divide-y divide-border">
                  {priceHistory.map((entry) => {
                    const isIncrease = entry.newAmountCents > entry.previousAmountCents
                    return (
                      <div key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div>
                          <p className="font-heading text-xs font-semibold text-foreground">
                            {entry.subscriptionName}
                          </p>
                          <p className="font-numeric text-[11px] text-muted-foreground">
                            Effective {formatShortDate(entry.effectiveOn)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-numeric text-xs text-muted-foreground line-through">
                            {formatCurrencyFromCents(entry.previousAmountCents, entry.currency)}
                          </span>
                          <span
                            className={cn(
                              'font-numeric inline-flex items-center gap-1 text-xs font-bold',
                              isIncrease ? 'text-destructive' : 'text-success',
                            )}
                          >
                            {isIncrease ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownRight className="h-3.5 w-3.5" />
                            )}
                            {formatCurrencyFromCents(entry.newAmountCents, entry.currency)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}
