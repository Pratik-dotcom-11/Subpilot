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
      'Sign in via Google or email, enter your workspace, and explicitly grant read-only gmail.readonly consent.',
  },
  {
    number: 'Step 2',
    title: 'Discover & import apps.',
    description:
      'Search Netflix, Spotify, Prime, ChatGPT & custom apps, review Gmail evidence, and import into My Applications.',
  },
  {
    number: 'Step 3',
    title: 'Compare plans & intelligence.',
    description:
      'Compare regional INR and global plans with official cited sources while the Status Engine verifies renewals.',
  },
  {
    number: 'Step 4',
    title: 'Manage payments & AI insights.',
    description:
      'Pay supported tiers via Razorpay Sandbox, open External Checkout portals, track calendar alerts, and ask Subpilot AI.',
  },
] as const

const FAQ_ITEMS = [
  {
    question: '1. What does Subpilot do?',
    answer:
      'Subpilot is a subscription discovery, management, and purchasing workspace. It helps you discover recurring services through opt-in Gmail evidence, import applications into one dashboard, compare regional plans, track upcoming renewals, manage supported payments, and analyze spending with Subpilot AI.',
  },
  {
    question: '2. Does signing in with Google give Subpilot Gmail access?',
    answer:
      'No. Signing in with Google authenticates your Subpilot account only. Connecting your Gmail inbox is a separate, explicit opt-in consent step using strictly read-only gmail.readonly access, and you can disconnect and revoke it anytime from Settings.',
  },
  {
    question: '3. How does Subpilot verify subscription status?',
    answer:
      'Subpilot uses a prioritized Subscription Intelligence Engine combining supported provider integrations, Gmail receipt/notice evidence, payment history, and your own confirmations — never claiming direct API access where an integration is unavailable.',
  },
  {
    question: '4. How accurate are Plan Comparison prices across regions?',
    answer:
      'Plan pricing is prioritized by your selected region and currency (starting with India/INR) using official public plan catalogues, displaying source links and last-verified timestamps. If a current price cannot be verified, it is clearly marked unavailable.',
  },
  {
    question: '5. Can I purchase or cancel third-party subscriptions directly inside Subpilot?',
    answer:
      'In-app purchasing is only enabled for authorized Razorpay Sandbox/Live integrations with explicit authorization and HMAC verification. Unsupported merchants like Netflix or Spotify are honestly labeled External Checkout, opening their official billing portal cleanly.',
  },
  {
    question: '6. How are payments and webhooks kept secure?',
    answer:
      'Razorpay orders are created server-side with 30-minute session expiration, idempotency keys, HMAC-SHA256 signature validation, and deduplicated webhooks. Subpilot never stores full card numbers or CVVs.',
  },
  {
    question: '7. Can I export or permanently delete my data?',
    answer:
      'Yes. You can export your subscriptions and notification history as CSV or JSON, or permanently delete your Subpilot account and all associated workspace records anytime inside Settings.',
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
            Four steps to{' '}
            <span className="font-editorial font-semibold italic text-[#A78BFA]">clarity.</span>
          </h2>
          <MotionStaggerGroup className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
