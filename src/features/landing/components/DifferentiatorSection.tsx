import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Info, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING, MotionReveal } from '@/animations'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { AnimatedCounter, MotionSection } from './MotionSection'

const HEALTH_EXAMPLES = [
  {
    id: 'spotify',
    name: 'Spotify',
    score: 85,
    status: 'High Value',
    usage: 'Daily',
    importance: 'High',
    satisfaction: '4.5 / 5',
    affordability: 'Comfortable',
    tone: 'text-[#16A34A] bg-[#16A34A]/10',
    bar: 'bg-[#16A34A]',
    pct: 85,
  },
  {
    id: 'review',
    name: 'Streaming Plus',
    score: 32,
    status: 'Consider Reviewing',
    usage: 'Rarely',
    importance: 'Low',
    satisfaction: '2.0 / 5',
    affordability: 'Low Value for Cost',
    tone: 'text-[#EF4444] bg-[#EF4444]/10',
    bar: 'bg-[#EF4444]',
    pct: 32,
  },
] as const

const SAMPLE_PLANS = [
  { id: 'p1', name: 'Entertainment Streaming', category: 'Entertainment', monthly: 499 },
  { id: 'p2', name: 'Music Streaming', category: 'Music', monthly: 119 },
  { id: 'p3', name: 'Cloud Storage 200GB', category: 'Cloud', monthly: 130 },
  { id: 'p4', name: 'Productivity Suite', category: 'Productivity', monthly: 799 },
] as const

export function DifferentiatorSection() {
  const { user } = useAuth()
  const prefersReduced = useReducedMotion()
  const [selectedExampleId, setSelectedExampleId] = useState<'spotify' | 'review'>('spotify')
  const [reconsideredIds, setReconsideredIds] = useState<string[]>(['p1'])

  const activeExample =
    HEALTH_EXAMPLES.find((e) => e.id === selectedExampleId) ?? HEALTH_EXAMPLES[0]

  const togglePlan = (id: string) => {
    setReconsideredIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const { projectedMonthly, monthlySavings, annualSavings } = useMemo(() => {
    const baseline = SAMPLE_PLANS.reduce((sum, p) => sum + p.monthly, 0)
    const savings = SAMPLE_PLANS.reduce(
      (sum, p) => (reconsideredIds.includes(p.id) ? sum + p.monthly : sum),
      0,
    )
    return {
      projectedMonthly: baseline - savings,
      monthlySavings: savings,
      annualSavings: savings * 12,
    }
  }, [reconsideredIds])

  return (
    <MotionSection
      id="differentiator"
      className="border-t border-black/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-[#16A34A]/25 bg-[#16A34A]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
              What Makes Subpilot Different
            </span>
            <span className="font-script text-[1.45rem] leading-none text-[#FF6B1A]">
              intentional spending
            </span>
          </div>
          <h2 className="type-h2 mt-3 text-[#18191B]">
            Know what you pay.{' '}
            <span className="font-editorial font-semibold italic text-[#FF6B1A]">Understand</span>{' '}
            what you get.
          </h2>
          <p className="type-body-lg mt-3 text-[#52525B]">
            Subpilot doesn&apos;t just show you what you spend. It helps you understand whether your
            subscriptions are worth keeping.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* LEFT: Subscription Value Engine Showcase */}
          <MotionReveal
            variant="fadeLeft"
            className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-shadow duration-200 hover:shadow-md lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18191B]">
                  <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                  Subscription Value Engine
                </span>
                <span className="text-[11px] font-medium text-zinc-500">
                  Illustrative Examples
                </span>
              </div>

              {/* Two side-by-side comparison tabs */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {HEALTH_EXAMPLES.map((item) => {
                  const isActive = item.id === selectedExampleId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedExampleId(item.id)}
                      className={cn(
                        'rounded-xl border p-3 text-left transition-all',
                        isActive
                          ? 'border-[#18191B] bg-[#FAFAFB] shadow-2xs'
                          : 'border-black/[0.07] bg-white hover:bg-[#FAFAFB]',
                      )}
                    >
                      <p className="text-xs font-semibold text-[#18191B]">{item.name}</p>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="font-numeric text-lg font-extrabold text-[#18191B]">
                          {item.score}/100
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.tone}`}>
                          {item.status}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Score bar & 4 criteria */}
              <div className="mt-4 rounded-xl border border-black/[0.06] bg-[#FAFAFB] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#18191B]">
                    {activeExample.name} — {activeExample.status}
                  </span>
                  <span className="font-numeric font-bold text-[#18191B]">
                    <AnimatedCounter value={activeExample.score} />/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                  <motion.div
                    className={cn('h-full rounded-full', activeExample.bar)}
                    initial={prefersReduced ? false : { width: 0 }}
                    animate={{ width: `${activeExample.pct}%` }}
                    transition={{ duration: ANIMATION_TIMING.startup, ease: ANIMATION_EASING.easeOut }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-white px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Usage frequency</span>
                    <span className="font-semibold text-[#18191B]">{activeExample.usage}</span>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Perceived importance</span>
                    <span className="font-semibold text-[#18191B]">{activeExample.importance}</span>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Satisfaction</span>
                    <span className="font-semibold text-[#18191B]">{activeExample.satisfaction}</span>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Affordability</span>
                    <span className="font-semibold text-[#18191B]">{activeExample.affordability}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-black/[0.06] bg-[#FAFAFB] p-3 text-[11px] leading-relaxed text-zinc-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B1A]" aria-hidden="true" />
              <p>
                Scores are calculated from the information you provide—Subpilot does not
                automatically track your service usage.
              </p>
            </div>
          </MotionReveal>

          {/* RIGHT: Compact Interactive Savings Simulator Preview */}
          <MotionReveal
            variant="fadeRight"
            className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-shadow duration-200 hover:shadow-md lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#18191B]">
                  Interactive Savings Simulator
                </span>
                <span className="text-[11px] font-medium text-zinc-500">
                  Sample Data · Demo Only
                </span>
              </div>
              <p className="mt-1 text-xs text-[#52525B]">
                Select subscriptions below to preview how reconsidering them changes your monthly
                and annual spend.
              </p>

              <div className="mt-4 space-y-2">
                {SAMPLE_PLANS.map((plan) => {
                  const checked = reconsideredIds.includes(plan.id)
                  return (
                    <label
                      key={plan.id}
                      className={cn(
                        'flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors select-none',
                        checked
                          ? 'border-[#FF6B1A] bg-[#FF6B1A]/5'
                          : 'border-black/[0.07] bg-[#FAFAFB] hover:bg-white',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePlan(plan.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            'flex h-4.5 w-4.5 items-center justify-center rounded border transition-colors',
                            checked
                              ? 'border-[#FF6B1A] bg-[#FF6B1A] text-white'
                              : 'border-zinc-300 bg-white',
                          )}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </span>
                        <span
                          className={cn(
                            'text-xs font-semibold text-[#18191B]',
                            checked && 'line-through opacity-65',
                          )}
                        >
                          {plan.name}
                        </span>
                      </div>
                      <span className="font-numeric text-xs font-semibold text-[#18191B]">
                        ₹{plan.monthly}/mo
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-[#18191B] p-4 text-white">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p className="text-[10px] uppercase text-zinc-400">Monthly</p>
                  <p className="font-numeric mt-0.5 text-base font-bold">
                    <AnimatedCounter value={projectedMonthly} prefix="₹" />
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-400">Annual</p>
                  <p className="font-numeric mt-0.5 text-base font-bold text-zinc-200">
                    <AnimatedCounter value={projectedMonthly * 12} prefix="₹" />
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#4ADE80]">Potential Savings</p>
                  <p className="font-numeric mt-0.5 text-base font-extrabold text-[#4ADE80]">
                    <AnimatedCounter value={annualSavings} prefix="₹" suffix="/yr" />
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <span className="text-[10px] text-zinc-400">
                  {monthlySavings > 0
                    ? `Saves ₹${monthlySavings}/mo · Does not cancel external plans`
                    : 'Select a plan above to model savings'}
                </span>
                <Link
                  to={user ? ROUTES.simulator : `${ROUTES.auth}?mode=signup`}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FF6B1A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#EA580C]"
                >
                  <span>Try Simulator</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </MotionReveal>
        </div>
      </div>
    </MotionSection>
  )
}
