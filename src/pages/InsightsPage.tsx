import { PieChart, TrendingUp } from 'lucide-react'
import { useMemo } from 'react'
import { CategoryBreakdownChart, SpendTrendChart } from '@/components/charts'
import { StatCard } from '@/components/common'
import {
  computeSpendByCategory,
  computeSpendTrajectory,
  computeSubscriptionSummary,
} from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { AppLayout } from '@/layouts/AppLayout'
import { formatCurrencyFromCents } from '@/utils/currency'

export function InsightsPage() {
  const { subscriptions, isLoading, error, refresh } = useSubscriptions()

  const summary = useMemo(() => computeSubscriptionSummary(subscriptions), [subscriptions])
  const categoryData = useMemo(() => computeSpendByCategory(subscriptions), [subscriptions])
  const trajectoryData = useMemo(() => computeSpendTrajectory(subscriptions), [subscriptions])

  return (
    <AppLayout
      title="Insights"
      subtitle="Recurring cost distribution, spend velocity, and annualized run rate"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Normalized Monthly Spend"
            value={formatCurrencyFromCents(summary.monthlySpendCents, summary.currency)}
            description="Equivalent monthly commitment across active cycles"
            icon={TrendingUp}
            isLoading={isLoading}
          />
          <StatCard
            label="Annualized Run Rate"
            value={formatCurrencyFromCents(summary.annualProjectedCents, summary.currency)}
            description="Projected 12-month recurring total"
            icon={PieChart}
            isLoading={isLoading}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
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
      </div>
    </AppLayout>
  )
}
