import { BellOff, CalendarClock, CalendarX2, CreditCard, DollarSign, HeartPulse, Layers, TrendingDown, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MotionReveal } from '@/animations'
import { ROUTES } from '@/lib/constants'
import { MotionSection, MotionStaggerGroup, MotionStaggerItem } from './MotionSection'

const PROBLEMS = [
  {
    number: '01',
    title: 'Forgotten Subscriptions',
    description: 'People lose track of recurring payments.',
    icon: BellOff,
  },
  {
    number: '02',
    title: 'Unexpected Renewals',
    description: 'Free trials and upcoming payments are easily forgotten.',
    icon: CalendarX2,
  },
  {
    number: '03',
    title: 'Subscription Overload',
    description: 'Subscription information is scattered across multiple services.',
    icon: Layers,
  },
  {
    number: '04',
    title: 'Unnecessary Spending',
    description: 'People continue paying for subscriptions that no longer provide enough value.',
    icon: Wallet,
  },
] as const

export function ProblemSolutionSection() {
  return (
    <MotionSection
      id="problem-solution"
      className="border-t border-black/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto grid max-w-[1200px] items-start gap-10 lg:grid-cols-12">
        {/* LEFT: Problem Statement + Solution Transition */}
        <div className="space-y-7 lg:col-span-6">
          <div>
            <span className="font-heading inline-flex items-center rounded-full border border-[#FF6B1A]/25 bg-[#FF6B1A]/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF6B1A]">
              The Problem
            </span>
            <h2 className="type-h2 mt-3 text-[#18191B]">
              Small subscriptions.{' '}
              <span className="font-editorial font-semibold italic text-[#FF6B1A]">
                Bigger problems.
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
              People subscribe to multiple digital services, forget about recurring payments, miss
              renewal dates and continue paying for services they rarely use.
            </p>
          </div>

          <MotionStaggerGroup className="grid gap-3 sm:grid-cols-2">
            {PROBLEMS.map((item) => {
              const Icon = item.icon
              return (
                <MotionStaggerItem
                  key={item.number}
                  className="rounded-xl border border-black/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-numeric text-[11px] font-semibold text-zinc-400">
                      {item.number}
                    </span>
                    <Icon className="h-4 w-4 text-[#FF6B1A]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-[#18191B]">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#52525B]">{item.description}</p>
                </MotionStaggerItem>
              )
            })}
          </MotionStaggerGroup>

          <div className="rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#16A34A]">
              The Solution
            </span>
            <h3 className="type-h3 mt-1 text-[#18191B]">
              One place to take{' '}
              <span className="font-editorial font-semibold italic text-[#16A34A]">control.</span>
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
              Subpilot brings your subscriptions together, gives you a clear view of recurring
              expenses and helps you make smarter decisions about what you pay for.
            </p>
          </div>
        </div>

        {/* RIGHT: Clean Subpilot Dashboard Preview */}
        <MotionReveal
          variant="fadeRight"
          className="rounded-2xl border border-black/10 bg-white p-5 shadow-[0_12px_36px_rgba(0,0,0,0.06)] transition-shadow duration-200 hover:shadow-[0_16px_44px_rgba(0,0,0,0.08)] sm:p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5">
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M2 3.5H16.5L9.5 17.5L2 3.5Z" fill="#FF6B1A" />
              </svg>
              <span className="text-xs font-bold text-[#18191B]">Subpilot Workspace</span>
            </div>
            <span className="rounded-md bg-[#F4F4F5] px-2.5 py-0.5 text-[10px] font-semibold text-zinc-500">
              Illustrative Preview
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Monthly Spending</span>
                <DollarSign className="h-3.5 w-3.5 text-[#FF6B1A]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-[#18191B]">₹1,846</p>
              <p className="text-[10px] text-zinc-500">₹22,152 annualized</p>
            </div>

            <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Active Subscriptions</span>
                <CreditCard className="h-3.5 w-3.5 text-[#2563EB]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-[#18191B]">5</p>
              <p className="text-[10px] text-zinc-500">4 active · 1 trial</p>
            </div>

            <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Upcoming Renewals</span>
                <CalendarClock className="h-3.5 w-3.5 text-[#FF6B1A]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-[#18191B]">2</p>
              <p className="text-[10px] text-[#FF6B1A]">Trial expires in 2d</p>
            </div>

            <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Potential Savings</span>
                <TrendingDown className="h-3.5 w-3.5 text-[#16A34A]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-[#16A34A]">₹9,576/yr</p>
              <p className="text-[10px] text-zinc-500">2 low-value candidates</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#18191B]">
              <span className="inline-flex items-center gap-1.5">
                <HeartPulse className="h-3.5 w-3.5 text-[#16A34A]" />
                Tracked Ledger Snapshot
              </span>
              <Link to={ROUTES.dashboard} className="text-[11px] font-semibold text-[#FF6B1A] hover:underline">
                Open App →
              </Link>
            </div>
            <div className="mt-3 divide-y divide-zinc-200 text-xs">
              {[
                { name: 'Spotify Premium', meta: 'Monthly · Dec 15', price: '₹119', score: '85/100', tone: 'text-[#16A34A]' },
                { name: 'Productivity Suite', meta: 'Monthly · Dec 18', price: '₹799', score: '78/100', tone: 'text-[#18191B]' },
                { name: 'Secondary Streaming', meta: 'Monthly · Dec 21', price: '₹499', score: '32/100', tone: 'text-[#EF4444]' },
              ].map((row) => (
                <div key={row.name} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#18191B]">{row.name}</p>
                    <p className="text-[10px] text-zinc-500">{row.meta}</p>
                  </div>
                  <div className="font-numeric flex items-center gap-3">
                    <span className={`text-[11px] font-semibold ${row.tone}`}>{row.score}</span>
                    <span className="font-semibold text-[#18191B]">{row.price}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </MotionReveal>
      </div>
    </MotionSection>
  )
}
