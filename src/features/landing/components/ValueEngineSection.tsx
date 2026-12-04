import { Info } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { AnimatedCounter, MotionSection } from './MotionSection'

interface ValuePreset {
  id: string
  name: string
  category: string
  score: number
  verdict: string
  usageFrequency: string
  importance: string
  satisfaction: string
  affordability: string
  bars: { usage: number; importance: number; satisfaction: number; affordability: number }
}

const VALUE_PRESETS: readonly ValuePreset[] = [
  {
    id: 'spotify',
    name: 'Spotify Premium',
    category: 'Music · ₹119/mo',
    score: 85,
    verdict: 'High Value',
    usageFrequency: 'Daily',
    importance: 'High',
    satisfaction: '4.5 / 5',
    affordability: 'Comfortable',
    bars: { usage: 92, importance: 84, satisfaction: 88, affordability: 78 },
  },
  {
    id: 'productivity',
    name: 'Design Suite',
    category: 'Productivity · ₹799/mo',
    score: 74,
    verdict: 'Solid Value',
    usageFrequency: 'Weekly',
    importance: 'Medium-High',
    satisfaction: '4.0 / 5',
    affordability: 'Moderate',
    bars: { usage: 76, importance: 80, satisfaction: 78, affordability: 62 },
  },
  {
    id: 'streaming',
    name: 'Secondary Streaming',
    category: 'Entertainment · ₹499/mo',
    score: 38,
    verdict: 'Review Recommended',
    usageFrequency: 'Rarely',
    importance: 'Low',
    satisfaction: '2.5 / 5',
    affordability: 'Low Value for Cost',
    bars: { usage: 28, importance: 35, satisfaction: 48, affordability: 40 },
  },
] as const

export function ValueEngineSection() {
  const [activeId, setActiveId] = useState<string>('spotify')
  const preset = VALUE_PRESETS.find((p) => p.id === activeId) ?? VALUE_PRESETS[0]!

  const scoreColor =
    preset.score >= 80
      ? 'text-[#16A34A]'
      : preset.score >= 60
        ? 'text-[#FF6B1A]'
        : 'text-[#EF4444]'

  const barColor =
    preset.score >= 80
      ? 'bg-[#16A34A]'
      : preset.score >= 60
        ? 'bg-[#FF6B1A]'
        : 'bg-[#EF4444]'

  return (
    <MotionSection id="value-engine" className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1160px] items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="inline-flex items-center rounded-full border border-[#16A34A]/25 bg-[#16A34A]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
            Signature Feature
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Not everything you pay for is worth keeping.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#52525B] sm:text-base">
            Subpilot helps you look beyond the price tag and understand how much value each
            subscription brings to your everyday life.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {VALUE_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={cn(
                  'rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all',
                  activeId === item.id
                    ? 'border-[#18191B] bg-[#18191B] text-white'
                    : 'border-black/10 bg-white text-[#18191B] hover:bg-zinc-50',
                )}
              >
                {item.name}
              </button>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-black/10 bg-white p-3.5 text-xs leading-relaxed text-zinc-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B1A]" aria-hidden="true" />
            <p>
              Your score is based on the information you provide. It helps you review your
              subscriptions; it does not automatically measure actual service usage.
            </p>
          </div>
        </div>

        <div className="rounded-[22px] border border-black/10 bg-white p-6 shadow-[0_20px_50px_rgba(0,0,0,0.06)] sm:p-8 lg:col-span-7">
          <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-center">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Subscription Health Score (Demo)
              </span>
              <h3 className="mt-1 text-xl font-bold text-[#18191B]">{preset.name}</h3>
              <p className="text-xs text-zinc-500">{preset.category}</p>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-[#F4F4F5] px-5 py-3">
              <div className={cn('font-mono text-4xl font-black', scoreColor)}>
                <AnimatedCounter value={preset.score} />
                <span className="text-lg text-zinc-400">/100</span>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#18191B] shadow-2xs">
                {preset.verdict}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {[
              { label: 'Usage frequency', val: preset.usageFrequency, pct: preset.bars.usage },
              { label: 'Perceived importance', val: preset.importance, pct: preset.bars.importance },
              { label: 'Satisfaction', val: preset.satisfaction, pct: preset.bars.satisfaction },
              { label: 'Affordability', val: preset.affordability, pct: preset.bars.affordability },
            ].map((factor) => (
              <div key={factor.label} className="space-y-2 rounded-xl bg-[#FAFAFB] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-500">{factor.label}</span>
                  <span className="font-semibold text-[#18191B]">{factor.val}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={cn('h-full rounded-full transition-all duration-500', barColor)}
                    style={{ width: `${factor.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
