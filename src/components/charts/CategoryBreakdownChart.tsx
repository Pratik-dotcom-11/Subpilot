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

export interface CategorySpendPoint {
  category: string
  amountCents: number
}

interface CategoryBreakdownChartProps {
  data: readonly CategorySpendPoint[]
  currency?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function CategoryBreakdownChart({
  data,
  currency = 'USD',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: CategoryBreakdownChartProps) {
  return (
    <ChartCard
      title="Spend by Category"
      description="Breakdown of recurring commitments across categories"
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No category breakdown yet"
      emptyDescription="Categorized subscriptions will appear here automatically."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...data]} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="category"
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
            width={72}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-elevated)', opacity: 0.45 }}
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border-strong)',
              borderRadius: '0.625rem',
              color: 'var(--popover-foreground)',
              fontSize: '0.75rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.35)',
            }}
            formatter={(value) => [
              formatCurrencyFromCents(Number(value ?? 0), currency),
              'Monthly Equivalent',
            ]}
          />
          <Bar
            dataKey="amountCents"
            fill="var(--chart-2)"
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
            isAnimationActive
            animationDuration={1150}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
