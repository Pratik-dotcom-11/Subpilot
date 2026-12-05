import {
  BookmarkPlus,
  Check,
  Info,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, Modal, SectionAmbientGlow, ServiceAvatar, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  AnimatedCurrencyCounter,
  BeforeAfterComparisonChart,
  computeSavingsSimulation,
  getNormalizedMonthlyCents,
} from '@/features/simulator'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, DEFAULT_CURRENCY, getCategoryLabel, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type { SavingsScenario } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'

export function SimulatorPage() {
  const { user } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, isLoading, updateSubscription } = useSubscriptions()

  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [selectedCurrency, setSelectedCurrency] = useState<string | undefined>(undefined)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [scenarioName, setScenarioName] = useState('')
  const [savedScenarios, setSavedScenarios] = useState<SavingsScenario[]>([])
  const [isSavingScenario, setIsSavingScenario] = useState(false)
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false)
  const [isApplyingCancel, setIsApplyingCancel] = useState(false)

  useEffect(() => {
    let active = true
    void Promise.all([
      intelligenceService.listScenarios(user?.id ?? null),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
    ]).then(([scenariosRes, prefsRes]) => {
      if (!active) return
      if (!scenariosRes.error && scenariosRes.data) {
        setSavedScenarios(scenariosRes.data)
      }
      if (!prefsRes.error && prefsRes.data?.defaultCurrency) {
        setPreferredCurrency(prefsRes.data.defaultCurrency)
      }
    })
    return () => {
      active = false
    }
  }, [user?.email, user?.id])

  const simulation = useMemo(
    () =>
      computeSavingsSimulation(
        subscriptions,
        selectedIds,
        preferredCurrency,
        selectedCurrency,
      ),
    [preferredCurrency, selectedCurrency, selectedIds, subscriptions],
  )

  const reviewCandidateIds = useMemo(
    () =>
      simulation.activeSubscriptions
        .filter(
          (sub) =>
            sub.evaluation?.classification === 'Review' ||
            sub.evaluation?.classification === 'Low Value',
        )
        .map((sub) => sub.id),
    [simulation.activeSubscriptions],
  )

  const toggleSubscription = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSelectCurrency = (currencyCode: string) => {
    setSelectedCurrency(currencyCode)
    setSelectedIds(new Set())
  }

  const handleSelectReviewCandidates = () => {
    if (reviewCandidateIds.length === 0) return
    setSelectedIds(new Set(reviewCandidateIds))
  }

  const handleSelectAll = () => {
    setSelectedIds(new Set(simulation.activeSubscriptions.map((s) => s.id)))
  }

  const handleClearSelection = () => {
    setSelectedIds(new Set())
  }

  const handleSaveScenario = async () => {
    if (simulation.selectedCount === 0) return
    const trimmed =
      scenarioName.trim() || `Cut ${simulation.selectedCount} plan(s) (${simulation.currency})`
    setIsSavingScenario(true)
    const res = await intelligenceService.saveScenario(user?.id ?? null, {
      name: trimmed,
      excludedSubscriptionIds: simulation.selectedItems.map((item) => item.subscription.id),
      projectedAnnualSavingsCents: simulation.potentialAnnualizedSavingsCents,
    })
    setIsSavingScenario(false)
    if (res.error) {
      notify({ title: 'Could not save scenario', description: res.error.message, variant: 'error' })
      return
    }
    if (res.data) {
      setSavedScenarios((prev) => [res.data!, ...prev].slice(0, 10))
      setScenarioName('')
      notify({
        title: 'Simulation scenario saved',
        description: `${res.data.name} saved without changing live subscription statuses.`,
        variant: 'success',
      })
    }
  }

  const handleConfirmMarkCanceled = async () => {
    if (simulation.selectedItems.length === 0) return
    setIsApplyingCancel(true)
    const canceledAt = new Date().toISOString()
    const targets = simulation.selectedItems.map((item) => item.subscription)

    const results = await Promise.all(
      targets.map((sub) =>
        updateSubscription(sub.id, {
          status: 'canceled',
          canceledAt,
        }),
      ),
    )

    setIsApplyingCancel(false)
    setConfirmCancelOpen(false)

    const failedCount = results.filter((r) => Boolean(r.error)).length
    const successIds = new Set(
      targets.filter((_, idx) => !results[idx]?.error).map((sub) => sub.id),
    )

    if (successIds.size > 0) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const id of successIds) next.delete(id)
        return next
      })
      notify({
        title: `Marked ${successIds.size} subscription(s) cancelled`,
        description:
          'Updated your Subpilot tracking ledger. Cancel billing directly with each provider if needed.',
        variant: 'info',
      })
    }

    if (failedCount > 0) {
      notify({
        title: `Failed to update ${failedCount} subscription(s)`,
        description: 'Please retry or update them from the Subscriptions page.',
        variant: 'error',
      })
    }
  }

  return (
    <AppLayout
      title="Savings Simulator"
      subtitle="Model what happens to your monthly and annual recurring budget if you discontinue selected subscriptions."
      backgroundVariant="simulator"
    >
      <div className="space-y-6">
        {/* Header + Currency & Safeguard Controls */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Savings{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Simulator.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Toggle active subscriptions below to preview instant monthly and annualized savings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {simulation.availableCurrencies.length > 1 && (
              <div
                className="inline-flex rounded-lg border border-border bg-background/80 p-0.5"
                role="group"
                aria-label="Filter simulation currency"
              >
                {simulation.availableCurrencies.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleSelectCurrency(code)}
                    className={cn(
                      'font-numeric rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      simulation.currency === code
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
            <Badge variant="outline">Simulation only · Zero auto-cancellations</Badge>
          </div>
        </div>

        {/* 4 Core Expense KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Current Monthly Expenses"
            value={formatCurrencyFromCents(simulation.currentMonthlyCents, simulation.currency)}
            numericValue={simulation.currentMonthlyCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, simulation.currency)}
            description={`${simulation.activeSubscriptions.length} active plan(s) (${simulation.currency})`}
            icon={Wallet}
            isLoading={isLoading}
          />
          <StatCard
            label="Current Annualized Expenses"
            value={formatCurrencyFromCents(simulation.currentAnnualizedCents, simulation.currency)}
            numericValue={simulation.currentAnnualizedCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, simulation.currency)}
            description="Normalized monthly recurring spend × 12"
            icon={SlidersHorizontal}
            isLoading={isLoading}
          />
          <StatCard
            label="Projected Monthly Expenses"
            value={formatCurrencyFromCents(simulation.projectedMonthlyCents, simulation.currency)}
            numericValue={simulation.projectedMonthlyCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, simulation.currency)}
            description={
              simulation.selectedCount > 0
                ? `${simulation.retentionPercent}% of current monthly spend`
                : 'No plans excluded yet'
            }
            icon={TrendingDown}
            trend={
              simulation.selectedCount > 0
                ? { label: `-${simulation.savingsPercent}%`, tone: 'positive' }
                : undefined
            }
            isLoading={isLoading}
          />
          <StatCard
            label="Projected Annual Expenses"
            value={formatCurrencyFromCents(simulation.projectedAnnualCents, simulation.currency)}
            numericValue={simulation.projectedAnnualCents}
            formatNumericValue={(cents) => formatCurrencyFromCents(cents, simulation.currency)}
            description="After simulated discontinuations (× 12)"
            icon={TrendingDown}
            isLoading={isLoading}
          />
        </div>

        {/* Potential Savings Card (Animated Savings Counter) + Selected Subscriptions List */}
        <div className="relative grid gap-5 lg:grid-cols-12">
          <SectionAmbientGlow tone="orange" withDots />

          {/* Potential Savings Highlight Card */}
          <Card className="border-success/35 bg-gradient-to-br from-success/[0.08] via-card to-card lg:col-span-5">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-success" aria-hidden="true" />
                  Potential Savings
                </CardTitle>
                <Badge variant={simulation.selectedCount > 0 ? 'success' : 'outline'}>
                  {simulation.selectedCount} selected
                </Badge>
              </div>
              <CardDescription>
                Live animated estimate based on normalized monthly-equivalent costs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Annualized Potential Savings (Monthly × 12)
                </p>
                <p className="font-numeric mt-1 text-3xl font-bold tracking-tight text-success sm:text-4xl">
                  <AnimatedCurrencyCounter
                    amountCents={simulation.potentialAnnualizedSavingsCents}
                    currency={simulation.currency}
                    suffix="/yr"
                  />
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-background/70 p-3">
                  <p className="text-[11px] text-muted-foreground">Monthly Savings</p>
                  <p className="font-numeric mt-0.5 text-lg font-bold text-foreground">
                    <AnimatedCurrencyCounter
                      amountCents={simulation.selectedMonthlySavingsCents}
                      currency={simulation.currency}
                      suffix="/mo"
                    />
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/70 p-3">
                  <p className="text-[11px] text-muted-foreground">Spend Reduction</p>
                  <p className="font-numeric mt-0.5 text-lg font-bold text-success">
                    {simulation.savingsPercent}%
                  </p>
                </div>
              </div>

              {/* Spend Retention Progress Bar */}
              <div className="space-y-1.5 rounded-xl border border-border bg-background/70 p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Retained monthly spend</span>
                  <span className="font-numeric font-semibold text-foreground">
                    {formatCurrencyFromCents(simulation.projectedMonthlyCents, simulation.currency)}{' '}
                    / {formatCurrencyFromCents(simulation.currentMonthlyCents, simulation.currency)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${simulation.retentionPercent}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Before vs After Recharts Comparison */}
          <div className="lg:col-span-7">
            <BeforeAfterComparisonChart
              currentMonthlyCents={simulation.currentMonthlyCents}
              projectedMonthlyCents={simulation.projectedMonthlyCents}
              savingsMonthlyCents={simulation.selectedMonthlySavingsCents}
              currentAnnualCents={simulation.currentAnnualizedCents}
              projectedAnnualCents={simulation.projectedAnnualCents}
              savingsAnnualCents={simulation.potentialAnnualizedSavingsCents}
              currency={simulation.currency}
              isLoading={isLoading}
            />
          </div>
        </div>

        {/* Active Subscriptions Selection List + Selected Breakdown */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Checkboxes */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Select Active Subscriptions to Simulate</CardTitle>
                  <CardDescription>
                    Check any subscription to model discontinuing it without altering your database
                    records.
                  </CardDescription>
                </div>
                {simulation.activeSubscriptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {reviewCandidateIds.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={handleSelectReviewCandidates}
                      >
                        Select Review &amp; Low ({reviewCandidateIds.length})
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={handleSelectAll}
                    >
                      Select all
                    </Button>
                    {simulation.selectedCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={handleClearSelection}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Clear
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {simulation.activeSubscriptions.length === 0 ? (
                <EmptyState
                  icon={SlidersHorizontal}
                  scriptAccent="nothing to model yet"
                  title="No active plans to simulate"
                  description="Add recurring subscriptions first to test discontinuation scenarios."
                  action={
                    <Button asChild>
                      <Link to={ROUTES.subscriptions}>Go to Subscriptions</Link>
                    </Button>
                  }
                  className="border-border/70 py-10"
                />
              ) : (
                <div className="space-y-2">
                  {simulation.activeSubscriptions.map((sub) => {
                    const isChecked = selectedIds.has(sub.id)
                    const monthlyEquiv = getNormalizedMonthlyCents(sub.amountCents, sub.billingCycle)
                    return (
                      <label
                        key={sub.id}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-all',
                          isChecked
                            ? 'border-destructive/45 bg-destructive/[0.06]'
                            : 'border-border bg-card hover:border-border-strong',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSubscription(sub.id)}
                              aria-label={`Simulate canceling ${sub.name}`}
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={cn(
                                'flex h-5 w-5 items-center justify-center rounded-md border transition-colors',
                                isChecked
                                  ? 'border-destructive bg-destructive text-destructive-foreground'
                                  : 'border-border-strong bg-background text-transparent',
                              )}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          </span>

                          <ServiceAvatar
                            name={sub.name}
                            category={sub.category}
                            websiteUrl={sub.websiteUrl}
                            size="sm"
                          />

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p
                                className={cn(
                                  'font-heading truncate text-sm font-semibold text-foreground',
                                  isChecked && 'line-through opacity-75',
                                )}
                              >
                                {sub.name}
                              </p>
                              {sub.evaluation && (
                                <Badge
                                  variant={
                                    sub.evaluation.classification === 'High Value' ||
                                    sub.evaluation.classification === 'Good Value'
                                      ? 'success'
                                      : sub.evaluation.classification === 'Review'
                                        ? 'warning'
                                        : 'destructive'
                                  }
                                  className="text-[10px]"
                                >
                                  {sub.evaluation.score}/100 · {sub.evaluation.classification}
                                </Badge>
                              )}
                            </div>
                            <p className="font-ui text-xs text-muted-foreground">
                              {getCategoryLabel(sub.category)} · {BILLING_CYCLE_LABELS[sub.billingCycle]}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="font-numeric text-sm font-bold text-foreground">
                            {formatCurrencyFromCents(monthlyEquiv, sub.currency)}/mo
                          </p>
                          {sub.billingCycle !== 'monthly' && (
                            <p className="font-numeric text-[11px] text-muted-foreground">
                              {formatCurrencyFromCents(sub.amountCents, sub.currency)} billed{' '}
                              {BILLING_CYCLE_LABELS[sub.billingCycle].toLowerCase()}
                            </p>
                          )}
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}

              <p className="font-ui flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
                Selecting checkboxes runs a pure client-side calculation and never modifies your
                database records.
              </p>
            </CardContent>
          </Card>

          {/* Selected Subscriptions Breakdown + Optional Save / Confirm Actions */}
          <Card className="flex flex-col lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Selected Subscriptions</CardTitle>
                <Badge variant={simulation.selectedCount > 0 ? 'destructive' : 'outline'}>
                  {simulation.selectedCount} item{simulation.selectedCount === 1 ? '' : 's'}
                </Badge>
              </div>
              <CardDescription>
                Review selected plans and optionally save this scenario or apply ledger updates.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between space-y-4">
              {simulation.selectedItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-10 text-center">
                  <TrendingDown className="h-6 w-6 text-muted-foreground/70" />
                  <p className="font-heading mt-2 text-xs font-semibold text-foreground">
                    No subscriptions selected yet
                  </p>
                  <p className="font-ui mt-1 max-w-xs text-[11px] text-muted-foreground">
                    Check one or more subscriptions on the left to calculate projected savings.
                  </p>
                </div>
              ) : (
                <>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {simulation.selectedItems.map(({ subscription: sub, monthlyEquivalentCents, annualSavingsCents }) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-heading truncate text-xs font-semibold text-foreground">
                            {sub.name}
                          </p>
                          <p className="font-numeric text-[11px] text-muted-foreground">
                            {formatCurrencyFromCents(monthlyEquivalentCents, sub.currency)}/mo ·{' '}
                            {formatCurrencyFromCents(annualSavingsCents, sub.currency)}/yr
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => toggleSubscription(sub.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Save Scenario Optional Form */}
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Optional: Save Simulation Scenario
                      </p>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Scenario name (e.g. Q1 Trim)..."
                          value={scenarioName}
                          onChange={(e) => setScenarioName(e.target.value)}
                          aria-label="Scenario name"
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          isLoading={isSavingScenario}
                          onClick={() => void handleSaveScenario()}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save
                        </Button>
                      </div>
                    </div>

                    {/* Explicit Confirmation Action to Mark Cancelled */}
                    <div className="rounded-xl border border-border bg-surface-elevated/50 p-3">
                      <p className="font-ui text-[11px] text-muted-foreground">
                        Ready to act on your selection? You can mark these plans as cancelled in
                        Subpilot after explicit confirmation (still cancel directly with vendors).
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2.5 w-full text-destructive hover:border-destructive/40 hover:text-destructive"
                        onClick={() => setConfirmCancelOpen(true)}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Mark {simulation.selectedCount} selected as cancelled...
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Saved Scenarios */}
        {savedScenarios.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Saved Scenarios</CardTitle>
              <CardDescription>Click a saved scenario to restore its simulated selection</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {savedScenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => setSelectedIds(new Set(scenario.excludedSubscriptionIds))}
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
                    +{formatCurrencyFromCents(scenario.projectedAnnualSavingsCents, simulation.currency)}/yr
                  </Badge>
                </button>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Explicit Cancellation Confirmation Modal */}
        <Modal
          open={confirmCancelOpen}
          onOpenChange={setConfirmCancelOpen}
          title="Confirm marking subscriptions cancelled?"
          description="This updates your Subpilot tracking ledger only. It does not cancel external billing with providers."
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmCancelOpen(false)}
              >
                Keep simulating
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                isLoading={isApplyingCancel}
                onClick={() => void handleConfirmMarkCanceled()}
              >
                Confirm &amp; Mark Cancelled
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-surface-elevated/40 p-3">
              {simulation.selectedItems.map(({ subscription: sub, monthlyEquivalentCents }) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between text-xs text-foreground"
                >
                  <span className="font-semibold">{sub.name}</span>
                  <span className="font-numeric text-muted-foreground">
                    {formatCurrencyFromCents(monthlyEquivalentCents, sub.currency)}/mo
                  </span>
                </div>
              ))}
            </div>
            <p className="font-ui flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                You can restore cancelled records anytime in Subscriptions, and remember to complete
                cancellation on each vendor&apos;s website to stop future charges.
              </span>
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  )
}
