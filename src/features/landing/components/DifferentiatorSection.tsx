import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Info, KeyRound, Lock, MailCheck, ShieldCheck } from 'lucide-react'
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
    tone: 'text-[#4ADE80] bg-[#22C55E]/15',
    bar: 'bg-[#22C55E]',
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
    tone: 'text-[#F87171] bg-[#EF4444]/15',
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
      className="border-t border-white/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-[#22C55E]/30 bg-[#22C55E]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#4ADE80]">
              Intelligence · Plans · Security
            </span>
            <span className="font-script text-[1.45rem] leading-none text-[#A78BFA]">
              verified clarity
            </span>
          </div>
          <h2 className="type-h2 mt-3 text-white">
            Honest intelligence.{' '}
            <span className="font-editorial font-semibold italic text-[#A78BFA]">Private</span>{' '}
            by design.
          </h2>
          <p className="type-body-lg mt-3 text-[#9A9AA8]">
            Combine provider adapters, read-only Gmail evidence, regional plan comparison, and
            value scoring — without compromising account security.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* LEFT: Subscription Value Engine Showcase */}
          <MotionReveal
            variant="fadeLeft"
            className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-6 shadow-[0_14px_38px_rgba(0,0,0,0.4)] transition-all duration-200 hover:border-white/[0.14] lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                  Subscription Intelligence &amp; Value Engine
                </span>
                <span className="text-[11px] font-medium text-zinc-400">
                  Source-Prioritized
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
                          ? 'border-[#8B5CF6]/55 bg-[#1B1829] shadow-[0_0_24px_rgba(124,58,237,0.16)]'
                          : 'border-white/[0.07] bg-[#17171F] hover:border-white/[0.15]',
                      )}
                    >
                      <p className="text-xs font-semibold text-white">{item.name}</p>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="font-numeric text-lg font-extrabold text-white">
                          {item.score}/100
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.tone}`}
                        >
                          {item.status}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Score bar & 4 criteria */}
              <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#17171F] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    {activeExample.name} — {activeExample.status}
                  </span>
                  <span className="font-numeric font-bold text-white">
                    <AnimatedCounter value={activeExample.score} />/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={cn('h-full rounded-full', activeExample.bar)}
                    initial={prefersReduced ? false : { width: 0 }}
                    animate={{ width: `${activeExample.pct}%` }}
                    transition={{
                      duration: ANIMATION_TIMING.startup,
                      ease: ANIMATION_EASING.easeOut,
                    }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-white/[0.06] bg-[#121218] px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Usage frequency</span>
                    <span className="font-semibold text-white">{activeExample.usage}</span>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#121218] px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Perceived importance</span>
                    <span className="font-semibold text-white">{activeExample.importance}</span>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#121218] px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Satisfaction</span>
                    <span className="font-semibold text-white">{activeExample.satisfaction}</span>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#121218] px-3 py-2">
                    <span className="block text-[10px] text-zinc-500">Affordability</span>
                    <span className="font-semibold text-white">{activeExample.affordability}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.07] bg-[#17171F] p-3 text-[11px] leading-relaxed text-zinc-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A78BFA]" aria-hidden="true" />
              <p>
                Status priority resolves authoritative providers ahead of Gmail receipts and manual
                updates — and Health Scores reflect only the details you record.
              </p>
            </div>
          </MotionReveal>

          {/* RIGHT: Compact Interactive Savings Simulator Preview */}
          <MotionReveal
            variant="fadeRight"
            className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-6 shadow-[0_14px_38px_rgba(0,0,0,0.4)] transition-all duration-200 hover:border-white/[0.14] lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">Interactive Savings Simulator</span>
                <span className="text-[11px] font-medium text-zinc-400">Sample Data · Demo Only</span>
              </div>
              <p className="mt-1 text-xs text-[#9A9AA8]">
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
                          ? 'border-[#8B5CF6]/55 bg-[#7C3AED]/12'
                          : 'border-white/[0.07] bg-[#17171F] hover:border-white/[0.14]',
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
                              ? 'border-[#8B5CF6] bg-[#7C3AED] text-white'
                              : 'border-white/20 bg-[#121218]',
                          )}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </span>
                        <span
                          className={cn(
                            'text-xs font-semibold text-white',
                            checked && 'line-through opacity-60',
                          )}
                        >
                          {plan.name}
                        </span>
                      </div>
                      <span className="font-numeric text-xs font-semibold text-zinc-200">
                        ₹{plan.monthly}/mo
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#8B5CF6]/30 bg-gradient-to-br from-[#1C1630] to-[#14141B] p-4 text-white">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p className="text-[10px] uppercase text-zinc-400">Monthly</p>
                  <p className="font-numeric mt-0.5 text-base font-bold text-white">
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
                    ? `Saves ₹${monthlySavings}/mo · Never auto-cancels externally`
                    : 'Select a plan above to model savings'}
                </span>
                <Link
                  to={user ? ROUTES.plans : `${ROUTES.auth}?mode=signup`}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_4px_14px_rgba(124,58,237,0.4)] hover:bg-[#8B5CF6]"
                >
                  <span>Explore Plans</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </MotionReveal>
        </div>

        {/* Security & Privacy Assurance Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: MailCheck,
              title: 'Read-Only Gmail OAuth',
              desc: 'Separate from login via gmail.readonly, encrypted token storage, and instant revoke.',
              tone: 'text-[#4ADE80]',
            },
            {
              icon: Lock,
              title: 'Supabase PostgreSQL RLS',
              desc: 'Every user subscription, payment record, and evidence log stays strictly user-scoped.',
              tone: 'text-[#A78BFA]',
            },
            {
              icon: KeyRound,
              title: 'HMAC-SHA256 Payments',
              desc: 'Razorpay Sandbox verification and idempotent webhooks never trust client-only status.',
              tone: 'text-[#38BDF8]',
            },
            {
              icon: ShieldCheck,
              title: 'Zero Raw Card Storage',
              desc: 'Only masked last-4 or UPI labels are saved; full CSV/JSON export & deletion in Settings.',
              tone: 'text-[#FB923C]',
            },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
              >
                <Icon className={cn('h-4 w-4', item.tone)} aria-hidden="true" />
                <h3 className="mt-2.5 text-xs font-bold text-white">{item.title}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#9A9AA8]">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </div>
    </MotionSection>
  )
}
