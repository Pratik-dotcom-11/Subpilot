import { ArrowRight, Bell, CalendarClock, CreditCard, MessageSquare, Sparkles, TrendingUp } from 'lucide-react'
import { BrandMarquee, type MarqueeItem } from '@/animations'
import { MotionSection, MotionStaggerGroup, MotionStaggerItem } from './MotionSection'

const SUPPORTED_SERVICES_MARQUEE: readonly MarqueeItem[] = [
  { label: 'Spotify', badge: 'Music', dotColor: '#16A34A' },
  { label: 'Netflix', badge: 'Streaming', dotColor: '#EF4444' },
  { label: 'YouTube Premium', badge: 'Video', dotColor: '#DC2626' },
  { label: 'Apple One', badge: 'Bundle', dotColor: '#18191B' },
  { label: 'Amazon Prime', badge: 'Membership', dotColor: '#2563EB' },
  { label: 'Google One', badge: 'Cloud', dotColor: '#3B82F6' },
  { label: 'Figma', badge: 'Design', dotColor: '#7C3AED' },
  { label: 'Adobe Creative Cloud', badge: 'Creative', dotColor: '#FF6B1A' },
  { label: 'ChatGPT Plus', badge: 'AI', dotColor: '#10B981' },
  { label: 'GitHub Pro', badge: 'Developer', dotColor: '#18191B' },
  { label: 'Notion', badge: 'Workspace', dotColor: '#52525B' },
  { label: 'iCloud+', badge: 'Storage', dotColor: '#2563EB' },
] as const

export function FeaturesBentoSection() {
  return (
    <MotionSection
      id="features"
      className="border-t border-black/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="font-heading inline-flex items-center rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
              Everything You Need, In One Place
            </span>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[#18191B] sm:text-4xl">
              More than just tracking subscriptions.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#52525B]">
            Everything you need to manage, understand and optimize your recurring expenses.
          </p>
        </div>

        {/* Clean 6-item bento grid */}
        <MotionStaggerGroup className="mt-8 grid gap-4 lg:grid-cols-12">
          {/* FEATURE 03 — Subscription Value Engine (Highlighted differentiator) */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl bg-[#18191B] p-6 text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md lg:col-span-6">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#4ADE80]">
                FEATURE 03 · SIGNATURE ENGINE
              </span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight">
                Subscription Value Engine
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                Evaluate subscriptions using usage frequency, importance, satisfaction and
                affordability to generate a transparent Health Score.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#22242A] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold">Spotify</p>
                  <p className="text-[11px] text-[#4ADE80]">High Value</p>
                </div>
                <span className="font-mono text-2xl font-black text-[#4ADE80]">85/100</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
                <div className="rounded bg-black/25 px-2.5 py-1.5">Usage: Daily</div>
                <div className="rounded bg-black/25 px-2.5 py-1.5">Importance: High</div>
                <div className="rounded bg-black/25 px-2.5 py-1.5">Satisfaction: 4.5/5</div>
                <div className="rounded bg-black/25 px-2.5 py-1.5">Affordability: Good</div>
              </div>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 01 — Subscription Management */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm lg:col-span-6">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#FF6B1A]">FEATURE 01</span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-[#18191B]">
                Subscription Management
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                Add, organize, edit and monitor all recurring subscriptions from one dashboard.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-4">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase text-zinc-400">Service</span>
                  <p className="mt-0.5 font-semibold text-[#18191B]">Figma Pro</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-400">Amount</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#18191B]">₹1,200/mo</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-zinc-400">Next Renewal</span>
                  <p className="mt-0.5 font-mono font-medium text-[#FF6B1A]">Dec 18</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-2.5 text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-[#2563EB]" /> Productivity
                </span>
                <span className="rounded bg-[#16A34A]/12 px-2 py-0.5 font-semibold text-[#15803D]">
                  Active
                </span>
              </div>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 02 — Renewal & Trial Protection */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm lg:col-span-3">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#2563EB]">FEATURE 02</span>
              <h3 className="mt-1 text-base font-bold text-[#18191B]">
                Renewal &amp; Trial Protection
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                Track upcoming renewal dates, free-trial expirations and expected payments.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#FF6B1A]/20 bg-[#FF6B1A]/5 px-3 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#18191B]">
                <Bell className="h-3.5 w-3.5 text-[#FF6B1A]" /> Cloud Trial
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#FF6B1A]">
                <CalendarClock className="h-3 w-3" /> 2d left
              </span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 04 — Savings Simulator */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm lg:col-span-3">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#7C3AED]">FEATURE 04</span>
              <h3 className="mt-1 text-base font-bold text-[#18191B]">Savings Simulator</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                Simulate cancelling selected subscriptions and understand potential monthly and
                annualized savings.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#FAFAFB] px-3 py-2.5">
              <span className="font-mono text-xs text-zinc-400 line-through">₹1,846</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#FF6B1A]" />
              <span className="font-mono text-xs font-bold text-[#16A34A]">₹1,048/mo</span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 05 — Price Intelligence */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm lg:col-span-3">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#16A34A]">FEATURE 05</span>
              <h3 className="mt-1 text-base font-bold text-[#18191B]">Price Intelligence</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                Maintain historical subscription prices and understand recorded price increases.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#FAFAFB] px-3 py-2.5">
              <span className="font-mono text-xs text-zinc-400 line-through">₹499</span>
              <span className="font-mono text-xs font-bold text-[#18191B]">₹649</span>
              <span className="inline-flex items-center gap-0.5 rounded bg-[#EF4444]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#EF4444]">
                <TrendingUp className="h-2.5 w-2.5" /> +30%
              </span>
            </div>
          </MotionStaggerItem>

          {/* FEATURE 06 — AI Subscription Advisor */}
          <MotionStaggerItem className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm lg:col-span-3">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#7C3AED]">FEATURE 06</span>
              <h3 className="mt-1 text-base font-bold text-[#18191B]">
                AI Subscription Advisor
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                Ask questions about spending, expensive plans, savings and upcoming payments using
                your stored subscription data.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-200 bg-[#FAFAFB] px-3 py-2.5 text-[11px] font-medium text-[#18191B]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#7C3AED]" />
              <span className="truncate">&ldquo;What could I save annually?&rdquo;</span>
              <MessageSquare className="ml-auto h-3 w-3 shrink-0 text-zinc-400" />
            </div>
          </MotionStaggerItem>
        </MotionStaggerGroup>

        {/* Seamless Subscription Brand Marquee */}
        <div className="mt-8 space-y-2.5">
          <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Organize every recurring service in one place
          </p>
          <BrandMarquee items={SUPPORTED_SERVICES_MARQUEE} speedSeconds={32} />
        </div>
      </div>
    </MotionSection>
  )
}
