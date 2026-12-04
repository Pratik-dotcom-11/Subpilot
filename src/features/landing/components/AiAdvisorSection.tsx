import { MessageSquare, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { MotionSection } from './MotionSection'

interface AdvisorPrompt {
  id: string
  question: string
  answer: string
  highlight: string
}

const SAMPLE_PROMPTS: readonly AdvisorPrompt[] = [
  {
    id: 'monthly',
    question: 'How much do I spend every month?',
    answer:
      'Based on the demonstration ledger in your workspace, your normalized recurring monthly spend is ₹1,846/month across 5 subscriptions (₹22,152 annualized).',
    highlight: '₹1,846/mo normalized',
  },
  {
    id: 'costliest',
    question: 'Which subscriptions cost me the most?',
    answer:
      'Your highest-cost demonstration items are Productivity Pro Suite (₹799/mo) and Entertainment Streaming (₹499/mo), representing 70.3% of total monthly spend.',
    highlight: 'Top 2 = 70.3% of spend',
  },
  {
    id: 'save',
    question: 'What could I save annually?',
    answer:
      'Reconsidering your 2 lowest-scored demonstration plans (Entertainment Streaming + Other Utility Pass) would save ₹798/month, or ₹9,576 over 12 months.',
    highlight: '₹9,576/yr potential savings',
  },
  {
    id: 'review',
    question: 'Which subscriptions should I review?',
    answer:
      'Secondary Streaming has a demonstration Health Score of 38/100 due to rare usage and low satisfaction, and Cloud Workspace Trial converts in 2 days.',
    highlight: '2 items flagged for review',
  },
] as const

export function AiAdvisorSection() {
  const [selectedId, setSelectedId] = useState<string>('monthly')
  const activePrompt = SAMPLE_PROMPTS.find((p) => p.id === selectedId) ?? SAMPLE_PROMPTS[0]!

  return (
    <MotionSection id="advisor" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1160px] items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7C3AED]/25 bg-[#7C3AED]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#7C3AED]">
            <Sparkles className="h-3 w-3" />
            AI Subscription Advisor
          </span>
          <h2 className="mt-4 text-3xl font-black leading-[1.03] tracking-[-0.035em] text-[#18191B] sm:text-5xl">
            Your subscriptions. Better understood.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#52525B] sm:text-base">
            Ask plain-English questions about your recurring commitments, renewal concentration, and
            potential annual savings.
          </p>
          <p className="mt-4 text-xs leading-relaxed text-zinc-500">
            Insights are generated strictly from the subscription records stored in your Subpilot
            account — never from external bank feeds.
          </p>
        </div>

        <div className="rounded-[22px] border border-black/10 bg-[#F4F4F5] p-5 sm:p-7 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#18191B]">
              <MessageSquare className="h-3.5 w-3.5 text-[#FF6B1A]" />
              Try a sample question
            </span>
            <span className="rounded-md bg-white px-2.5 py-0.5 text-[10px] font-semibold text-zinc-500">
              Demonstration Data
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  'rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all',
                  selectedId === item.id
                    ? 'border-[#18191B] bg-[#18191B] text-white'
                    : 'border-black/10 bg-white text-[#18191B] hover:bg-zinc-50',
                )}
              >
                {item.question}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3 rounded-xl border border-black/10 bg-white p-5 shadow-xs">
            <div className="flex justify-end">
              <div className="rounded-2xl rounded-tr-xs bg-[#18191B] px-4 py-2.5 text-xs font-medium text-white">
                {activePrompt.question}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B1A] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-2">
                <span className="inline-block rounded-full bg-[#16A34A]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#15803D]">
                  {activePrompt.highlight}
                </span>
                <p className="text-sm leading-relaxed text-[#3F3F46]">{activePrompt.answer}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionSection>
  )
}
