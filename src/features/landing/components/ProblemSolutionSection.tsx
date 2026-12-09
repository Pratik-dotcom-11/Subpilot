import {
  BellOff,
  CalendarClock,
  CalendarX2,
  CreditCard,
  DollarSign,
  HeartPulse,
  Layers,
  TrendingDown,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { MotionReveal } from '@/animations'
import logoUrl from '@/assets/subpilot-logo.svg'
import { useAuth } from '@/hooks/useAuth'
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
  const { user } = useAuth()
  return (
    <MotionSection
      id="problem-solution"
      className="border-t border-white/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto grid max-w-[1200px] items-start gap-10 lg:grid-cols-12">
        {/* LEFT: Problem Statement + Solution Transition */}
        <div className="space-y-7 lg:col-span-6">
          <div>
            <span className="font-heading inline-flex items-center rounded-full border border-[#F97316]/30 bg-[#F97316]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FB923C]">
              The Problem
            </span>
            <h2 className="type-h2 mt-3 text-white">
              Small subscriptions.{' '}
              <span className="font-editorial font-semibold italic text-[#FB923C]">
                Bigger problems.
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9A9AA8]">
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
                  className="rounded-xl border border-white/[0.08] bg-[#121218] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[#16161E]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-numeric text-[11px] font-semibold text-zinc-500">
                      {item.number}
                    </span>
                    <Icon className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">{item.description}</p>
                </MotionStaggerItem>
              )
            })}
          </MotionStaggerGroup>

          <div className="rounded-2xl border border-[#22C55E]/25 bg-[#121218] p-5 shadow-[0_8px_28px_rgba(0,0,0,0.32)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#22C55E]">
              The Solution
            </span>
            <h3 className="type-h3 mt-1 text-white">
              One place to take{' '}
              <span className="font-editorial font-semibold italic text-[#4ADE80]">control.</span>
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9A9AA8]">
              Subpilot brings a searchable application directory, custom service imports, regional
              plan comparison, status intelligence, and verified payment tracking together in one
              platform.
            </p>
          </div>
        </div>

        {/* RIGHT: Accurate Subpilot Dashboard Preview */}
        <MotionReveal
          variant="fadeRight"
          className="rounded-2xl border border-white/[0.1] bg-[#121218] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-shadow duration-200 hover:border-white/[0.16] sm:p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <img src={logoUrl} alt="" className="h-5 w-5 rounded-md" aria-hidden="true" />
              <span className="text-xs font-bold text-white">Overview · Subpilot Workspace</span>
            </div>
            <span className="rounded-md border border-white/[0.08] bg-[#1B1B24] px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
              Live Product View
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[0.07] bg-[#17171F] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Monthly Spending</span>
                <DollarSign className="h-3.5 w-3.5 text-[#A78BFA]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-white">₹2,647</p>
              <p className="text-[10px] text-zinc-500">₹31,764 annualized</p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#17171F] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Imported Applications</span>
                <CreditCard className="h-3.5 w-3.5 text-[#38BDF8]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-white">5</p>
              <p className="text-[10px] text-zinc-500">4 active · 1 trial</p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#17171F] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Requires Attention</span>
                <CalendarClock className="h-3.5 w-3.5 text-[#F97316]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-white">2</p>
              <p className="text-[10px] text-[#FB923C]">1 trial due · 1 conflict</p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#17171F] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Savings Potential</span>
                <TrendingDown className="h-3.5 w-3.5 text-[#22C55E]" />
              </div>
              <p className="font-numeric mt-1.5 text-xl font-bold text-[#4ADE80]">₹16,176/yr</p>
              <p className="text-[10px] text-zinc-500">Plan switch &amp; review signals</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#17171F] p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5">
                <HeartPulse className="h-3.5 w-3.5 text-[#22C55E]" />
                My Applications · Verification Source
              </span>
              <Link
                to={user ? ROUTES.dashboard : ROUTES.auth}
                className="text-[11px] font-semibold text-[#A78BFA] hover:text-[#C4B5FD] hover:underline"
              >
                {user ? 'Open Dashboard →' : 'Sign In →'}
              </Link>
            </div>
            <div className="mt-3 divide-y divide-white/[0.06] text-xs">
              {[
                {
                  name: 'Figma Pro',
                  meta: 'Professional · Next renewal Dec 18 · User confirmed',
                  price: '₹1,200',
                  badge: 'Active',
                  tone: 'text-[#4ADE80]',
                },
                {
                  name: 'Spotify Premium',
                  meta: 'Duo INR · Razorpay Sandbox · Provider verified',
                  price: '₹149',
                  badge: 'Verified',
                  tone: 'text-[#4ADE80]',
                },
                {
                  name: 'Cloud Workspace',
                  meta: 'Trial · External Checkout · Ends in 2d',
                  price: '₹799',
                  badge: 'Trial 2d',
                  tone: 'text-[#FB923C]',
                },
              ].map((row) => (
                <div key={row.name} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{row.name}</p>
                    <p className="truncate text-[10px] text-zinc-500">{row.meta}</p>
                  </div>
                  <div className="font-numeric flex shrink-0 items-center gap-2.5">
                    <span className={`text-[11px] font-semibold ${row.tone}`}>{row.badge}</span>
                    <span className="font-semibold text-zinc-200">{row.price}</span>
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
