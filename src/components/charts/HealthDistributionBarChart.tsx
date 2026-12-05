import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { HealthDistributionPoint } from '@/features/analytics'
import { ChartCard } from './ChartCard'

const TIER_COLOR: Record<HealthDistributionPoint['tier'], string> = {
  'High Value': '#16A34A',
  'Good Value': '#22C55E',
  Review: '#D97706',
  'Low Value': '#DC2626',
  Unrated: '#777777',
}

interface HealthDistributionBarChartProps {
  data: readonly HealthDistributionPoint[]
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function HealthDistributionBarChart({
  data,
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: HealthDistributionBarChartProps) {
  const totalCount = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <ChartCard
      title="Subscription Health Distribution"
      description="Count of active subscriptions by Value Engine classification"
      isLoading={isLoading}
      isEmpty={totalCount === 0}
      emptyTitle="No active plans to classify yet"
      emptyDescription="Add subscriptions and evaluate them in the Value Engine."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...data]} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="tier"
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
            width={36}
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
            formatter={(value) => [`${value ?? 0} subscription(s)`, 'Count']}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
            {data.map((entry) => (
              <Cell key={entry.tier} fill={TIER_COLOR[entry.tier]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
