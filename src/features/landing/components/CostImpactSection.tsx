import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AnimatedCounter, MotionSection } from './MotionSection'

const ILLUSTRATIVE_EXPENSES = [
  { category: 'Productivity', monthly: 799, color: '#FF6B1A' },
  { category: 'Entertainment', monthly: 499, color: '#18191B' },
  { category: 'Other Services', monthly: 299, color: '#7C3AED' },
  { category: 'Cloud Storage', monthly: 130, color: '#2563EB' },
  { category: 'Music', monthly: 119, color: '#16A34A' },
] as const

const MONTHLY_TOTAL = 1846
const ANNUAL_TOTAL = 22152

export function CostImpactSection() {
  return (
    <MotionSection id="cost-impact" className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
              Illustrative Example
            </span>
            <h2 className="mt-4 text-3xl font-black leading-[1.02] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
              Little payments. <span className="text-[#FF6B1A]">A bigger picture.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#52525B] sm:text-base">
              Small monthly subscriptions compound silently across the year. Seeing the annualized
              total turns vague charges into clear financial decisions.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-black/10 bg-white px-5 py-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Illustrative Monthly Total
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#18191B]">
                <AnimatedCounter value={MONTHLY_TOTAL} prefix="₹" />
                <span className="text-xs font-normal text-zinc-500">/mo</span>
              </p>
            </div>
            <div className="rounded-2xl border border-[#FF6B1A]/25 bg-[#18191B] px-5 py-4 text-white shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Illustrative Annual Total
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#FF6B1A]">
                <AnimatedCounter value={ANNUAL_TOTAL} prefix="₹" />
                <span className="text-xs font-normal text-zinc-400">/yr</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-xs lg:col-span-5">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Sample Monthly Stack
              </span>
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                Demonstration Only
              </span>
            </div>
            <ul className="mt-4 space-y-3.5">
              {ILLUSTRATIVE_EXPENSES.map((item) => (
                <li key={item.category} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[#18191B]">{item.category}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-semibold text-[#18191B]">₹{item.monthly}</span>
                    <span className="text-xs text-zinc-500">/mo</span>
                    <span className="ml-2 text-xs text-zinc-400">
                      (₹{(item.monthly * 12).toLocaleString('en-IN')}/yr)
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-zinc-200 pt-3 text-[11px] text-zinc-500">
              Note: Values shown above are illustrative example figures to demonstrate annual cost
              accumulation, not actual user statistics.
            </p>
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#18191B]">
                  Monthly Spend vs. Annual Commitment
                </h3>
                <p className="text-xs text-zinc-500">
                  Illustrative breakdown across five everyday categories
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#16A34A]">
                12× multiplier
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...ILLUSTRATIVE_EXPENSES]}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                >
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => `₹${v}`}
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    stroke="#18191B"
                    fontSize={12}
                    width={110}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F4F4F5' }}
                    contentStyle={{
                      backgroundColor: '#18191B',
                      border: 'none',
                      borderRadius: '0.625rem',
                      color: '#FAFAFA',
                      fontSize: '0.75rem',
                    }}
                    formatter={(val) => [`₹${Number(val ?? 0)}/mo`, 'Monthly Cost']}
                  />
                  <Bar dataKey="monthly" radius={[0, 8, 8, 0]} maxBarSize={28}>
                    {ILLUSTRATIVE_EXPENSES.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
