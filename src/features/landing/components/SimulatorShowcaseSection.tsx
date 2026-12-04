import { ArrowRight, Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { AnimatedCounter, MotionSection } from './MotionSection'

const SAMPLE_SUBSCRIPTIONS = [
  { id: 's1', name: 'Entertainment Streaming (4K)', category: 'Entertainment', monthly: 499 },
  { id: 's2', name: 'Music Streaming', category: 'Music', monthly: 119 },
  { id: 's3', name: 'Cloud Storage 200GB', category: 'Cloud Storage', monthly: 130 },
  { id: 's4', name: 'Productivity Pro Suite', category: 'Productivity', monthly: 799 },
  { id: 's5', name: 'Other Utility Pass', category: 'Other Services', monthly: 299 },
] as const

export function SimulatorShowcaseSection() {
  const { user } = useAuth()
  const [reconsideredIds, setReconsideredIds] = useState<string[]>(['s1', 's5'])

  const toggleItem = (id: string) => {
    setReconsideredIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const { baselineMonthly, projectedMonthly, monthlySavings, annualSavings } = useMemo(() => {
    const baseline = SAMPLE_SUBSCRIPTIONS.reduce((sum, s) => sum + s.monthly, 0)
    const savings = SAMPLE_SUBSCRIPTIONS.reduce(
      (sum, s) => (reconsideredIds.includes(s.id) ? sum + s.monthly : sum),
      0,
    )
    return {
      baselineMonthly: baseline,
      projectedMonthly: baseline - savings,
      monthlySavings: savings,
      annualSavings: savings * 12,
    }
  }, [reconsideredIds])

  return (
    <MotionSection id="simulator" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full border border-[#7C3AED]/25 bg-[#7C3AED]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#7C3AED]">
              Interactive Demo
            </span>
            <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
              What could you save by reconsidering?
            </h2>
            <p className="mt-3 text-sm text-[#52525B] sm:text-base">
              Select sample subscriptions below to simulate your monthly and annual cashflow impact.
              Demo selections stay in your browser and are never saved.
            </p>
          </div>

          <Link
            to={user ? ROUTES.simulator : `${ROUTES.auth}?mode=signup`}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FF6B1A] px-6 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#EA580C] active:scale-[0.98]"
          >
            <span>Explore Savings Simulator</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 rounded-2xl border border-black/10 bg-[#F4F4F5] p-5 lg:col-span-7">
            <div className="mb-2 flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              <span>Select plans to pause or cancel</span>
              <span>Sample Data</span>
            </div>
            {SAMPLE_SUBSCRIPTIONS.map((item) => {
              const checked = reconsideredIds.includes(item.id)
              return (
                <label
                  key={item.id}
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-all select-none',
                    checked
                      ? 'border-[#FF6B1A] bg-white shadow-xs'
                      : 'border-black/8 bg-white/75 hover:bg-white',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.id)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-md border transition-colors',
                        checked
                          ? 'border-[#FF6B1A] bg-[#FF6B1A] text-white'
                          : 'border-zinc-300 bg-white',
                      )}
                    >
                      {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </span>
                    <div>
                      <p className={cn('text-sm font-semibold text-[#18191B]', checked && 'line-through opacity-70')}>
                        {item.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">{item.category}</p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#18191B]">
                    ₹{item.monthly}/mo
                  </span>
                </label>
              )
            })}
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-[#18191B] p-6 text-white sm:p-8 lg:col-span-5">
            <div className="space-y-6">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Projected Monthly Expense
                </span>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-black text-white">
                    <AnimatedCounter value={projectedMonthly} prefix="₹" />
                    <span className="text-sm font-normal text-zinc-400">/mo</span>
                  </span>
                  {monthlySavings > 0 && (
                    <span className="font-mono text-sm text-zinc-500 line-through">
                      ₹{baselineMonthly}
                    </span>
                  )}
                </div>
              </div>

              <div className="border-t border-white/10 pt-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Projected Annualized Expense
                </span>
                <p className="mt-1 font-mono text-2xl font-bold text-zinc-200">
                  <AnimatedCounter value={projectedMonthly * 12} prefix="₹" />
                  <span className="text-xs font-normal text-zinc-400">/yr</span>
                </p>
              </div>

              <div className="rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4ADE80]">
                  Potential Annual Savings
                </span>
                <p className="mt-1 font-mono text-3xl font-black text-[#4ADE80]">
                  <AnimatedCounter value={annualSavings} prefix="₹" />
                </p>
                <p className="mt-1 text-xs text-zinc-300">
                  Reclaimed from {reconsideredIds.length} reconsidered sample subscription(s)
                </p>
              </div>
            </div>

            <p className="mt-6 text-[11px] text-zinc-400">
              Note: Simulating savings helps you plan; canceling a service must still be completed
              directly with the provider.
            </p>
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
