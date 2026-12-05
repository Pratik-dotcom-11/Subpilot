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
import { formatShortDate } from '@/utils/date'
import type { PriceTrendPoint } from '../calculations'

interface HistoricalPriceChartProps {
  points: readonly PriceTrendPoint[]
  currency: string
  heightClassName?: string
}

export function HistoricalPriceChart({
  points,
  currency,
  heightClassName = 'h-48',
}: HistoricalPriceChartProps) {
  if (points.length === 0) return null

  return (
    <div className={heightClassName}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={[...points]} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="priceTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: string) => formatShortDate(val)}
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
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border-strong)',
              borderRadius: '0.625rem',
              color: 'var(--popover-foreground)',
              fontSize: '0.75rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
            labelFormatter={(label) => formatShortDate(String(label))}
            formatter={(value, _name, item) => {
              const payload = item?.payload as PriceTrendPoint | undefined
              return [
                `${formatCurrencyFromCents(Number(value ?? 0), currency)}${payload?.note ? ` · ${payload.note}` : ''}`,
                'Recorded Price',
              ]
            }}
          />
          <Area
            type="monotone"
            dataKey="amountCents"
            stroke="var(--primary)"
            strokeWidth={2.5}
            fill="url(#priceTrendFill)"
            dot={{ r: 4, fill: 'var(--primary)', strokeWidth: 2, stroke: 'var(--background)' }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
