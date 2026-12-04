import { MotionSection } from './MotionSection'

const PRINCIPLES = [
  {
    number: '01.',
    title: 'Everything in One Place',
    description: 'No more scattered subscription information.',
    detail:
      'Keep service names, billing cycles, renewal dates, payment methods, and notes inside one structured ledger.',
    accent: 'border-t-[#FF6B1A]',
  },
  {
    number: '02.',
    title: 'Understand Before You Spend',
    description: 'Get visibility into costs, renewals and subscription value.',
    detail:
      'See annualized totals alongside health scores so every renewal feels intentional rather than automatic.',
    accent: 'border-t-[#16A34A]',
  },
  {
    number: '03.',
    title: 'Stay in Control',
    description: 'Make informed decisions about your recurring commitments.',
    detail:
      'Simulate what-if savings, track trial expirations, and decide what earns a spot in your monthly budget.',
    accent: 'border-t-[#2563EB]',
  },
] as const

export function PhilosophySection() {
  return (
    <MotionSection id="about" className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-xl">
          <span className="inline-flex items-center rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Why Subpilot
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Clarity over complexity.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PRINCIPLES.map((item) => (
            <div
              key={item.number}
              className={`rounded-2xl border border-black/10 border-t-4 ${item.accent} bg-white p-6 shadow-xs sm:p-7`}
            >
              <span className="font-mono text-sm font-bold text-zinc-400">{item.number}</span>
              <h3 className="mt-4 text-xl font-bold tracking-tight text-[#18191B]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm font-medium text-[#18191B]/85">{item.description}</p>
              <p className="mt-3 text-xs leading-relaxed text-[#52525B]">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </MotionSection>
  )
}
