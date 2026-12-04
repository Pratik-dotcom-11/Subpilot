import {
  CalendarClock,
  CreditCard,
  DollarSign,
  Plus,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
import { CategoryBreakdownChart, SpendTrendChart } from '@/components/charts'
import { DataTable, type DataTableColumn, StatCard } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
} from '@/features/analytics'
import { SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES, SUBSCRIPTION_STATUS_LABELS } from '@/lib/constants'
import type { CreateSubscriptionInput, Subscription } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

export function DashboardPage() {
  const { isConfigured, user } = useAuth()
  const {
    subscriptions,
    isLoading,
    error,
    isLocalMode,
    refresh,
    createSubscription,
  } = useSubscriptions()
  const { notify } = useNotifications()
  const [addModalOpen, setAddModalOpen] = useState(false)

  const summary = useMemo(() => computeSubscriptionSummary(subscriptions), [subscriptions])
  const categoryData = useMemo(() => computeSpendByCategory(subscriptions), [subscriptions])
  const trajectoryData = useMemo(() => computeSpendTrajectory(subscriptions), [subscriptions])

  const handleCreate = async (input: CreateSubscriptionInput) => {
    const result = await createSubscription(input)
    if (result.error) {
      notify({ title: 'Could not add subscription', description: result.error.message, variant: 'error' })
      return
    }
    notify({ title: 'Subscription added', description: `${input.name} is now tracked.`, variant: 'success' })
  }

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'name',
      header: 'Service',
      sortAccessor: (row) => row.name.toLowerCase(),
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          {row.vendor && <p className="text-xs text-muted-foreground">{row.vendor}</p>}
        </div>
      ),
    },
    {
      id: 'cycle',
      header: 'Cycle',
      cell: (row) => (
        <span className="text-muted-foreground">{BILLING_CYCLE_LABELS[row.billingCycle]}</span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>
          {SUBSCRIPTION_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      id: 'nextBilling',
      header: 'Next Renewal',
      sortAccessor: (row) => row.nextBillingDate,
      cell: (row) => (
        <span className="text-muted-foreground">{formatShortDate(row.nextBillingDate)}</span>
      ),
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortAccessor: (row) => row.amountCents,
      cell: (row) => (
        <span className="font-mono font-medium tabular-nums">
          {formatCurrencyFromCents(row.amountCents, row.currency)}
        </span>
      ),
    },
  ]

  return (
    <AppLayout
      title="Overview"
      subtitle={
        isLocalMode
          ? 'Local workspace active · Configure Supabase for cloud sync'
          : 'Your subscriptions. Your money. Your decisions.'
      }
    >
      <div className="space-y-6">
        {!isConfigured && (
          <Card className="border-warning/35 bg-warning/5">
            <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div>
                  <CardTitle>Running in local browser storage mode</CardTitle>
                  <CardDescription className="mt-1">
                    You can add and test subscriptions locally now. Add{' '}
                    <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to{' '}
                    <code className="font-mono">.env.local</code> for PostgreSQL + Auth sync.
                  </CardDescription>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" onClick={() => setAddModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add subscription
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to={ROUTES.settings}>Setup</Link>
                </Button>
              </div>
            </CardHeader>
          </Card>
        )}

        {isConfigured && !user && (
          <Card>
            <CardContent className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-foreground">Sign in to load your workspace</p>
                <p className="text-xs text-muted-foreground">
                  Your subscriptions are protected by Supabase Row Level Security.
                </p>
              </div>
              <Button asChild size="sm">
                <Link to={ROUTES.auth}>Sign in</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <section aria-label="Key metrics">
          <MotionStaggerGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MotionStaggerItem>
              <StatCard
                label="Monthly Burn"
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
                label="Annual Projection"
                value={formatCurrencyFromCents(summary.annualProjectedCents, summary.currency)}
                numericValue={summary.annualProjectedCents}
                formatNumericValue={(cents) => formatCurrencyFromCents(cents, summary.currency)}
                description="Estimated 12-month commitment"
                icon={TrendingUp}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Active Plans"
                value={String(summary.activeCount)}
                numericValue={summary.activeCount}
                formatNumericValue={(count) => String(count)}
                description="Active and trial subscriptions"
                icon={CreditCard}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
            <MotionStaggerItem>
              <StatCard
                label="Renewing in 14d"
                value={String(summary.upcomingRenewalsCount)}
                numericValue={summary.upcomingRenewalsCount}
                formatNumericValue={(count) => String(count)}
                description="Upcoming billing events"
                icon={CalendarClock}
                isLoading={isLoading}
              />
            </MotionStaggerItem>
          </MotionStaggerGroup>
        </section>

        <section aria-label="Spend analytics" className="grid gap-6 lg:grid-cols-2">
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

        <section aria-label="Tracked subscriptions" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Tracked Subscriptions
            </h2>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setAddModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Quick add
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.subscriptions}>Manage all</Link>
              </Button>
            </div>
          </div>
          <DataTable
            data={subscriptions.slice(0, 6)}
            columns={columns}
            getRowKey={(row) => row.id}
            isLoading={isLoading}
            errorMessage={error?.message}
            onRetry={() => void refresh()}
            emptyTitle="No subscriptions tracked yet"
            emptyDescription="Add your first recurring service to unlock renewal schedules and spend intelligence."
            emptyAction={
              <Button onClick={() => setAddModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add subscription
              </Button>
            }
          />
        </section>

        {addModalOpen && (
          <SubscriptionFormModal
            open={addModalOpen}
            onOpenChange={setAddModalOpen}
            onSubmit={handleCreate}
          />
        )}
      </div>
    </AppLayout>
  )
}
