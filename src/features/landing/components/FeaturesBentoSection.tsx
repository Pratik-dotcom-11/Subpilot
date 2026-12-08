import {
  Bell,
  CalendarClock,
  CreditCard,
  MessageSquare,
  Sparkles,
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
          {/* CAPABILITY 01 — Read-Only Gmail Connection & Subscription Discovery (Signature Highlight) */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-[#8B5CF6]/35 bg-gradient-to-br from-[#1B1530] via-[#14141C] to-[#121218] p-6 text-white shadow-[0_14px_40px_rgba(124,58,237,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/55 lg:col-span-6">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#4ADE80]">
                01 · GMAIL CONNECTION &amp; DISCOVERY
              </span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-white">
                Read-Only Gmail Subscription Discovery
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                Authorize <code className="text-white">gmail.readonly</code> separately from Google
                Sign-In. Subpilot parses billing receipts, confirmations, trial alerts, and failures
                into a confirmation queue — never modifying your inbox or auto-adding unreviewed items.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#1B1B24]/90 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white">Gmail Receipt Evidence</p>
                  <p className="text-[11px] text-[#4ADE80]">Scope: gmail.readonly · Revocable</p>
                </div>
                <span className="font-numeric text-xs font-semibold rounded-full bg-[#22C55E]/15 px-2.5 py-1 text-[#4ADE80]">
                  9 Email Signals
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Receipts &amp; Invoices
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Trial Ending Notices
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Billing Failures
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                  Plan Changes &amp; Cancels
                </div>
              </div>
            </div>
          </MotionStaggerItem>

          {/* CAPABILITY 02 — Application Import Directory & Status Intelligence */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-6 shadow-[0_8px_28px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-6">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                02 · DIRECTORY &amp; STATUS INTELLIGENCE
              </span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-white">
                Application Import Directory &amp; Status Engine
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9A9AA8]">
                Search curated apps like Netflix, Spotify, YouTube Premium, ChatGPT, and Notion or
                add custom services. A prioritized engine combines provider status, Gmail evidence,
                and payment records without ever faking unavailable APIs.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#17171F] p-4">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Service</span>
                  <p className="mt-0.5 font-semibold text-white">Netflix · IN</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Evidence</span>
                  <p className="mt-0.5 font-semibold text-[#4ADE80]">Gmail Verified</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-500">Checkout</span>
                  <p className="mt-0.5 font-medium text-zinc-300">External Portal</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-[#38BDF8]" /> Priority: Provider &gt; Gmail &gt; Manual
                </span>
                <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 font-semibold text-[#4ADE80]">
                  86% Confidence
                </span>
              </div>
            </div>
          </MotionStaggerItem>

          {/* CAPABILITY 03 — Regional Plan Comparison */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#38BDF8]">
                03 · PLAN COMPARISON
              </span>
              <h3 className="mt-1 text-base font-bold text-white">Regional Plan Catalogue</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Explore India/INR-first and global plans with cited official URLs, last-verified
                dates, and tier feature differences.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#17171F] px-3 py-2.5 text-xs">
              <span className="font-semibold text-white">INR Duo vs Std</span>
              <span className="font-numeric font-bold text-[#4ADE80]">Save ₹50/mo</span>
            </div>
          </MotionStaggerItem>

          {/* CAPABILITY 04 — Payment Management */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                04 · PAYMENT MANAGEMENT
              </span>
              <h3 className="mt-1 text-base font-bold text-white">
                Razorpay Sandbox &amp; External Portals
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Pay supported tiers via Razorpay Sandbox (UPI AutoPay, Cards) or manage unsupported
                apps through labeled External Checkout links.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#8B5CF6]/30 bg-[#7C3AED]/10 px-3 py-2.5 text-[11px]">
              <span className="font-semibold text-white">HMAC Verified</span>
              <span className="font-numeric font-bold text-[#C4B5FD]">Gateway vs Manual</span>
            </div>
          </MotionStaggerItem>

          {/* CAPABILITY 05 — Renewal Calendar & Trial Shield */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#22C55E]">
                05 · RENEWALS &amp; ALERTS
              </span>
              <h3 className="mt-1 text-base font-bold text-white">
                Subscription Calendar &amp; Price Tracking
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Track renewal dates, free-trial countdowns without forced conversion, and historical
                price changes in one timeline.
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

          {/* CAPABILITY 06 — Subpilot AI & Analytics */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] lg:col-span-3">
            <div>
              <span className="font-numeric text-[11px] font-semibold tracking-wider text-[#A78BFA]">
                06 · SUBPILOT AI &amp; ANALYTICS
              </span>
              <h3 className="mt-1 text-base font-bold text-white">
                Subpilot AI, Analytics &amp; Simulator
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">
                Explore monthly spend charts, score value, model cancellations, and ask Subpilot AI
                over PII-stripped metrics.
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
