import { useMemo, useState } from 'react'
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
import { ChartCard } from '@/components/charts'
import { cn } from '@/lib/utils'
import { formatCurrencyFromCents } from '@/utils/currency'

interface BeforeAfterComparisonChartProps {
  currentMonthlyCents: number
  projectedMonthlyCents: number
  savingsMonthlyCents: number
  currentAnnualCents: number
  projectedAnnualCents: number
  savingsAnnualCents: number
  currency: string
  isLoading?: boolean
}

type HorizonMode = 'monthly' | 'annual'

export function BeforeAfterComparisonChart({
  currentMonthlyCents,
  projectedMonthlyCents,
  savingsMonthlyCents,
  currentAnnualCents,
  projectedAnnualCents,
  savingsAnnualCents,
  currency,
  isLoading = false,
}: BeforeAfterComparisonChartProps) {
  const [horizon, setHorizon] = useState<HorizonMode>('monthly')

  const chartData = useMemo(() => {
    const isMonthly = horizon === 'monthly'
    return [
      {
        stage: 'Before (Current)',
        amountCents: isMonthly ? currentMonthlyCents : currentAnnualCents,
        color: 'var(--foreground)',
      },
      {
        stage: 'After (Projected)',
        amountCents: isMonthly ? projectedMonthlyCents : projectedAnnualCents,
        color: 'var(--primary)',
      },
      {
        stage: 'Potential Savings',
        amountCents: isMonthly ? savingsMonthlyCents : savingsAnnualCents,
        color: 'var(--success)',
      },
    ]
  }, [
    currentAnnualCents,
    currentMonthlyCents,
    horizon,
    projectedAnnualCents,
    projectedMonthlyCents,
    savingsAnnualCents,
    savingsMonthlyCents,
  ])

  const isEmpty = currentMonthlyCents === 0 && savingsMonthlyCents === 0

  return (
    <ChartCard
      title="Before vs. After Spending Comparison"
      description={
        horizon === 'monthly'
          ? 'Live normalized monthly spending comparison as you toggle plans'
          : 'Live 12-month annualized spending comparison (monthly equivalents × 12)'
      }
      isLoading={isLoading}
      isEmpty={isEmpty}
      emptyTitle="No recurring expenses to compare yet"
      emptyDescription="Add active subscriptions first to compare current and projected spending."
      actions={
        <div
          className="inline-flex rounded-lg border border-border bg-background/80 p-0.5"
          role="group"
          aria-label="Chart cadence"
        >
          {(['monthly', 'annual'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setHorizon(mode)}
              className={cn(
                'font-ui rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                horizon === mode
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {mode === 'monthly' ? 'Monthly' : 'Yearly'}
            </button>
          ))}
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="stage"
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
            width={82}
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
              horizon === 'monthly' ? 'Monthly Equivalent' : 'Annualized Total',
            ]}
          />
          <Bar
            dataKey="amountCents"
            radius={[8, 8, 0, 0]}
            maxBarSize={64}
            isAnimationActive
            animationDuration={450}
            animationEasing="ease-out"
          >
            {chartData.map((entry) => (
              <Cell key={entry.stage} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
