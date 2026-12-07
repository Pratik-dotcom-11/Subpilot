import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { MotionSection, MotionStaggerGroup, MotionStaggerItem } from './MotionSection'

const STEPS = [
  {
    number: 'Step 1',
    title: 'Sign in & connect Gmail.',
    description:
      'Sign in with Google, enter your dashboard, and authorize strictly read-only gmail.readonly access.',
  },
  {
    number: 'Step 2',
    title: 'Discover services & regional plans.',
    description:
      'Search Netflix, Spotify, Prime, and more — check Gmail evidence and compare regional plans with source citations.',
  },
  {
    number: 'Step 3',
    title: 'Purchase & manage in one hub.',
    description:
      'Buy authorized plans via Razorpay Sandbox or manage external portals, calendars, Value Engine scores, and AI insights.',
  },
] as const

const FAQ_ITEMS = [
  {
    question: '1. What is Subpilot?',
    answer:
      'Subpilot is a subscription management and intelligence platform that helps you organize recurring subscriptions, monitor upcoming renewals, evaluate subscription value, and identify potential savings in one place.',
  },
  {
    question: '2. How does Subpilot verify subscription status & regional pricing?',
    answer:
      'When you select services like Netflix, Spotify, or Amazon Prime, Subpilot checks matching Gmail receipts/notices (with read-only consent) alongside authorized provider adapters, and displays regional plans with cited official sources and verification dates.',
  },
  {
    question: '3. How does Gmail Subscription Discovery work?',
    answer:
      'When you authorize Google OAuth with the strictly read-only gmail.readonly scope, Subpilot scans billing receipts, confirmations, trial notices, and payment failure alerts for your review. It never modifies or deletes email and never creates subscriptions without your confirmation.',
  },
  {
    question: '4. Can I track free trials and renewal dates?',
    answer:
      'Yes. You can mark subscriptions as trials, monitor upcoming renewal dates on the calendar, and set reminder lead windows before payments come due.',
  },
  {
    question: '5. How does the Subscription Health Score work?',
    answer:
      'The Health Score uses the usage frequency, perceived importance, satisfaction, and affordability details you provide to help you review whether a subscription is worth its cost.',
  },
  {
    question: '6. How does the Payment Center handle billing?',
    answer:
      'Supported plans offer server-verified Razorpay Sandbox checkout (UPI, Card, NetBanking). Services billed externally display an honest "External payment" badge with a link to the official merchant portal and explicit manual confirmation logging.',
  },
  {
    question: '7. Does Subpilot support multiple currencies?',
    answer:
      'Yes. Subpilot supports tracking subscriptions across major currencies including USD, EUR, GBP, INR, CAD, and AUD.',
  },
  {
    question: '8. Is my subscription information secure?',
    answer:
      'Yes. Accounts use Supabase Authentication and PostgreSQL Row Level Security (RLS), ensuring each user can only access their own records.',
  },
] as const

export function HowAndFaqSection() {
  const prefersReduced = useReducedMotion()
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <MotionSection
      id="how-it-works"
      className="border-t border-white/[0.06] px-5 py-16 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] space-y-12">
        {/* HOW IT WORKS */}
        <div>
          <span className="font-heading inline-flex items-center rounded-full border border-white/[0.1] bg-[#14141A] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            How It Works
          </span>
          <h2 className="type-h2 mt-3 text-white">
            Three steps to{' '}
            <span className="font-editorial font-semibold italic text-[#A78BFA]">clarity.</span>
          </h2>
          <MotionStaggerGroup className="mt-5 grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <MotionStaggerItem
                key={step.number}
                className="rounded-2xl border border-white/[0.08] bg-[#121218] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/40 hover:bg-[#16161F]"
              >
                <span className="font-numeric text-xs font-bold text-[#A78BFA]">
                  {step.number}
                </span>
                <h3 className="mt-2 text-base font-bold tracking-tight text-white">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9A9AA8]">{step.description}</p>
              </MotionStaggerItem>
            ))}
          </MotionStaggerGroup>
        </div>

        {/* FAQ */}
        <div
          id="faq"
          className="scroll-mt-24 grid gap-8 border-t border-white/[0.06] pt-12 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <span className="inline-flex items-center rounded-full border border-[#8B5CF6]/30 bg-[#7C3AED]/12 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
              FAQ
            </span>
            <h2 className="type-h2 mt-3 text-white">
              Common questions,{' '}
              <span className="font-editorial font-semibold italic text-zinc-300">
                clear answers.
              </span>
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-[#9A9AA8] sm:text-sm">
              Everything you need to know about tracking subscriptions, scoring value, and keeping
              your data private.
            </p>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-8">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-3.5 text-left text-sm font-semibold text-white transition-colors hover:text-[#A78BFA]"
                  >
                    <span>{item.question}</span>
                    <Plus
                      className={cn(
                        'h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200',
                        isOpen && 'rotate-45 text-[#A78BFA]',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={prefersReduced ? false : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={prefersReduced ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-3.5 pr-8 text-xs leading-relaxed text-[#9A9AA8] sm:text-sm">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
