import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CreditCard,
  Globe2,
  MailCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { MarqueeTrack } from '@/animations'

const SPEND_BARS = [42, 60, 52, 78, 70, 86] as const

export function AppShowcaseMarquee() {
  return (
    <div className="mt-12 w-full space-y-3">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <p className="font-heading text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Inside the Subpilot workspace · Illustrative application views
        </p>
        <span className="hidden text-[11px] text-zinc-500 sm:inline">Hover to pause</span>
      </div>

      <MarqueeTrack speedSeconds={68} pauseOnHover>
        {/* 1. Monthly Spend Trajectory Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Spending Overview
              </span>
              <p className="font-numeric text-xl font-bold text-white">
                ₹1,846<span className="text-xs font-normal text-zinc-400">/mo</span>
              </p>
            </div>
            <span className="rounded-full bg-[#7C3AED]/15 px-2.5 py-1 font-numeric text-[11px] font-semibold text-[#C4B5FD]">
              ₹22,152/yr
            </span>
          </div>
          <div className="mt-4 flex h-14 items-end gap-2">
            {SPEND_BARS.map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-[#7C3AED] to-[#A78BFA] opacity-90"
                  style={{ height: `${h}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-numeric text-[10px] text-zinc-500">
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
            <span>Dec</span>
          </div>
        </div>

        {/* 2. Gmail Discovery & Verification Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-[#8B5CF6]/30 bg-gradient-to-br from-[#1C1631] to-[#121218] p-4 text-white shadow-[0_12px_30px_rgba(124,58,237,0.18)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
              <MailCheck className="h-3.5 w-3.5 text-[#4ADE80]" />
              Gmail Discovery
            </span>
            <span className="rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              gmail.readonly
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <p className="font-heading text-sm font-bold text-white">Spotify Premium Duo</p>
              <p className="text-[11px] text-zinc-400">Receipt matched · Pending review</p>
            </div>
            <span className="font-numeric text-base font-bold text-[#4ADE80]">88% match</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[88%] rounded-full bg-[#22C55E]" />
          </div>
        </div>

        {/* 3. Renewal & Free Trial Countdown Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <BellRing className="h-3.5 w-3.5 text-[#F97316]" />
              Trial Protection
            </span>
            <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 font-numeric text-[10px] font-bold text-white">
              2 days left
            </span>
          </div>
          <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#17171F] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Cloud Workspace Trial</span>
              <span className="font-numeric font-bold text-white">₹799</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[82%] rounded-full bg-[#F97316]" />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">Reminder armed 2 days prior to first charge</p>
        </div>

        {/* 4. Regional Plan Comparison Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <Globe2 className="h-3.5 w-3.5 text-[#22C55E]" />
              Regional Plan Comparison
            </span>
            <span className="rounded-md bg-[#22C55E]/15 px-2 py-0.5 font-numeric text-[10px] font-bold text-[#4ADE80]">
              India · INR
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#17171F] px-3.5 py-3">
            <div>
              <span className="block text-[9px] uppercase text-zinc-500">Current</span>
              <span className="font-numeric text-sm font-semibold text-zinc-400">
                ₹649/mo
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-[#A78BFA]" />
            <div className="text-right">
              <span className="block text-[9px] uppercase text-[#4ADE80]">Downgrade Tier</span>
              <span className="font-numeric text-sm font-bold text-[#4ADE80]">₹199/mo</span>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">Official regional source &amp; date cited</p>
        </div>

        {/* 5. Payment Center Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <Wallet className="h-3.5 w-3.5 text-[#A78BFA]" />
              Payment Center
            </span>
            <span className="rounded-full bg-[#22C55E]/15 px-2 py-0.5 font-numeric text-[10px] font-bold text-[#4ADE80]">
              HMAC Verified
            </span>
          </div>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#17171F] px-3 py-2">
              <span className="font-semibold text-white">Razorpay Sandbox</span>
              <span className="text-[10px] text-[#4ADE80]">Successful</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#17171F] px-3 py-2">
              <span className="font-semibold text-white">Merchant Portal</span>
              <span className="text-[10px] text-zinc-400">External Checkout</span>
            </div>
          </div>
        </div>

        {/* 6. Renewal Calendar Graphical Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[#38BDF8]" />
              Renewal Calendar
            </span>
            <span className="font-numeric text-[11px] font-medium text-zinc-400">December</span>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center font-numeric text-[10px]">
            {['12', '13', '14', '15', '16', '17', '18'].map((day) => (
              <div
                key={day}
                className={
                  day === '14'
                    ? 'rounded-md bg-[#F97316] py-2 font-bold text-white'
                    : day === '18'
                      ? 'rounded-md bg-[#7C3AED] py-2 font-bold text-white'
                      : 'rounded-md bg-[#1B1B24] py-2 text-zinc-400'
                }
              >
                {day}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#F97316]" /> Trial (14th)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#7C3AED]" /> Figma (18th)
            </span>
          </div>
        </div>

        {/* 7. AI Advisor & Multi-Service Ledger Card */}
        <div className="flex w-[310px] shrink-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:w-[340px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
              Subpilot AI Advisor
            </span>
            <CreditCard className="h-3.5 w-3.5 text-zinc-500" />
          </div>
          <div className="mt-3 space-y-2 text-[11px]">
            <div className="rounded-lg bg-[#7C3AED] px-3 py-1.5 font-medium text-white">
              &ldquo;Which subscriptions cost me the most?&rdquo;
            </div>
            <div className="rounded-lg border border-white/[0.07] bg-[#17171F] px-3 py-1.5 text-zinc-300">
              Top 2 plans account for <strong className="text-white">70.3%</strong> of monthly spend.
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-zinc-500">
            <span>Spotify</span>·<span>Netflix</span>·<span>Figma</span>·<span>ChatGPT</span>·<span>Notion</span>
          </div>
        </div>
      </MarqueeTrack>
    </div>
  )
}
