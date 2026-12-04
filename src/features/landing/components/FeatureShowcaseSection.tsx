import { ArrowRight, Bell, Calendar, CreditCard, TrendingUp } from 'lucide-react'
import { MotionSection } from './MotionSection'

export function FeatureShowcaseSection() {
  return (
    <MotionSection id="features" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-[#FF6B1A]/25 bg-[#FF6B1A]/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF6B1A]">
            Core Capabilities
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            More than a subscription tracker.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-black/10 bg-[#F4F4F5] p-6 sm:p-8 lg:col-span-7">
            <div>
              <span className="font-mono text-xs font-semibold text-[#FF6B1A]">FEATURE 01</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#18191B]">
                Subscription Management
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#52525B]">
                Keep every recurring subscription organized in one place.
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-black/10 bg-white p-4 shadow-xs">
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Name</span>
                  <p className="mt-0.5 font-semibold text-[#18191B]">Figma Pro</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Amount</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#18191B]">₹1,200</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Frequency</span>
                  <p className="mt-0.5 font-medium text-[#18191B]">Monthly</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Category</span>
                  <p className="mt-0.5 font-medium text-[#18191B]">Productivity</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Payment Method</span>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#18191B]">
                    <CreditCard className="h-3 w-3 text-[#2563EB]" /> Visa •••• 4242
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Next Renewal</span>
                  <p className="mt-0.5 font-mono font-medium text-[#FF6B1A]">Dec 18, 2026</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-[#18191B] p-6 text-white sm:p-8 lg:col-span-5">
            <div>
              <span className="font-mono text-xs font-semibold text-[#22C55E]">FEATURE 02</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight">
                Subscription Value Engine
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                Understand whether your subscriptions are delivering the value you expect.
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-white/10 bg-[#22242A] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold">Spotify</p>
                  <p className="text-[11px] text-[#22C55E]">High Value</p>
                </div>
                <span className="font-mono text-2xl font-black text-[#22C55E]">85/100</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
                <div className="rounded-md bg-black/25 px-2.5 py-1.5">Usage: Daily</div>
                <div className="rounded-md bg-black/25 px-2.5 py-1.5">Importance: High</div>
                <div className="rounded-md bg-black/25 px-2.5 py-1.5">Satisfaction: 4.5/5</div>
                <div className="rounded-md bg-black/25 px-2.5 py-1.5">Affordability: Good</div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-black/10 bg-white p-6 shadow-xs sm:p-7 lg:col-span-4">
            <div>
              <span className="font-mono text-xs font-semibold text-[#7C3AED]">FEATURE 03</span>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-[#18191B]">
                Savings Simulator
              </h3>
              <p className="mt-2 text-sm text-[#52525B]">
                What if you reconsidered a few subscriptions? See how your recurring expenses could
                change.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F4F4F5] p-4">
              <div>
                <span className="text-[10px] font-semibold uppercase text-zinc-500">Before</span>
                <p className="font-mono text-lg font-bold text-zinc-500 line-through">₹1,846/mo</p>
              </div>
              <ArrowRight className="h-4 w-4 text-[#FF6B1A]" />
              <div className="text-right">
                <span className="text-[10px] font-semibold uppercase text-[#16A34A]">After</span>
                <p className="font-mono text-lg font-bold text-[#16A34A]">₹1,147/mo</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-black/10 bg-[#F4F4F5] p-6 sm:p-7 lg:col-span-4">
            <div>
              <span className="font-mono text-xs font-semibold text-[#2563EB]">FEATURE 04</span>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-[#18191B]">
                Renewal Calendar
              </h3>
              <p className="mt-2 text-sm text-[#52525B]">
                Know what&apos;s coming before your next billing date arrives.
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-black/10 bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#18191B]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#2563EB]" /> December
                </span>
                <span className="font-mono text-[10px] text-zinc-400">2 events</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px]">
                {['12', '13', '14', '15', '16', '17', '18'].map((day) => (
                  <div
                    key={day}
                    className={
                      day === '14'
                        ? 'rounded-md bg-[#FF6B1A] py-1.5 font-bold text-white'
                        : day === '18'
                          ? 'rounded-md bg-[#2563EB] py-1.5 font-bold text-white'
                          : 'rounded-md bg-zinc-100 py-1.5 text-zinc-600'
                    }
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#FF6B1A]" /> Trial ends (14th)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Renewal (18th)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-black/10 bg-white p-6 shadow-xs sm:p-7 lg:col-span-4">
            <div>
              <span className="font-mono text-xs font-semibold text-[#FF6B1A]">FEATURE 05</span>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-[#18191B]">
                Free Trial Protection
              </h3>
              <p className="mt-2 text-sm text-[#52525B]">
                Stay aware of upcoming trial expirations and potential first payments.
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-[#FF6B1A]/25 bg-[#FF6B1A]/5 p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#18191B]">
                  <Bell className="h-3.5 w-3.5 text-[#FF6B1A]" /> Cloud Workspace Trial
                </span>
                <span className="rounded-full bg-[#FF6B1A] px-2 py-0.5 font-mono text-[10px] text-white">
                  3 days left
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                <div className="h-full w-4/5 rounded-full bg-[#FF6B1A]" />
              </div>
              <p className="mt-2 text-[11px] text-zinc-600">
                First expected charge: <span className="font-mono font-semibold">₹799</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-black/10 bg-[#F4F4F5] p-6 sm:flex-row sm:items-center sm:p-8 lg:col-span-12">
            <div className="max-w-lg">
              <span className="font-mono text-xs font-semibold text-[#16A34A]">FEATURE 06</span>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-[#18191B]">
                Price Intelligence
              </h3>
              <p className="mt-1.5 text-sm text-[#52525B]">
                Keep track of recorded subscription price changes so silent increases never go
                unnoticed.
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-black/10 bg-white px-5 py-3.5 shadow-xs">
              <div>
                <span className="text-[10px] font-semibold uppercase text-zinc-400">Previous</span>
                <p className="font-mono text-base font-semibold text-zinc-500 line-through">₹499</p>
              </div>
              <ArrowRight className="h-4 w-4 text-zinc-400" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-[#EF4444]">Recorded New</span>
                <p className="font-mono text-base font-bold text-[#18191B]">₹649</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#EF4444]">
                <TrendingUp className="h-3 w-3" /> +30%
              </span>
            </div>
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
