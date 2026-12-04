import { RotateCcw, SlidersHorizontal, TrendingDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { computeSubscriptionSummary } from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { formatCurrencyFromCents, normalizeToAnnualCents, normalizeToMonthlyCents } from '@/utils/currency'

export function SimulatorPage() {
  const { subscriptions, isLoading } = useSubscriptions()
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set())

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

  return (
    <AppLayout
      title="Savings Simulator"
      subtitle="Model what-if cancellations and annual savings impact"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Current Monthly Baseline"
            value={formatCurrencyFromCents(baseline.monthlySpendCents, baseline.currency)}
            numericValue={baseline.monthlySpendCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description="Active recurring spend"
            icon={SlidersHorizontal}
            isLoading={isLoading}
          />
          <StatCard
            label="Simulated Monthly Spend"
            value={formatCurrencyFromCents(
              Math.max(0, baseline.monthlySpendCents - simulatedMonthlySavingsCents),
              baseline.currency,
            )}
            numericValue={Math.max(0, baseline.monthlySpendCents - simulatedMonthlySavingsCents)}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description={`${excludedIds.size} plan(s) toggled off`}
            icon={SlidersHorizontal}
            isLoading={isLoading}
          />
          <StatCard
            label="Projected Annual Savings"
            value={formatCurrencyFromCents(simulatedAnnualSavingsCents, baseline.currency)}
            numericValue={simulatedAnnualSavingsCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, baseline.currency)}
            description="12-month cashflow reclaimed"
            icon={TrendingDown}
            trend={
              simulatedAnnualSavingsCents > 0
                ? { label: 'Saved', tone: 'positive' }
                : undefined
            }
            isLoading={isLoading}
          />
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Interactive Scenario Canvas</CardTitle>
              <CardDescription>
                Toggle subscriptions off to calculate annual savings without altering live billing records.
              </CardDescription>
            </div>
            {excludedIds.size > 0 && (
              <Button variant="outline" size="sm" onClick={() => setExcludedIds(new Set())}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {activeSubs.length === 0 ? (
              <EmptyState
                icon={SlidersHorizontal}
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
                          ? 'border-destructive/40 bg-destructive/5 opacity-75'
                          : 'border-border bg-card hover:border-border-strong',
                      )}
                    >
                      <div className="min-w-0">
                        <p className={cn('truncate text-sm font-medium', isExcluded && 'line-through')}>
                          {sub.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {BILLING_CYCLE_LABELS[sub.billingCycle]}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="font-mono text-xs font-semibold tabular-nums">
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
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
