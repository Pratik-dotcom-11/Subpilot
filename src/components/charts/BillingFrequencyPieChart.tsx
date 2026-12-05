import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { FrequencyDistributionPoint } from '@/features/analytics'
import { formatCurrencyFromCents } from '@/utils/currency'
import { ChartCard } from './ChartCard'

const PIE_COLORS = ['#FF641C', '#16A34A', '#D97706', '#2563EB', '#191919', '#777777'] as const

interface BillingFrequencyPieChartProps {
  data: readonly FrequencyDistributionPoint[]
  currency?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  className?: string
}

export function BillingFrequencyPieChart({
  data,
  currency = 'INR',
  isLoading = false,
  errorMessage,
  onRetry,
  className,
}: BillingFrequencyPieChartProps) {
  const totalPlans = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <ChartCard
      title="Billing Frequency Distribution"
      description="Share of active plans by billing cadence (Pie chart)"
      isLoading={isLoading}
      isEmpty={data.length === 0}
      emptyTitle="No billing frequencies yet"
      emptyDescription="Active subscription cycles (Weekly, Monthly, Quarterly, Half-yearly, Yearly) render here."
      errorMessage={errorMessage}
      onRetry={onRetry}
      className={className}
    >
      <div className="flex h-full flex-col items-center gap-3 sm:flex-row">
        <div className="h-48 w-full flex-1 sm:h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={[...data]}
                dataKey="count"
                nameKey="label"
                outerRadius={78}
                strokeWidth={2}
                stroke="var(--card)"
                isAnimationActive
                animationDuration={900}
              >
                {data.map((entry, idx) => (
                  <Cell key={entry.cycle} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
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
                formatter={(value, name, item) => {
                  const pt = item?.payload as FrequencyDistributionPoint | undefined
                  const count = Number(value ?? 0)
                  const pct = totalPlans > 0 ? Math.round((count / totalPlans) * 100) : 0
                  return [
                    `${count} plan${count === 1 ? '' : 's'} (${pct}%) · ${formatCurrencyFromCents(pt?.monthlyCents ?? 0, currency)}/mo`,
                    String(name ?? ''),
                  ]
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="w-full space-y-1.5 sm:w-44">
          {data.map((item, idx) => {
            const pct = totalPlans > 0 ? Math.round((item.count / totalPlans) * 100) : 0
            return (
              <div key={item.cycle} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    aria-hidden="true"
                  />
                  <span className="font-ui truncate text-muted-foreground">{item.label}</span>
                </span>
                <span className="font-numeric shrink-0 font-semibold text-foreground">
                  {item.count} ({pct}%)
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </ChartCard>
  )
}
