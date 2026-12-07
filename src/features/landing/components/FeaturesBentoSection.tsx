import {
  ArrowRight,
  Bell,
  CalendarClock,
  CreditCard,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { AppShowcaseMarquee } from './AppShowcaseMarquee'
import { MotionSection, MotionStaggerGroup, MotionStaggerItem } from './MotionSection'

export function FeaturesBentoSection() {
  return (
    <MotionSection id="features" className="border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="font-heading inline-flex items-center rounded-full border border-white/[0.1] bg-[#14141A] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              Everything You Need, In One Place
            </span>
            <h2 className="type-h2 mt-3 text-white">
              More than just{' '}
              <span className="font-editorial font-semibold italic text-[#A78BFA]">tracking</span>{' '}
              subscriptions.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#9A9AA8]">
            Everything you need to manage, understand and optimize your recurring expenses.
          </p>
        </div>

        {/* Clean 6-item bento grid */}
        <MotionStaggerGroup className="mt-8 grid gap-4 lg:grid-cols-12">
          {/* FEATURE 03 — Subscription Value Engine (Highlighted differentiator) */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-[#8B5CF6]/35 bg-gradient-to-br from-[#1B1530] via-[#14141C] to-[#121218] p-6 text-white shadow-[0_14px_40px_rgba(124,58,237,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/55 lg:col-span-6">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#4ADE80]">
                FEATURE 03 · SIGNATURE ENGINE
              </span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-white">
                Subscription Value Engine
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                Evaluate subscriptions using usage frequency, importance, satisfaction and
                affordability to generate a transparent Health Score.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#1B1B24]/90 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white">Spotify</p>
                  <p className="text-[11px] text-[#4ADE80]">High Value</p>
                </div>
                <span className="font-numeric text-2xl font-extrabold text-[#4ADE80]">85/100</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Usage: Daily
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Importance: High
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Satisfaction: 4.5/5
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Affordability: Good
                </div>
              </div>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 01 — Subscription Management */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-6 shadow-[0_8px_28px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-6">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                FEATURE 01
              </span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-white">
                Service Explorer, Evidence &amp; Regional Plans
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9A9AA8]">
                Search Spotify, Netflix, YouTube Premium &amp; more, check Gmail status evidence,
                and explore reliable regional pricing before importing.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#17171F] p-4">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Service</span>
                  <p className="mt-0.5 font-semibold text-white">Figma Pro</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Amount</span>
                  <p className="font-numeric mt-0.5 font-semibold text-white">₹1,200/mo</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Next Renewal</span>
                  <p className="font-numeric mt-0.5 font-medium text-[#FB923C]">Dec 18</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-[#38BDF8]" /> Productivity
                </span>
                <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 font-semibold text-[#4ADE80]">
                  Active
                </span>
              </div>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 02 — Renewal & Trial Protection */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#38BDF8]">
                FEATURE 02
              </span>
              <h3 className="mt-1 text-base font-bold text-white">
                Authorized Checkout &amp; Payment Center
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Purchase supported tiers via Razorpay Sandbox, launch official merchant portals, and
                prevent surprise renewals.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Bell className="h-3.5 w-3.5 text-[#F97316]" /> Cloud Trial
              </span>
              <span className="font-numeric inline-flex items-center gap-1 text-[11px] font-bold text-[#FB923C]">
                <CalendarClock className="h-3 w-3" /> 2d left
              </span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 04 — Savings Simulator */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                FEATURE 04
              </span>
              <h3 className="mt-1 text-base font-bold text-white">Savings Simulator</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Simulate cancelling selected subscriptions and understand potential monthly and
                annualized savings.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#17171F] px-3 py-2.5">
              <span className="font-numeric text-xs text-zinc-500 line-through">₹1,846</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#A78BFA]" />
              <span className="font-numeric text-xs font-bold text-[#4ADE80]">₹1,048/mo</span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 05 — Price Intelligence */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#22C55E]">
                FEATURE 05
              </span>
              <h3 className="mt-1 text-base font-bold text-white">Price Intelligence</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Maintain historical subscription prices and understand recorded price increases.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#17171F] px-3 py-2.5">
              <span className="font-numeric text-xs text-zinc-500 line-through">₹499</span>
              <span className="font-numeric text-xs font-bold text-white">₹649</span>
              <span className="font-numeric inline-flex items-center gap-0.5 rounded bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F87171]">
                <TrendingUp className="h-2.5 w-2.5" /> +30%
              </span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 06 — AI Subscription Advisor */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                FEATURE 06
              </span>
              <h3 className="mt-1 text-base font-bold text-white">AI Subscription Advisor</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Ask questions about spending, expensive plans, savings and upcoming payments using
                your stored subscription data.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#17171F] px-3 py-2.5 text-[11px] font-medium text-zinc-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
              <span className="truncate">&ldquo;What could I save annually?&rdquo;</span>
              <MessageSquare className="ml-auto h-3 w-3 shrink-0 text-zinc-500" />
            </div>
          </MotionStaggerItem>
        </MotionStaggerGroup>
      </div>

      {/* Full-Viewport-Width Graphical Application Presentation Marquee */}
      <AppShowcaseMarquee />
    </MotionSection>
  )
}
