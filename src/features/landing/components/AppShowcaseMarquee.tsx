import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CreditCard,
  HeartPulse,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { MarqueeTrack } from '@/animations'

const SPEND_BARS = [42, 60, 52, 78, 70, 86] as const

export function AppShowcaseMarquee() {
  return (
    <div className="mt-10 w-full space-y-3">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <p className="font-heading text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Inside the Subpilot workspace · Illustrative application views
        </p>
        <span className="hidden text-[11px] text-zinc-400 sm:inline">
          Hover to pause
        </span>
      </div>

      <MarqueeTrack speedSeconds={68} pauseOnHover>
        {/* 1. Monthly Spend Trajectory Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Spending Overview
              </span>
              <p className="font-numeric text-xl font-bold text-[#18191B]">
                ₹1,846<span className="text-xs font-normal text-zinc-500">/mo</span>
              </p>
            </div>
            <span className="rounded-full bg-[#FF6B1A]/10 px-2.5 py-1 font-numeric text-[11px] font-semibold text-[#FF6B1A]">
              ₹22,152/yr
            </span>
          </div>
          <div className="mt-4 flex h-14 items-end gap-2">
            {SPEND_BARS.map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-[#18191B] opacity-85"
                  style={{ height: `${h}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-numeric text-[10px] text-zinc-400">
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
            <span>Dec</span>
          </div>
        </div>

        {/* 2. Subscription Health Score Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl bg-[#18191B] p-4 text-white shadow-[0_10px_28px_rgba(0,0,0,0.14)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <HeartPulse className="h-3.5 w-3.5 text-[#4ADE80]" />
              Subscription Value Engine
            </span>
            <span className="rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              High Value
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <p className="font-heading text-sm font-bold">Spotify Premium</p>
              <p className="text-[11px] text-zinc-400">Daily usage · High importance</p>
            </div>
            <span className="font-numeric text-2xl font-bold text-[#4ADE80]">85/100</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[85%] rounded-full bg-[#22C55E]" />
          </div>
        </div>

        {/* 3. Renewal & Free Trial Countdown Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18191B]">
              <BellRing className="h-3.5 w-3.5 text-[#FF6B1A]" />
              Trial Protection
            </span>
            <span className="rounded-full bg-[#FF6B1A] px-2.5 py-0.5 font-numeric text-[10px] font-bold text-white">
              2 days left
            </span>
          </div>
          <div className="mt-3 rounded-xl border border-black/[0.06] bg-[#FAFAFB] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#18191B]">Cloud Workspace Trial</span>
              <span className="font-numeric font-bold text-[#18191B]">₹799</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
              <div className="h-full w-[82%] rounded-full bg-[#FF6B1A]" />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">Reminder armed 2 days prior to first charge</p>
        </div>

        {/* 4. Savings Simulator Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18191B]">
              <TrendingDown className="h-3.5 w-3.5 text-[#16A34A]" />
              Savings Simulator
            </span>
            <span className="rounded-md bg-[#16A34A]/10 px-2 py-0.5 font-numeric text-[10px] font-bold text-[#15803D]">
              +₹9,576/yr saved
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#FAFAFB] px-3.5 py-3">
            <div>
              <span className="block text-[9px] uppercase text-zinc-400">Before</span>
              <span className="font-numeric text-sm font-semibold text-zinc-400 line-through">
                ₹1,846/mo
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-[#FF6B1A]" />
            <div className="text-right">
              <span className="block text-[9px] uppercase text-[#16A34A]">Simulated</span>
              <span className="font-numeric text-sm font-bold text-[#16A34A]">₹1,048/mo</span>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">2 low-value plans toggled off in scenario</p>
        </div>

        {/* 5. Price Intelligence Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#18191B]">Price Intelligence</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/10 px-2 py-0.5 font-numeric text-[10px] font-bold text-[#EF4444]">
              <TrendingUp className="h-3 w-3" /> +30%
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between rounded-xl border border-zinc-200 bg-[#FAFAFB] p-3">
            <div>
              <p className="text-xs font-semibold text-[#18191B]">Streaming Plus</p>
              <p className="mt-0.5 font-numeric text-xs text-zinc-500">
                <span className="line-through">₹499</span> →{' '}
                <strong className="text-[#18191B]">₹649/mo</strong>
              </p>
            </div>
            <svg width="72" height="28" viewBox="0 0 72 28" fill="none" aria-hidden="true">
              <path
                d="M2 22H26L34 10H70"
                stroke="#EF4444"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">Historical price increase recorded</p>
        </div>

        {/* 6. Renewal Calendar Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between text-xs font-bold text-[#18191B]">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[#2563EB]" />
              Renewal Calendar
            </span>
            <span className="font-numeric text-[11px] font-medium text-zinc-500">December</span>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center font-numeric text-[10px]">
            {['12', '13', '14', '15', '16', '17', '18'].map((day) => (
              <div
                key={day}
                className={
                  day === '14'
                    ? 'rounded-md bg-[#FF6B1A] py-2 font-bold text-white'
                    : day === '18'
                      ? 'rounded-md bg-[#2563EB] py-2 font-bold text-white'
                      : 'rounded-md bg-[#F4F4F5] py-2 text-zinc-600'
                }
              >
                {day}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#FF6B1A]" /> Trial (14th)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Figma (18th)
            </span>
          </div>
        </div>

        {/* 7. AI Advisor & Multi-Service Ledger Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18191B]">
              <Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />
              AI Subscription Advisor
            </span>
            <CreditCard className="h-3.5 w-3.5 text-zinc-400" />
          </div>
          <div className="mt-3 space-y-2 text-[11px]">
            <div className="rounded-lg bg-[#18191B] px-3 py-1.5 font-medium text-white">
              &ldquo;Which subscriptions cost me the most?&rdquo;
            </div>
            <div className="rounded-lg border border-zinc-200 bg-[#FAFAFB] px-3 py-1.5 text-zinc-600">
              Top 2 plans account for <strong className="text-[#18191B]">70.3%</strong> of monthly
              spend.
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-zinc-500">
            <span>Spotify</span>·<span>Netflix</span>·<span>Figma</span>·<span>ChatGPT</span>·<span>AWS</span>
          </div>
        </div>
      </MarqueeTrack>
    </div>
  )
}
