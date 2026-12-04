import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrencyFromCents } from '@/utils/currency'
import { ChartCard } from './ChartCard'
import type { SpendTrendPoint } from './SpendTrendChart'

interface MonthlySpendingBarChartProps {
  data: readonly SpendTrendPoint[]
  currency?: string
  title?: string
  description?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function MonthlySpendingBarChart({
  data,
  currency = 'INR',
  title = 'Monthly Spending Overview',
  description = 'Projected monthly recurring charges across your active billing cadence',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: MonthlySpendingBarChartProps) {
  return (
    <ChartCard
      title={title}
      description={description}
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No monthly charges yet"
      emptyDescription="Add active subscriptions to inspect monthly bar breakdowns."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...data]} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(cents: number) => formatCurrencyFromCents(cents, currency)}
            width={76}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-elevated)', opacity: 0.45 }}
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border-strong)',
              borderRadius: '0.625rem',
              color: 'var(--popover-foreground)',
              fontSize: '0.75rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
            formatter={(value) => [
              formatCurrencyFromCents(Number(value ?? 0), currency),
              'Scheduled Spend',
            ]}
          />
          <Bar
            dataKey="amountCents"
            fill="var(--chart-1)"
            radius={[6, 6, 0, 0]}
            maxBarSize={38}
            isAnimationActive
            animationDuration={1150}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
