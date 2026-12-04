import {
  Activity,
  ArrowRight,
  CalendarClock,
  CreditCard,
  DollarSign,
  HeartPulse,
  Plus,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
import { CategoryBreakdownChart, SpendTrendChart } from '@/components/charts'
import { EmptyState, SectionAmbientGlow, ServiceAvatar, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
} from '@/features/analytics'
import {
  SubscriptionDetailModal,
  SubscriptionFormModal,
  useSubscriptions,
} from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { CreateSubscriptionInput, Subscription } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

interface ActivityEvent {
  id: string
  subscription: Subscription
  label: string
  timestamp: string
  tone: 'success' | 'warning' | 'default'
}

export function DashboardPage() {
  const { user, isConfigured } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, allSubscriptions, isLoading, error, refresh, createSubscription, updateSubscription, deleteSubscription } =
    useSubscriptions()
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)

  const summary = useMemo(() => computeSubscriptionSummary(subscriptions), [subscriptions])
  const categoryData = useMemo(() => computeSpendByCategory(subscriptions), [subscriptions])
  const trajectoryData = useMemo(() => computeSpendTrajectory(subscriptions, 6), [subscriptions])

  const upcomingRenewals = useMemo(() => {
    return subscriptions
      .filter((s) => s.status === 'active' || s.status === 'trial')
      .map((sub) => ({ sub, days: daysUntilDate(sub.nextBillingDate) }))
      .filter((item) => item.days !== null && item.days >= 0)
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
      .slice(0, 5)
  }, [subscriptions])

  const scoredSubscriptions = useMemo(() => {
    return subscriptions
      .filter((s) => Boolean(s.evaluation))
      .sort((a, b) => (a.evaluation?.score ?? 100) - (b.evaluation?.score ?? 100))
      .slice(0, 5)
  }, [subscriptions])

  const recentActivity = useMemo<ActivityEvent[]>(() => {
    const events: ActivityEvent[] = []
    for (const sub of allSubscriptions) {
      if (sub.archivedAt) {
        events.push({
          id: `arch-${sub.id}`,
          subscription: sub,
          label: `Archived ${sub.name}`,
          timestamp: sub.archivedAt,
          tone: 'default',
        })
      } else if (sub.canceledAt) {
        events.push({
          id: `canc-${sub.id}`,
          subscription: sub,
          label: `Marked ${sub.name} canceled`,
          timestamp: sub.canceledAt,
          tone: 'warning',
        })
      } else if (sub.updatedAt !== sub.createdAt) {
        events.push({
          id: `upd-${sub.id}`,
          subscription: sub,
          label: `Updated ${sub.name}`,
          timestamp: sub.updatedAt,
          tone: 'default',
        })
      } else {
        events.push({
          id: `add-${sub.id}`,
          subscription: sub,
          label: `Added ${sub.name}`,
          timestamp: sub.createdAt,
          tone: 'success',
        })
      }
    }
    return events
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 5)
  }, [allSubscriptions])

  const handleSave = async (input: CreateSubscriptionInput) => {
    const result = editingSub
      ? await updateSubscription(editingSub.id, input)
      : await createSubscription(input)
    if (result.error) {
      notify({ title: 'Could not save subscription', description: result.error.message, variant: 'error' })
      return
    }
    notify({
      title: editingSub ? 'Subscription updated' : 'Subscription added',
      description: `${input.name} saved to your workspace.`,
      variant: 'success',
    })
  }

  return (
    <AppLayout
      title="Overview"
      subtitle="Understand your recurring expenses and stay ahead of every renewal."
      backgroundVariant="overview"
    >
      <div className="space-y-6">
        {/* Editorial Welcome Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Your subscriptions,{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                at a glance.
              </span>
            </h2>
            <p className="font-ui mt-1 text-sm text-muted-foreground">
              Understand your recurring expenses and stay ahead of every renewal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                setEditingSub(null)
                setAddModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add subscription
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
                    Subscriptions save locally now. Set{' '}
                    <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                    <code className="font-mono">.env.local</code> for Supabase Auth + Postgres sync.
                  </CardDescription>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.settings}>View Settings</Link>
              </Button>
            </CardHeader>
          </Card>
        )}

        {isConfigured && !user && (
          <Card>
            <CardContent className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <p className="font-heading text-sm font-semibold text-foreground">
                  Sign in to load your workspace
                </p>
                <p className="font-ui text-xs text-muted-foreground">
                  Your subscriptions, health scores, and preferences are protected by Supabase Row Level Security.
                </p>
              </div>
              <Button asChild size="sm">
                <Link to={ROUTES.auth}>Sign in</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Top 4 Statistics */}
        <section aria-label="Key metrics">
          <MotionStaggerGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MotionStaggerItem>
              <StatCard
                label="Monthly Spending"
                value={formatCurrencyFromCents(summary.monthlySpendCents, summary.currency)}
                numericValue={summary.monthlySpendCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Normalized recurring monthly total"
                icon={DollarSign}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Annualized Spending"
                value={formatCurrencyFromCents(summary.annualProjectedCents, summary.currency)}
                numericValue={summary.annualProjectedCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Projected 12-month commitment"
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
                  summary.trialCount > 0
                    ? `${summary.trialCount} active trial(s) · ${summary.upcomingRenewalsCount} due in 14d`
                    : `${summary.upcomingRenewalsCount} renewing in 14 days`
                }
                icon={CreditCard}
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
                description="Review-flagged plans & trials"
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

        {/* A. Spending Overview + C. Subscription Breakdown */}
        <section aria-label="Spend analytics" className="relative grid gap-5 lg:grid-cols-2">
          <SectionAmbientGlow tone="dual" withDots />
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
        </section>

        {/* B. Upcoming Renewals + D. Subscription Health + E. Recent Activity */}
        <section aria-label="Workspace feeds" className="relative grid gap-5 lg:grid-cols-3">
          <SectionAmbientGlow tone="orange" />
          {/* B. Upcoming Renewals */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                  Upcoming Renewals
                </CardTitle>
                <CardDescription>Next scheduled recurring charges</CardDescription>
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
                  scriptAccent="no upcoming charges"
                  title="No renewals upcoming"
                  description="Active subscriptions with future billing dates appear here."
                  className="py-8"
                />
              ) : (
                <div className="divide-y divide-border">
                  {upcomingRenewals.map(({ sub, days }) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSub(sub)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-muted/35"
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

          {/* D. Subscription Health */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-success" aria-hidden="true" />
                  Subscription Health
                </CardTitle>
                <CardDescription>User-evaluated value scores</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                <Link to={ROUTES.insights}>
                  Value Engine
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="flex-1">
              {scoredSubscriptions.length === 0 ? (
                <EmptyState
                  icon={HeartPulse}
                  scriptAccent="rate value"
                  title="No health scores yet"
                  description="Score subscriptions inside Add/Edit or Insights to track value for cost."
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link to={ROUTES.insights}>Open Value Engine</Link>
                    </Button>
                  }
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  {scoredSubscriptions.map((sub) => {
                    const ev = sub.evaluation!
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSub(sub)}
                        className="w-full rounded-xl border border-border bg-background/60 p-3 text-left transition-colors hover:border-border-strong"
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
                              ev.score >= 75
                                ? 'bg-success'
                                : ev.score >= 55
                                  ? 'bg-emerald-500'
                                  : ev.score >= 35
                                    ? 'bg-primary'
                                    : 'bg-destructive',
                            )}
                            style={{ width: `${ev.score}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>{ev.classification}</span>
                          <span>{SUBSCRIPTION_CATEGORY_LABELS[sub.category]}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* E. Recent Activity */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                  Recent Activity
                </CardTitle>
                <CardDescription>Latest recorded ledger changes</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                <Link to={ROUTES.subscriptions}>
                  All
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="flex-1">
              {recentActivity.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  scriptAccent="a clean ledger"
                  title="No recent activity"
                  description="Added, updated, canceled, or archived subscriptions will show here."
                  className="py-8"
                />
              ) : (
                <div className="divide-y divide-border">
                  {recentActivity.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => setSelectedSub(event.subscription)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-muted/35"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'h-2 w-2 shrink-0 rounded-full',
                            event.tone === 'success'
                              ? 'bg-success'
                              : event.tone === 'warning'
                                ? 'bg-destructive'
                                : 'bg-primary',
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-heading truncate text-xs font-medium text-foreground">
                            {event.label}
                          </p>
                          <p className="font-numeric text-[11px] text-muted-foreground">
                            {formatShortDate(event.timestamp)}
                          </p>
                        </div>
                      </div>
                      <span className="font-numeric shrink-0 text-xs font-medium text-muted-foreground">
                        {formatCurrencyFromCents(
                          event.subscription.amountCents,
                          event.subscription.currency,
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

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
              if (!res.error) {
                notify({ title: `${sub.name} deleted`, variant: 'info' })
              }
            })
          }}
        />
      </div>
    </AppLayout>
  )
}
