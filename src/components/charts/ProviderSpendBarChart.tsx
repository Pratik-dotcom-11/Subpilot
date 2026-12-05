import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ProviderSpendPoint } from '@/features/analytics'
import { formatCurrencyFromCents } from '@/utils/currency'
import { ChartCard } from './ChartCard'

interface ProviderSpendBarChartProps {
  data: readonly ProviderSpendPoint[]
  currency?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function ProviderSpendBarChart({
  data,
  currency = 'INR',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: ProviderSpendBarChartProps) {
  return (
    <ChartCard
      title="Spending by Provider"
      description="Normalized monthly cost ranked across your active vendors"
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No provider spend yet"
      emptyDescription="Active subscriptions grouped by provider or brand appear here."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...data]}
          layout="vertical"
          margin={{ top: 6, right: 16, left: 6, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis
            type="number"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(cents: number) => formatCurrencyFromCents(cents, currency)}
          />
          <YAxis
            type="category"
            dataKey="provider"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={108}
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
            formatter={(value, _name, item) => {
              const pt = item?.payload as ProviderSpendPoint | undefined
              return [
                `${formatCurrencyFromCents(Number(value ?? 0), currency)}/mo (${pt?.planCount ?? 1} plan${pt?.planCount === 1 ? '' : 's'})`,
                'Monthly Equivalent',
              ]
            }}
          />
          <Bar
            dataKey="monthlyCents"
            fill="var(--chart-1)"
            radius={[0, 6, 6, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
