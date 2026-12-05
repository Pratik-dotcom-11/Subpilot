import {
  CheckCircle2,
  HeartPulse,
  Info,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ServiceAvatar, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useSubscriptions } from '@/features/subscriptions'
import { useNotifications } from '@/hooks/useNotifications'
import {
  BILLING_CYCLE_LABELS,
  getCategoryLabel,
  IMPORTANCE_LEVEL_LABELS,
  ROUTES,
  SATISFACTION_LEVEL_LABELS,
  USAGE_FREQUENCY_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import type {
  HealthClassification,
  ImportanceLevel,
  SatisfactionLevel,
  Subscription,
  UsageFrequency,
} from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { computeValueEvaluation } from '../scoring'

interface DraftFactors {
  usageFrequency: UsageFrequency
  importance: ImportanceLevel
  satisfaction: SatisfactionLevel
}

type FilterTab = 'all' | 'review' | 'healthy' | 'unscored'

const USAGE_OPTIONS: readonly { value: UsageFrequency; label: string }[] = [
  { value: 'daily', label: USAGE_FREQUENCY_LABELS.daily },
  { value: 'several_times_a_week', label: USAGE_FREQUENCY_LABELS.several_times_a_week },
  { value: 'weekly', label: USAGE_FREQUENCY_LABELS.weekly },
  { value: 'monthly', label: USAGE_FREQUENCY_LABELS.monthly },
  { value: 'rarely', label: USAGE_FREQUENCY_LABELS.rarely },
  { value: 'never', label: USAGE_FREQUENCY_LABELS.never },
]

const IMPORTANCE_OPTIONS: readonly { value: ImportanceLevel; label: string }[] = [
  { value: 'essential', label: IMPORTANCE_LEVEL_LABELS.essential },
  { value: 'important', label: IMPORTANCE_LEVEL_LABELS.important },
  { value: 'optional', label: IMPORTANCE_LEVEL_LABELS.optional },
  { value: 'not_important', label: IMPORTANCE_LEVEL_LABELS.not_important },
]

const SATISFACTION_OPTIONS: readonly { value: SatisfactionLevel; label: string }[] = [
  { value: 'very_satisfied', label: SATISFACTION_LEVEL_LABELS.very_satisfied },
  { value: 'satisfied', label: SATISFACTION_LEVEL_LABELS.satisfied },
  { value: 'neutral', label: SATISFACTION_LEVEL_LABELS.neutral },
  { value: 'unsatisfied', label: SATISFACTION_LEVEL_LABELS.unsatisfied },
]

const DEFAULT_FACTORS: DraftFactors = {
  usageFrequency: 'weekly',
  importance: 'important',
  satisfaction: 'satisfied',
}

function getBadgeVariant(
  classification: HealthClassification,
): 'success' | 'warning' | 'destructive' {
  if (classification === 'High Value' || classification === 'Good Value') return 'success'
  if (classification === 'Review') return 'warning'
  return 'destructive'
}

function getStrokeColorClass(score: number): string {
  if (score >= 80) return 'text-success'
  if (score >= 60) return 'text-emerald-500'
  if (score >= 40) return 'text-primary'
  return 'text-destructive'
}

function getSavedFactors(sub: Subscription): DraftFactors {
  if (!sub.evaluation) return DEFAULT_FACTORS
  return {
    usageFrequency: sub.evaluation.usageFrequency,
    importance: sub.evaluation.importance,
    satisfaction: sub.evaluation.satisfaction,
  }
}

interface ValueEngineWorkspaceProps {
  compact?: boolean
}

export function ValueEngineWorkspace({ compact = false }: ValueEngineWorkspaceProps) {
  const { subscriptions, monthlyBudgetCents, isLoading, saveEvaluation } = useSubscriptions()
  const { notify } = useNotifications()

  const [selectedSubId, setSelectedSubId] = useState<string>('')
  const [filterTab, setFilterTab] = useState<FilterTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [draftsBySubId, setDraftsBySubId] = useState<Record<string, DraftFactors>>({})
  const [isSaving, setIsSaving] = useState(false)

  const activeSubs = useMemo(
    () =>
      subscriptions.filter(
        (sub) => !sub.archivedAt && (sub.status === 'active' || sub.status === 'trial'),
      ),
    [subscriptions],
  )

  const portfolioStats = useMemo(() => {
    const evaluated = activeSubs.filter((s) => Boolean(s.evaluation))
    const avgScore =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((sum, s) => sum + (s.evaluation?.score ?? 0), 0) / evaluated.length,
          )
        : null
    const highOrGood = evaluated.filter(
      (s) =>
        s.evaluation?.classification === 'High Value' ||
        s.evaluation?.classification === 'Good Value',
    ).length
    const reviewOrLow = evaluated.filter(
      (s) =>
        s.evaluation?.classification === 'Review' ||
        s.evaluation?.classification === 'Low Value',
    )
    const reviewableAnnualCents = reviewOrLow.reduce(
      (sum, s) => sum + normalizeToAnnualCents(s.amountCents, s.billingCycle),
      0,
    )
    const primaryCurrency = activeSubs[0]?.currency ?? 'INR'

    return {
      evaluatedCount: evaluated.length,
      avgScore,
      highOrGood,
      reviewOrLowCount: reviewOrLow.length,
      reviewableAnnualCents,
      primaryCurrency,
    }
  }, [activeSubs])

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return activeSubs.filter((sub) => {
      const matchesQuery =
        !q ||
        sub.name.toLowerCase().includes(q) ||
        (sub.vendor ?? '').toLowerCase().includes(q) ||
        getCategoryLabel(sub.category).toLowerCase().includes(q)

      if (!matchesQuery) return false

      if (filterTab === 'unscored') return !sub.evaluation
      if (filterTab === 'review') {
        return (
          sub.evaluation?.classification === 'Review' ||
          sub.evaluation?.classification === 'Low Value'
        )
      }
      if (filterTab === 'healthy') {
        return (
          sub.evaluation?.classification === 'High Value' ||
          sub.evaluation?.classification === 'Good Value'
        )
      }
      return true
    })
  }, [activeSubs, filterTab, searchQuery])

  const activeTargetSub = useMemo(() => {
    if (activeSubs.length === 0) return null
    return activeSubs.find((s) => s.id === selectedSubId) ?? filteredSubs[0] ?? activeSubs[0] ?? null
  }, [activeSubs, filteredSubs, selectedSubId])

  const savedFactors = useMemo(
    () => (activeTargetSub ? getSavedFactors(activeTargetSub) : DEFAULT_FACTORS),
    [activeTargetSub],
  )

  const activeFactors = useMemo(() => {
    if (!activeTargetSub) return DEFAULT_FACTORS
    return draftsBySubId[activeTargetSub.id] ?? savedFactors
  }, [activeTargetSub, draftsBySubId, savedFactors])

  const isDirty = useMemo(() => {
    if (!activeTargetSub) return false
    const draft = draftsBySubId[activeTargetSub.id]
    if (!draft) return false
    return (
      !activeTargetSub.evaluation ||
      draft.usageFrequency !== savedFactors.usageFrequency ||
      draft.importance !== savedFactors.importance ||
      draft.satisfaction !== savedFactors.satisfaction
    )
  }, [activeTargetSub, draftsBySubId, savedFactors])

  const targetMonthlyCostCents = activeTargetSub
    ? normalizeToMonthlyCents(activeTargetSub.amountCents, activeTargetSub.billingCycle)
    : 0
  const targetAnnualCostCents = activeTargetSub
    ? normalizeToAnnualCents(activeTargetSub.amountCents, activeTargetSub.billingCycle)
    : 0

  const liveEvaluation = useMemo(
    () =>
      computeValueEvaluation({
        usageFrequency: activeFactors.usageFrequency,
        importance: activeFactors.importance,
        satisfaction: activeFactors.satisfaction,
        monthlyCostCents: targetMonthlyCostCents,
        annualizedCostCents: targetAnnualCostCents,
        monthlyBudgetCents,
      }),
    [activeFactors, monthlyBudgetCents, targetAnnualCostCents, targetMonthlyCostCents],
  )

  const updateFactor = <K extends keyof DraftFactors>(key: K, value: DraftFactors[K]) => {
    if (!activeTargetSub) return
    setDraftsBySubId((prev) => ({
      ...prev,
      [activeTargetSub.id]: {
        ...(prev[activeTargetSub.id] ?? getSavedFactors(activeTargetSub)),
        [key]: value,
      },
    }))
  }

  const handleResetDraft = () => {
    if (!activeTargetSub) return
    setDraftsBySubId((prev) => {
      const next = { ...prev }
      delete next[activeTargetSub.id]
      return next
    })
  }

  const handleSave = async () => {
    if (!activeTargetSub) return
    setIsSaving(true)
    const res = await saveEvaluation(activeTargetSub.id, {
      usageFrequency: activeFactors.usageFrequency,
      importance: activeFactors.importance,
      satisfaction: activeFactors.satisfaction,
      monthlyCostCents: targetMonthlyCostCents,
      annualizedCostCents: targetAnnualCostCents,
      monthlyBudgetCents,
    })
    setIsSaving(false)

    if (res.error) {
      notify({
        title: 'Could not save Value Engine evaluation',
        description: res.error.message,
        variant: 'error',
      })
      return
    }

    setDraftsBySubId((prev) => {
      const next = { ...prev }
      delete next[activeTargetSub.id]
      return next
    })

    notify({
      title: `Saved Health Score for ${activeTargetSub.name}`,
      description: `${res.data?.score ?? liveEvaluation.score}/100 · ${res.data?.classification ?? liveEvaluation.classification}`,
      variant: 'success',
    })
  }

  const gaugeRadius = 38
  const gaugeCircumference = 2 * Math.PI * gaugeRadius
  const gaugeDashOffset =
    gaugeCircumference - (liveEvaluation.score / 100) * gaugeCircumference

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Portfolio Health Score"
            value={
              portfolioStats.avgScore !== null
                ? `${portfolioStats.avgScore}/100`
                : 'Not evaluated'
            }
            numericValue={portfolioStats.avgScore ?? undefined}
            formatNumericValue={(val) => `${val}/100`}
            description={`${portfolioStats.evaluatedCount} of ${activeSubs.length} active plans scored`}
            icon={HeartPulse}
            isLoading={isLoading}
          />
          <StatCard
            label="High & Good Value"
            value={String(portfolioStats.highOrGood)}
            numericValue={portfolioStats.highOrGood}
            formatNumericValue={(v) => String(v)}
            description="Plans scoring 60/100 or higher"
            icon={ShieldCheck}
            isLoading={isLoading}
          />
          <StatCard
            label="Flagged for Review"
            value={String(portfolioStats.reviewOrLowCount)}
            numericValue={portfolioStats.reviewOrLowCount}
            formatNumericValue={(v) => String(v)}
            description={
              portfolioStats.reviewOrLowCount > 0
                ? `${formatCurrencyFromCents(portfolioStats.reviewableAnnualCents, portfolioStats.primaryCurrency)}/yr worth reviewing`
                : 'No low-value scores recorded'
            }
            icon={Sparkles}
            isLoading={isLoading}
          />
          <StatCard
            label="Affordability Baseline"
            value={
              monthlyBudgetCents && monthlyBudgetCents > 0
                ? formatCurrencyFromCents(monthlyBudgetCents, portfolioStats.primaryCurrency)
                : 'Neutral mode'
            }
            description={
              monthlyBudgetCents && monthlyBudgetCents > 0
                ? 'Optional monthly budget active (15% weight)'
                : 'No budget set — missing budget never penalizes score'
            }
            icon={SlidersHorizontal}
            isLoading={isLoading}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                Subscription Value Engine
              </CardTitle>
              <CardDescription>
                Transparent 0–100 Health Score across usage (40%), importance (25%), satisfaction
                (20%), and budget affordability (15%).
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">Self-reported · Update anytime</Badge>
              <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                <Link to={ROUTES.settings}>
                  <Settings className="h-3.5 w-3.5" />
                  {monthlyBudgetCents && monthlyBudgetCents > 0
                    ? `Budget: ${formatCurrencyFromCents(monthlyBudgetCents, portfolioStats.primaryCurrency)}`
                    : 'Set optional budget'}
                </Link>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {activeSubs.length === 0 ? (
            <EmptyState
              icon={HeartPulse}
              scriptAccent="evaluate your stack"
              title="No active subscriptions to score yet"
              description="Add recurring subscriptions first so you can evaluate usage, importance, satisfaction, and cost value."
              action={
                <Button asChild size="sm">
                  <Link to={ROUTES.subscriptions}>Go to Subscriptions</Link>
                </Button>
              }
              className="py-10"
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left column: Search, Filter Tabs, and Subscription List */}
              <div className="space-y-3 lg:col-span-5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter subscriptions..."
                    aria-label="Filter subscriptions for Value Engine"
                    className="h-9 pl-8 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${activeSubs.length})` },
                      { id: 'review', label: `Review (${portfolioStats.reviewOrLowCount})` },
                      { id: 'healthy', label: `Healthy (${portfolioStats.highOrGood})` },
                      {
                        id: 'unscored',
                        label: `Unscored (${activeSubs.length - portfolioStats.evaluatedCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={cn(
                        'font-ui rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                        filterTab === tab.id
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                  {filteredSubs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                      <p className="font-ui text-xs text-muted-foreground">
                        No subscriptions match this filter.
                      </p>
                    </div>
                  ) : (
                    filteredSubs.map((sub) => {
                      const isSelected = activeTargetSub?.id === sub.id
                      const ev = sub.evaluation
                      const monthlyCents = normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSubId(sub.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all',
                            isSelected
                              ? 'border-primary bg-primary/[0.06] shadow-xs'
                              : 'border-border bg-background/60 hover:border-border-strong',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ServiceAvatar
                              name={sub.name}
                              category={sub.category}
                              websiteUrl={sub.websiteUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-heading truncate text-xs font-semibold text-foreground">
                                {sub.name}
                              </p>
                              <p className="font-numeric truncate text-[11px] text-muted-foreground">
                                {formatCurrencyFromCents(monthlyCents, sub.currency)}/mo ·{' '}
                                {getCategoryLabel(sub.category)}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            {ev ? (
                              <Badge variant={getBadgeVariant(ev.classification)}>
                                <span className="font-numeric font-bold">{ev.score}/100</span>
                              </Badge>
                            ) : (
                              <Badge variant="outline">Unscored</Badge>
                            )}
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Right column: Inputs, Deterministic Score Display, Breakdown, and Insights */}
              {activeTargetSub && (
                <div className="space-y-4 rounded-2xl border border-border bg-background/70 p-4 sm:p-5 lg:col-span-7">
                  {/* Subscription header + radial score */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <ServiceAvatar
                        name={activeTargetSub.name}
                        category={activeTargetSub.category}
                        websiteUrl={activeTargetSub.websiteUrl}
                        size="md"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-base font-bold text-foreground">
                            {activeTargetSub.name}
                          </h3>
                          <Badge variant={getBadgeVariant(liveEvaluation.classification)}>
                            {liveEvaluation.classification}
                          </Badge>
                        </div>
                        <p className="font-ui mt-0.5 text-xs text-muted-foreground">
                          {getCategoryLabel(activeTargetSub.category)} ·{' '}
                          {BILLING_CYCLE_LABELS[activeTargetSub.billingCycle]}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="relative flex h-24 w-24 items-center justify-center">
                        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                          <circle
                            cx="48"
                            cy="48"
                            r={gaugeRadius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="7"
                            className="text-muted/60"
                          />
                          <circle
                            cx="48"
                            cy="48"
                            r={gaugeRadius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="7"
                            strokeLinecap="round"
                            strokeDasharray={gaugeCircumference}
                            strokeDashoffset={gaugeDashOffset}
                            className={cn(
                              'transition-all duration-300',
                              getStrokeColorClass(liveEvaluation.score),
                            )}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="font-numeric text-xl font-bold leading-none text-foreground">
                            {liveEvaluation.score}
                          </span>
                          <span className="font-numeric text-[10px] text-muted-foreground">
                            / 100
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cost & Usage Snapshot */}
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">Monthly Cost</p>
                      <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                        {formatCurrencyFromCents(targetMonthlyCostCents, activeTargetSub.currency)}
                        /mo
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">Annualized Cost</p>
                      <p className="font-numeric mt-0.5 text-sm font-bold text-foreground">
                        {formatCurrencyFromCents(targetAnnualCostCents, activeTargetSub.currency)}
                        /yr
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">Reported Usage</p>
                      <p className="font-ui mt-0.5 text-sm font-semibold text-foreground">
                        {USAGE_FREQUENCY_LABELS[activeFactors.usageFrequency]}
                      </p>
                    </div>
                  </div>

                  {/* Interactive User Inputs */}
                  <div className="space-y-3.5">
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-foreground">
                        1. Usage frequency <span className="text-muted-foreground">(40% weight)</span>
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {USAGE_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => updateFactor('usageFrequency', option.value)}
                            className={cn(
                              'font-ui rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                              activeFactors.usageFrequency === option.value
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-foreground">
                          2. Perceived importance{' '}
                          <span className="text-muted-foreground">(25% weight)</span>
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {IMPORTANCE_OPTIONS.map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => updateFactor('importance', option.value)}
                              className={cn(
                                'font-ui rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                                activeFactors.importance === option.value
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
                              )}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-foreground">
                          3. Satisfaction{' '}
                          <span className="text-muted-foreground">(20% weight)</span>
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {SATISFACTION_OPTIONS.map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => updateFactor('satisfaction', option.value)}
                              className={cn(
                                'font-ui rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                                activeFactors.satisfaction === option.value
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
                              )}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transparent Weighted Breakdown */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">
                        Weighted Score Breakdown
                      </p>
                      <span className="text-[11px] text-muted-foreground">
                        80–100 High · 60–79 Good · 40–59 Review · 0–39 Low
                      </span>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {liveEvaluation.breakdown.map((factor) => (
                        <div
                          key={factor.key}
                          className="rounded-xl border border-border bg-card p-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-foreground">
                              {factor.label}{' '}
                              <span className="text-muted-foreground">
                                ({factor.weightPercent}%)
                              </span>
                            </span>
                            <span className="font-numeric font-bold text-foreground">
                              {factor.normalizedScore}/100
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-300"
                              style={{ width: `${factor.normalizedScore}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span>{factor.valueLabel}</span>
                            <span className="font-numeric">
                              +{factor.weightedPoints} weighted pts
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Affordability rule: {liveEvaluation.affordabilityNote}
                    </p>
                  </div>

                  {/* Explanation & Helpful Insights */}
                  <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Explanation of Result
                      </p>
                      <p className="font-heading mt-1 text-sm font-semibold text-foreground">
                        {liveEvaluation.rationale}
                      </p>
                      <p className="font-ui mt-0.5 text-xs text-muted-foreground">
                        {liveEvaluation.suggestedAction}
                      </p>
                    </div>

                    <div className="border-t border-border pt-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Insights &amp; Suggestions
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {liveEvaluation.insights.map((tip) => (
                          <li
                            key={tip}
                            className="font-ui flex items-start gap-1.5 text-xs text-foreground"
                          >
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                        <Link to={ROUTES.simulator}>Test in Savings Simulator</Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
                        <Link to={`${ROUTES.subscriptions}?q=${encodeURIComponent(activeTargetSub.name)}`}>
                          Edit Price or Details
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Transparency Disclaimer & Save Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <p className="font-ui flex max-w-md items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>
                        Calculated only from your self-reported answers (never automatic usage
                        tracking). A subjective guide—not an objective financial measure. Subpilot
                        never cancels subscriptions automatically.
                      </span>
                    </p>

                    <div className="flex items-center gap-2">
                      {isDirty && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleResetDraft}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        isLoading={isSaving}
                        onClick={() => void handleSave()}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {activeTargetSub.evaluation ? 'Update evaluation' : 'Save evaluation'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
