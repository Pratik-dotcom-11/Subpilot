import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrencyFromCents } from '@/utils/currency'
import { ChartCard } from './ChartCard'

export interface SpendTrendPoint {
  period: string
  amountCents: number
}

interface SpendTrendChartProps {
  data: readonly SpendTrendPoint[]
  currency?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function SpendTrendChart({
  data,
  currency = 'USD',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: SpendTrendChartProps) {
  return (
    <ChartCard
      title="Monthly Spend Trajectory"
      description="Normalized recurring spend across billing periods"
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No spend history yet"
      emptyDescription="Once subscriptions are tracked, monthly spend trends will render here."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={[...data]} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="subpilotSpendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.32} />
              <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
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
            width={72}
          />
          <Tooltip
            cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }}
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
              'Monthly Spend',
            ]}
          />
          <Area
            type="monotone"
            dataKey="amountCents"
            stroke="var(--chart-1)"
            strokeWidth={2}
            isAnimationActive
            animationDuration={1150}
            animationEasing="ease-out"
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--background)', fill: 'var(--chart-1)' }}
            fill="url(#subpilotSpendGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
