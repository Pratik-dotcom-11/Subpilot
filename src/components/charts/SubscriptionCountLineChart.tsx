import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SubscriptionCountPoint } from '@/features/analytics'
import { ChartCard } from './ChartCard'

interface SubscriptionCountLineChartProps {
  data: readonly SubscriptionCountPoint[]
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function SubscriptionCountLineChart({
  data,
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: SubscriptionCountLineChartProps) {
  return (
    <ChartCard
      title="Subscription Count Over Time"
      description="Historical active subscription count across the selected filter window"
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No timeline history yet"
      emptyDescription="Track subscriptions to see portfolio growth and additions over time."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={[...data]} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            allowDecimals={false}
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border-strong)',
              borderRadius: '0.625rem',
              color: 'var(--popover-foreground)',
              fontSize: '0.75rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
            formatter={(value, name) => [
              String(value ?? 0),
              name === 'activeCount' ? 'Active Subscriptions' : 'Added in Period',
            ]}
          />
          <Line
            type="monotone"
            dataKey="activeCount"
            stroke="var(--chart-1)"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: 'var(--chart-1)' }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="addedCount"
            stroke="var(--chart-2)"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={{ r: 2.5, fill: 'var(--chart-2)' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
