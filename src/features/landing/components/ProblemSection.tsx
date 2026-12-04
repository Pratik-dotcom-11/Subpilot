import { BellOff, CalendarX2, Layers, Wallet } from 'lucide-react'
import { MotionSection } from './MotionSection'

const PROBLEMS = [
  {
    code: '01',
    title: 'Forgotten Subscriptions',
    description:
      'People subscribe to services for temporary needs and forget to review them later.',
    cue: 'Signed up 4 months ago · Still active',
    icon: BellOff,
    accent: 'text-[#FF6B1A] bg-[#FF6B1A]/10 border-[#FF6B1A]/20',
  },
  {
    code: '02',
    title: 'Unexpected Renewals',
    description:
      'Users forget upcoming renewal dates and free-trial expiration dates, leading to unexpected charges.',
    cue: 'Trial ended yesterday · Annual charge posted',
    icon: CalendarX2,
    accent: 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/20',
  },
  {
    code: '03',
    title: 'Subscription Overload',
    description:
      'Subscriptions are spread across different services, payment methods and billing cycles.',
    cue: 'Monthly · Quarterly · Annual across 4 cards',
    icon: Layers,
    accent: 'text-[#2563EB] bg-[#2563EB]/10 border-[#2563EB]/20',
  },
  {
    code: '04',
    title: 'Paying Without Realizing the Value',
    description:
      'People continue paying for subscriptions they rarely use or no longer consider important.',
    cue: 'Low usage · High recurring cost',
    icon: Wallet,
    accent: 'text-[#7C3AED] bg-[#7C3AED]/10 border-[#7C3AED]/20',
  },
] as const

export function ProblemSection() {
  return (
    <MotionSection id="problem" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1160px] gap-12 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
          <span className="inline-flex items-center rounded-full border border-[#FF6B1A]/25 bg-[#FF6B1A]/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF6B1A]">
            The Problem
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.02] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Your subscriptions are small.{' '}
            <span className="text-[#FF6B1A]">Until they aren&apos;t.</span>
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-[#52525B] sm:text-base">
            One streaming service. One music platform. A productivity tool. A cloud storage plan.
            Individually, they seem affordable. Together, they quietly become a recurring expense
            that&apos;s easy to lose track of.
          </p>
        </div>

        <div className="divide-y divide-black/[0.08] border-y border-black/[0.08] lg:col-span-7">
          {PROBLEMS.map((problem) => {
            const Icon = problem.icon
            return (
              <div
                key={problem.code}
                className="group flex flex-col gap-4 py-7 transition-colors hover:bg-[#FAFAFB] sm:flex-row sm:items-start sm:justify-between sm:px-4"
              >
                <div className="flex items-start gap-4 sm:gap-5">
                  <span className="pt-0.5 font-mono text-xs font-semibold text-zinc-400">
                    {problem.code}
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold tracking-tight text-[#18191B]">
                      {problem.title}
                    </h3>
                    <p className="max-w-md text-sm leading-relaxed text-[#52525B]">
                      {problem.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5 pl-8 sm:flex-col sm:items-end sm:pl-0">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${problem.accent}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">{problem.cue}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </MotionSection>
  )
}
