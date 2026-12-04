import { motion, useReducedMotion } from 'framer-motion'
import { CalendarClock, CreditCard, DollarSign, HeartPulse, Sparkles, TrendingDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/lib/constants'
import { MotionSection } from './MotionSection'

const PREVIEW_BARS = [48, 62, 55, 78, 71, 66] as const

export function SolutionShowcaseSection() {
  const prefersReduced = useReducedMotion()

  return (
    <MotionSection id="solution" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#16A34A]/25 bg-[#16A34A]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
            The Solution
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Meet the one place for all your subscriptions.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#52525B] sm:text-base">
            Subpilot gives you a clear picture of your recurring expenses, upcoming renewals and
            subscription value — without jumping between multiple services.
          </p>
        </div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
          className="mt-12 overflow-hidden rounded-[22px] border border-black/12 bg-[#0C0D11] text-[#FAFAFA] shadow-[0_28px_80px_rgba(0,0,0,0.18)]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#111217] px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]/80" />
              <span className="ml-3 font-mono text-[11px] text-zinc-400">
                subpilot.app/overview
              </span>
            </div>
            <span className="rounded-md border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-zinc-300">
              Illustrative Workspace Preview
            </span>
          </div>

          <div className="grid lg:grid-cols-12">
            <div className="hidden border-r border-white/[0.08] bg-[#09090B] p-4 lg:col-span-3 lg:block">
              <div className="flex items-center gap-2 px-2 pb-4">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#6366F1] text-[10px] font-bold">
                  S
                </span>
                <span className="text-xs font-bold tracking-tight">Subpilot</span>
              </div>
              <div className="space-y-1 text-xs">
                {[
                  { label: 'Overview', active: true },
                  { label: 'Subscriptions', active: false },
                  { label: 'Calendar', active: false },
                  { label: 'Insights', active: false },
                  { label: 'Savings Simulator', active: false },
                  { label: 'AI Advisor', active: false },
                  { label: 'Settings', active: false },
                ].map((nav) => (
                  <div
                    key={nav.label}
                    className={
                      nav.active
                        ? 'rounded-lg border-l-2 border-[#6366F1] bg-[#6366F1]/18 px-3 py-2 font-medium text-white'
                        : 'rounded-lg px-3 py-2 text-zinc-400'
                    }
                  >
                    {nav.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-7 lg:col-span-9">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#111217] p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Monthly Spending</span>
                    <DollarSign className="h-3.5 w-3.5 text-[#6366F1]" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold">₹1,846</p>
                  <p className="mt-1 text-[11px] text-zinc-500">₹22,152 annualized</p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#111217] p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Active Subscriptions</span>
                    <CreditCard className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold">7</p>
                  <p className="mt-1 text-[11px] text-zinc-500">5 monthly · 2 annual</p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#111217] p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Upcoming Renewals</span>
                    <CalendarClock className="h-3.5 w-3.5 text-[#F59E0B]" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold">3</p>
                  <p className="mt-1 text-[11px] text-amber-400/90">Next charge in 2 days</p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#111217] p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Potential Savings</span>
                    <TrendingDown className="h-3.5 w-3.5 text-[#10B981]" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold text-[#10B981]">₹4,788/yr</p>
                  <p className="mt-1 text-[11px] text-zinc-500">2 low-use plans flagged</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-12">
                <div className="rounded-xl border border-white/[0.08] bg-[#111217] p-4 md:col-span-7">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Spending Overview</span>
                    <span className="font-mono text-[11px] text-zinc-400">6-month view</span>
                  </div>
                  <div className="mt-6 flex h-32 items-end gap-3">
                    {PREVIEW_BARS.map((height, idx) => (
                      <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-[#6366F1] to-[#8B5CF6] opacity-90"
                          style={{ height: `${height}%` }}
                        />
                        <span className="font-mono text-[10px] text-zinc-500">M{idx + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111217] p-4 md:col-span-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Subscription Health</span>
                      <HeartPulse className="h-3.5 w-3.5 text-[#10B981]" />
                    </div>
                    <div className="mt-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span>Spotify Premium</span>
                        <span className="font-mono font-semibold text-[#10B981]">85/100</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span>Figma Pro</span>
                        <span className="font-mono font-semibold text-[#6366F1]">92/100</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span>Unused Streaming</span>
                        <span className="font-mono font-semibold text-[#F59E0B]">34/100</span>
                      </div>
                    </div>
                  </div>
                  <Link
                    to={ROUTES.dashboard}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4F46E5]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Open Live Workspace</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </MotionSection>
  )
}
