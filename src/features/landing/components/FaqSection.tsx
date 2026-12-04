import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { MotionSection } from './MotionSection'

interface FaqItem {
  question: string
  answer: string
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'What is Subpilot?',
    answer:
      'Subpilot is a Personal Subscription Intelligence Platform designed to help you organize recurring subscriptions, monitor upcoming renewals and free trials, evaluate subscription value, and simulate potential savings from one workspace.',
  },
  {
    question: 'How does Subpilot help manage subscriptions?',
    answer:
      'Subpilot centralizes your subscription amounts, billing cycles, categories, and renewal dates, normalizes monthly and annualized spend, highlights upcoming charges on a renewal calendar, and gives you tools to evaluate whether each plan is worth keeping.',
  },
  {
    question: 'Can I add subscriptions manually?',
    answer:
      'Yes. You can add, edit, pause, or remove subscriptions directly through the Subpilot application with full control over pricing, currency, billing cadence, reminder lead days, and notes.',
  },
  {
    question: 'Does Subpilot automatically detect my subscriptions?',
    answer:
      'No. Subpilot does not claim automatic bank-feed detection. Subscription records are added and maintained by you inside your workspace so you keep full privacy and never need to share banking credentials.',
  },
  {
    question: 'Can I track free trials?',
    answer:
      'Yes. You can mark any subscription with a Trial status and set its upcoming conversion date and reminder lead window so you are aware before a trial transitions into a paid charge.',
  },
  {
    question: 'How does the Subscription Health Score work?',
    answer:
      'The Subscription Health Score evaluates usage frequency, perceived importance, satisfaction, and affordability using the information you provide. It helps you review your subscriptions; it does not automatically measure actual service usage.',
  },
  {
    question: 'Does the Savings Simulator cancel subscriptions?',
    answer:
      'No. The Savings Simulator lets you model what-if scenarios by toggling subscriptions on or off to see projected monthly and annual savings. You remain responsible for canceling or modifying services directly with each provider.',
  },
  {
    question: 'Does Subpilot support multiple currencies?',
    answer:
      'Yes. Subpilot supports tracking subscriptions across major currencies including USD, EUR, GBP, INR, CAD, and AUD, with formatted tabular currency displays.',
  },
  {
    question: 'Is my subscription data secure?',
    answer:
      'Yes. Authentication is powered by Supabase Auth and PostgreSQL Row Level Security (RLS), ensuring each authenticated user can only read and modify their own subscription records.',
  },
  {
    question: 'Can I delete my account?',
    answer:
      'Yes. Because user data tables use cascading foreign keys tied to your authentication profile, removing your account deletes your associated subscriptions, preferences, and records.',
  },
] as const

export function FaqSection() {
  const prefersReduced = useReducedMotion()
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <MotionSection id="faq" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1160px] gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <span className="inline-flex items-center rounded-full border border-[#FF6B1A]/25 bg-[#FF6B1A]/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF6B1A]">
            FAQ
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-4xl">
            Questions? We&apos;ve got you.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
            Clear, transparent answers about how Subpilot handles your subscriptions, scoring,
            simulations, and privacy.
          </p>
        </div>

        <div className="divide-y divide-black/[0.08] border-y border-black/[0.08] lg:col-span-8">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div key={item.question} className="py-1">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-[#18191B] transition-colors hover:text-[#FF6B1A] sm:text-base"
                >
                  <span>{item.question}</span>
                  <Plus
                    className={cn(
                      'h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200',
                      isOpen && 'rotate-45 text-[#FF6B1A]',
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
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pb-4 pr-8 text-sm leading-relaxed text-[#52525B]">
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
    </MotionSection>
  )
}
