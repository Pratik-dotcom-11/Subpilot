import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatCurrencyFromCents } from '@/utils/currency'
import { ChartCard } from './ChartCard'
import type { CategorySpendPoint } from './CategoryBreakdownChart'

const DONUT_COLORS = [
  '#FF641C',
  '#16A34A',
  '#191919',
  '#D97706',
  '#2563EB',
  '#777777',
] as const

interface CategoryDonutChartProps {
  data: readonly CategorySpendPoint[]
  currency?: string
  periodMode?: 'monthly' | 'yearly'
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function CategoryDonutChart({
  data,
  currency = 'INR',
  periodMode = 'monthly',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: CategoryDonutChartProps) {
  const multiplier = periodMode === 'yearly' ? 12 : 1
  const scaledData = data.map((point) => ({
    category: point.category,
    amountCents: point.amountCents * multiplier,
  }))
  const totalCents = scaledData.reduce((sum, item) => sum + item.amountCents, 0)

  return (
    <ChartCard
      title="Subscription Distribution"
      description={
        periodMode === 'yearly'
          ? 'Annualized category share across active subscriptions'
          : 'Monthly category share across active subscriptions'
      }
      isLoading={isLoading}
      isEmpty={scaledData.length === 0}
      emptyTitle="No category distribution yet"
      emptyDescription="Categorized subscriptions will render in this donut chart."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <div className="flex h-full flex-col items-center gap-3 sm:flex-row">
        <div className="h-48 w-full flex-1 sm:h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={scaledData}
                dataKey="amountCents"
                nameKey="category"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={3}
                strokeWidth={0}
                isAnimationActive
                animationDuration={1150}
                animationEasing="ease-out"
              >
                {scaledData.map((entry, idx) => (
                  <Cell
                    key={entry.category}
                    fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--popover)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '0.625rem',
                  color: 'var(--popover-foreground)',
                  fontSize: '0.75rem',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
                }}
                formatter={(value, name) => {
                  const num = Number(value ?? 0)
                  const pct = totalCents > 0 ? Math.round((num / totalCents) * 100) : 0
                  return [
                    `${formatCurrencyFromCents(num, currency)} (${pct}%)`,
                    String(name ?? ''),
                  ]
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="w-full space-y-1.5 sm:w-48">
          {scaledData.slice(0, 5).map((item, idx) => {
            const pct = totalCents > 0 ? Math.round((item.amountCents / totalCents) * 100) : 0
            return (
              <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    aria-hidden="true"
                  />
                  <span className="font-ui truncate text-muted-foreground">{item.category}</span>
                </span>
                <span className="font-numeric shrink-0 font-semibold text-foreground">{pct}%</span>
              </div>
            )
          })}
        </div>
      </div>
    </ChartCard>
  )
}
