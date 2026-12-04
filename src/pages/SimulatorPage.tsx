import { BookmarkPlus, Info, RotateCcw, SlidersHorizontal, Trash2, TrendingDown } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, SectionAmbientGlow, ServiceAvatar, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { computeSubscriptionSummary } from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type { SavingsScenario } from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'

export function SimulatorPage() {
  const { user } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, isLoading } = useSubscriptions()
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set())
  const [scenarioName, setScenarioName] = useState('')
  const [savedScenarios, setSavedScenarios] = useState<SavingsScenario[]>([])
  const [isSavingScenario, setIsSavingScenario] = useState(false)

  useEffect(() => {
    let active = true
    void intelligenceService.listScenarios(user?.id ?? null).then((res) => {
      if (active && !res.error && res.data) {
        setSavedScenarios(res.data)
      }
    })
    return () => {
      active = false
    }
  }, [user?.id])

  const activeSubs = useMemo(
    () => subscriptions.filter((sub) => sub.status === 'active' || sub.status === 'trial'),
    [subscriptions],
  )

  const baseline = useMemo(() => computeSubscriptionSummary(activeSubs), [activeSubs])

  const simulatedMonthlySavingsCents = useMemo(() => {
    return activeSubs.reduce((sum, sub) => {
      if (!excludedIds.has(sub.id)) return sum
      return sum + normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
    }, 0)
  }, [activeSubs, excludedIds])

  const simulatedAnnualSavingsCents = useMemo(() => {
    return activeSubs.reduce((sum, sub) => {
      if (!excludedIds.has(sub.id)) return sum
      return sum + normalizeToAnnualCents(sub.amountCents, sub.billingCycle)
    }, 0)
  }, [activeSubs, excludedIds])

  const potentialMonthlySpendCents = Math.max(
    0,
    baseline.monthlySpendCents - simulatedMonthlySavingsCents,
  )

  const retentionPct =
    baseline.monthlySpendCents > 0
      ? Math.round((potentialMonthlySpendCents / baseline.monthlySpendCents) * 100)
      : 100

  const toggleSub = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSaveScenario = async () => {
    const trimmed = scenarioName.trim() || `Scenario (${excludedIds.size} paused)`
    setIsSavingScenario(true)
    const res = await intelligenceService.saveScenario(user?.id ?? null, {
      name: trimmed,
      excludedSubscriptionIds: Array.from(excludedIds),
      projectedAnnualSavingsCents: simulatedAnnualSavingsCents,
    })
    setIsSavingScenario(false)
    if (res.error) {
      notify({ title: 'Could not save scenario', description: res.error.message, variant: 'error' })
      return
    }
    if (res.data) {
      setSavedScenarios((prev) => [res.data!, ...prev].slice(0, 10))
      setScenarioName('')
      notify({ title: 'Scenario saved', description: `${res.data.name} stored.`, variant: 'success' })
    }
  }

  return (
    <AppLayout
      title="Savings Simulator"
      subtitle="Discover how much you could save by reviewing your subscriptions."
      backgroundVariant="simulator"
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Savings{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Simulator.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Discover how much you could save by reviewing your subscriptions.
            </p>
          </div>
          <Badge variant="outline">Simulation only · Does not cancel plans</Badge>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Current Monthly Cost"
            value={formatCurrencyFromCents(baseline.monthlySpendCents, baseline.currency)}
            numericValue={baseline.monthlySpendCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description="Before simulated adjustments"
            icon={SlidersHorizontal}
            isLoading={isLoading}
          />
          <StatCard
            label="Selected Subscriptions Cost"
            value={formatCurrencyFromCents(simulatedMonthlySavingsCents, baseline.currency)}
            numericValue={simulatedMonthlySavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description={`${excludedIds.size} subscription(s) selected`}
            icon={Trash2}
            isLoading={isLoading}
          />
          <StatCard
            label="Potential Monthly Savings"
            value={formatCurrencyFromCents(simulatedMonthlySavingsCents, baseline.currency)}
            numericValue={simulatedMonthlySavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description={`New monthly spend: ${formatCurrencyFromCents(potentialMonthlySpendCents, baseline.currency)}`}
            icon={TrendingDown}
            isLoading={isLoading}
          />
          <StatCard
            label="Potential Annualized Savings"
            value={formatCurrencyFromCents(simulatedAnnualSavingsCents, baseline.currency)}
            numericValue={simulatedAnnualSavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description="Projected 12-month savings"
            icon={TrendingDown}
            trend={
              simulatedAnnualSavingsCents > 0
                ? { label: 'Saved', tone: 'positive' }
                : undefined
            }
            isLoading={isLoading}
          />
        </div>

        {/* Current Spending vs Potential Spending Comparison */}
        <div className="relative">
          <SectionAmbientGlow tone="orange" withDots />
          <Card>
            <CardHeader>
              <CardTitle>Current Spending vs. Potential Spending</CardTitle>
              <CardDescription>
                Immediate visual comparison as you toggle subscriptions below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Current Spending</span>
                    <span className="font-numeric">100%</span>
                  </div>
                  <p className="font-numeric mt-1 text-xl font-bold text-foreground">
                    {formatCurrencyFromCents(baseline.monthlySpendCents, baseline.currency)}/mo
                  </p>
                  <div className="mt-2 h-2 w-full rounded-full bg-foreground/85" />
                </div>

                <div className="rounded-xl border border-success/30 bg-success/[0.06] p-4">
                  <div className="flex items-center justify-between text-xs text-success">
                    <span>Potential Spending</span>
                    <span className="font-numeric font-semibold">{retentionPct}%</span>
                  </div>
                  <p className="font-numeric mt-1 text-xl font-bold text-success">
                    {formatCurrencyFromCents(potentialMonthlySpendCents, baseline.currency)}/mo
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-success transition-all duration-300"
                      style={{ width: `${retentionPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Interactive Toggle Canvas */}
        <Card>
          <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Select Subscriptions to Review</CardTitle>
              <CardDescription>
                Click any plan to model canceling it without modifying live subscription records.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {excludedIds.size > 0 && (
                <>
                  <Input
                    placeholder="Scenario name..."
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    className="h-8 w-44 text-xs"
                  />
                  <Button
                    size="sm"
                    isLoading={isSavingScenario}
                    onClick={() => void handleSaveScenario()}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Save scenario
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setExcludedIds(new Set())}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                </>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeSubs.length === 0 ? (
              <EmptyState
                icon={SlidersHorizontal}
                scriptAccent="nothing to model yet"
                title="No active plans to simulate"
                description="Add subscriptions first to test what-if cancellation scenarios."
                action={
                  <Button asChild>
                    <Link to={ROUTES.subscriptions}>Go to Subscriptions</Link>
                  </Button>
                }
                className="border-border/70 py-10"
              />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {activeSubs.map((sub) => {
                  const isExcluded = excludedIds.has(sub.id)
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => toggleSub(sub.id)}
                      aria-pressed={isExcluded}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all',
                        isExcluded
                          ? 'border-destructive/45 bg-destructive/[0.06]'
                          : 'border-border bg-card hover:border-border-strong',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ServiceAvatar name={sub.name} category={sub.category} size="sm" />
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'font-heading truncate text-sm font-semibold',
                              isExcluded && 'line-through opacity-75',
                            )}
                          >
                            {sub.name}
                          </p>
                          <p className="font-ui text-xs text-muted-foreground">
                            {BILLING_CYCLE_LABELS[sub.billingCycle]}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="font-numeric text-xs font-semibold">
                          {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                        </span>
                        <Badge variant={isExcluded ? 'destructive' : 'success'}>
                          {isExcluded ? 'Simulated Off' : 'Included'}
                        </Badge>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            <p className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Info className="h-3.5 w-3.5 text-primary" />
              This is a simulation tool only — external provider billing must be canceled directly
              with each vendor.
            </p>
          </CardContent>
        </Card>

        {savedScenarios.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Saved Scenarios</CardTitle>
              <CardDescription>Click a saved scenario to restore its selection</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {savedScenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => setExcludedIds(new Set(scenario.excludedSubscriptionIds))}
                  className="flex items-center justify-between rounded-xl border border-border bg-background/60 p-3 text-left transition-colors hover:border-primary/40"
                >
                  <div>
                    <p className="font-heading text-xs font-semibold text-foreground">
                      {scenario.name}
                    </p>
                    <p className="font-ui text-[11px] text-muted-foreground">
                      {scenario.excludedSubscriptionIds.length} plan(s) selected
                    </p>
                  </div>
                  <Badge variant="success" className="font-numeric">
                    +{formatCurrencyFromCents(scenario.projectedAnnualSavingsCents, baseline.currency)}/yr
                  </Badge>
                </button>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  )
}
