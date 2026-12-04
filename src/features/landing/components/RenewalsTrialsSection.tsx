import { BellRing, CalendarClock, Sliders } from 'lucide-react'
import { MotionSection } from './MotionSection'

const UPCOMING_ITEMS = [
  {
    name: 'Cloud Workspace Trial',
    type: 'Trial Expiration',
    countdown: 'Expires in 2 days',
    date: 'Dec 06',
    amount: '₹799',
    tone: 'bg-[#FF6B1A]/12 text-[#FF6B1A]',
  },
  {
    name: 'Figma Professional',
    type: 'Monthly Renewal',
    countdown: 'Due in 5 days',
    date: 'Dec 09',
    amount: '₹1,200',
    tone: 'bg-[#2563EB]/12 text-[#2563EB]',
  },
  {
    name: 'Music Family Plan',
    type: 'Monthly Renewal',
    countdown: 'Due in 11 days',
    date: 'Dec 15',
    amount: '₹179',
    tone: 'bg-[#16A34A]/12 text-[#15803D]',
  },
] as const

export function RenewalsTrialsSection() {
  return (
    <MotionSection id="renewals" className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1160px] items-center gap-12 lg:grid-cols-12">
        <div className="order-2 rounded-[22px] border border-black/10 bg-white p-6 shadow-xs sm:p-7 lg:order-1 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#FF6B1A]" />
              <span className="text-sm font-bold text-[#18191B]">
                Upcoming Renewals & Trials (Illustrative)
              </span>
            </div>
            <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-600">
              3-day lead active
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {UPCOMING_ITEMS.map((item) => (
              <div
                key={item.name}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-[#FAFAFB] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-black/10 bg-white font-mono">
                    <span className="text-[9px] uppercase text-zinc-400">
                      {item.date.split(' ')[0]}
                    </span>
                    <span className="text-xs font-bold text-[#18191B]">
                      {item.date.split(' ')[1]}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#18191B]">{item.name}</p>
                    <p className="text-xs text-zinc-500">{item.type}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.tone}`}>
                    {item.countdown}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#18191B]">{item.amount}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600">
            <span className="inline-flex items-center gap-2 font-medium text-[#18191B]">
              <Sliders className="h-3.5 w-3.5 text-[#2563EB]" />
              Reminder preference: 3 days before renewal · 2 days before trial end
            </span>
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/25 bg-[#2563EB]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
            <BellRing className="h-3 w-3" />
            Renewals & Trials
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            No more renewal surprises.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#52525B] sm:text-base">
            Track upcoming billing dates, free-trial countdowns, and expected charge amounts using
            customizable reminder windows before payments come due.
          </p>
          <p className="mt-4 rounded-xl border border-black/8 bg-white p-3.5 text-xs leading-relaxed text-zinc-600">
            Reminders and renewal schedules are built from the subscriptions and dates you track in
            Subpilot — giving you full visibility without requiring bank credentials.
          </p>
        </div>
      </div>
    </MotionSection>
  )
}
