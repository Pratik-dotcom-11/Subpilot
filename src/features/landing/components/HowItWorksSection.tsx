import { motion, useReducedMotion } from 'framer-motion'
import { FolderPlus, LineChart, ShieldCheck } from 'lucide-react'
import { MotionSection } from './MotionSection'

const STEPS = [
  {
    step: 'STEP 01',
    title: 'Bring Everything Together',
    description: 'Add your subscriptions and organize them in one place.',
    icon: FolderPlus,
    badge: 'Name · Amount · Cycle · Renewal Date',
  },
  {
    step: 'STEP 02',
    title: 'Understand Your Spending',
    description: 'See your monthly commitments, annualized costs and upcoming renewals.',
    icon: LineChart,
    badge: 'Normalized Monthly & Annual Totals',
  },
  {
    step: 'STEP 03',
    title: 'Make Smarter Decisions',
    description: 'Review subscription value, simulate savings and make informed decisions.',
    icon: ShieldCheck,
    badge: 'Value Engine + Savings Simulator',
  },
] as const

export function HowItWorksSection() {
  const prefersReduced = useReducedMotion()

  return (
    <MotionSection id="how-it-works" className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-xl">
          <span className="inline-flex items-center rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            How Subpilot Works
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Simple to start. <span className="text-[#FF6B1A]">Smarter to manage.</span>
          </h2>
        </div>

        <div className="relative mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((item, idx) => {
            const Icon = item.icon
            return (
              <motion.div
                key={item.step}
                initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="relative flex flex-col justify-between rounded-2xl border border-black/10 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#FF6B1A]">{item.step}</span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#18191B] text-white">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-6 text-xl font-bold tracking-tight text-[#18191B]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 border-t border-zinc-200 pt-3">
                  <span className="font-mono text-[11px] text-zinc-500">{item.badge}</span>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </MotionSection>
  )
}

