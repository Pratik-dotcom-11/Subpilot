import { ArrowRight, Info, Send, ShieldCheck, Sparkles, User, Zap } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, SectionAmbientGlow, Spinner } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  answerAdvisorQuery,
  generateAdvisorRecommendations,
  type AdvisorAnswer,
} from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { AppLayout } from '@/layouts/AppLayout'
import { DEFAULT_CURRENCY, ROUTES } from '@/lib/constants'
import { formatCurrencyFromCents } from '@/utils/currency'

const SUGGESTED_PROMPTS = [
  'How much am I spending monthly?',
  'Which subscriptions cost me the most?',
  'What renewals are coming next?',
  'Which subscriptions should I review?',
  'How much could I save annually?',
  'Show my category-wise spending.',
] as const

interface ChatTurn {
  id: string
  prompt: string
  answer: AdvisorAnswer
  createdAt: string
}

export function AdvisorPage() {
  const { subscriptions, isLoading } = useSubscriptions()
  const [inputQuery, setInputQuery] = useState('')
  const [history, setHistory] = useState<ChatTurn[]>([])
  const [queryError, setQueryError] = useState<string | null>(null)
  const [isThinking, setIsThinking] = useState(false)

  const recommendations = useMemo(
    () => generateAdvisorRecommendations(subscriptions),
    [subscriptions],
  )

  const askQuestion = (questionText: string) => {
    const trimmed = questionText.trim()
    if (!trimmed) {
      setQueryError('Enter a question or pick one of the suggested prompts.')
      return
    }
    setQueryError(null)
    setIsThinking(true)
    setInputQuery('')

    window.setTimeout(() => {
      const answer = answerAdvisorQuery(trimmed, subscriptions, DEFAULT_CURRENCY)
      setHistory((prev) => [
        ...prev,
        {
          id: `turn-${Date.now()}`,
          prompt: trimmed,
          answer,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      setIsThinking(false)
    }, 180)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    askQuestion(inputQuery)
  }

  return (
    <AppLayout
      title="AI Advisor"
      subtitle="Get insights into your recurring expenses and make more informed decisions."
      backgroundVariant="advisor"
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Your Subscription{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Advisor.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Get insights into your recurring expenses and make more informed decisions.
            </p>
          </div>
          <Badge variant="outline" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            User-scoped ledger intelligence
          </Badge>
        </div>

        {/* Conversational Ledger Console */}
        <div className="relative">
          <SectionAmbientGlow tone="dual" withDots />
          <Card>
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                  Interactive Ledger Q&amp;A
                </CardTitle>
                <CardDescription>
                  Ask questions grounded strictly in your stored subscription data.
                </CardDescription>
              </div>
              <Badge variant="secondary">Deterministic Analysis Engine</Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {/* Suggested Questions */}
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askQuestion(prompt)}
                  className="font-ui rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Conversation History */}
            <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-border bg-background/60 p-4">
              {history.length === 0 && !isThinking ? (
                <div className="py-6 text-center">
                  <p className="font-script text-2xl leading-none text-primary">
                    ask anything
                  </p>
                  <p className="font-heading mt-1.5 text-sm font-semibold text-foreground">
                    Select a question above or type your own below
                  </p>
                  <p className="font-ui mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                    Responses read only your authenticated subscription records, health evaluations,
                    and renewal schedule.
                  </p>
                </div>
              ) : (
                <>
                  {history.map((turn) => (
                    <div key={turn.id} className="space-y-2.5">
                      <div className="flex items-start justify-end gap-2">
                        <div className="max-w-lg rounded-2xl rounded-tr-xs bg-primary px-3.5 py-2 text-xs text-primary-foreground">
                          <p className="font-medium">{turn.prompt}</p>
                        </div>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                          <User className="h-3 w-3" />
                        </span>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                          <Sparkles className="h-3 w-3" />
                        </span>
                        <div className="max-w-2xl flex-1 rounded-2xl rounded-tl-xs border border-border bg-card p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-heading font-bold text-foreground">
                              {turn.answer.headline}
                            </p>
                            <span className="font-numeric text-[10px] text-muted-foreground">
                              {turn.createdAt}
                            </span>
                          </div>
                          <p className="font-ui mt-1 text-muted-foreground">{turn.answer.summary}</p>
                          <ul className="font-ui mt-2.5 space-y-1 border-t border-border pt-2 text-foreground">
                            {turn.answer.bullets.map((b, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isThinking && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Spinner size="sm" />
                      <span>Analyzing your subscription ledger...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <Input
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Ask about monthly spend, top costs, renewals, or savings..."
                aria-label="Ask your subscription advisor"
              />
              <Button type="submit" disabled={isLoading || isThinking}>
                <Send className="h-3.5 w-3.5" />
                Ask
              </Button>
            </form>

            {queryError && <p className="text-xs font-medium text-destructive">{queryError}</p>}

            <p className="font-ui flex items-start gap-2 rounded-lg border border-border bg-surface-elevated/50 px-3 py-2 text-[11px] text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Running via deterministic local ledger rules. To upgrade to generative LLM chat,
                deploy a Supabase Edge Function with a server-side AI provider key so user records stay
                isolated under RLS.
              </span>
            </p>
          </CardContent>
        </Card>
        </div>

        {/* Rule-Based Proactive Recommendations */}
        {recommendations.length === 0 ? (
          <EmptyState
            icon={Zap}
            scriptAccent="clear insights"
            title="No optimization alerts yet"
            description="Add subscriptions and evaluate their value to unlock trial, overlap, and annual-billing recommendations."
            action={
              <Button asChild size="sm">
                <Link to={ROUTES.subscriptions}>Manage Subscriptions</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            <h3 className="font-heading text-sm font-bold tracking-tight text-foreground">
              Recommended Actions ({recommendations.length})
            </h3>
            <div className="grid gap-3">
              {recommendations.map((rec) => (
                <Card key={rec.id} className="hover:border-border-strong">
                  <CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            rec.severity === 'high'
                              ? 'destructive'
                              : rec.severity === 'medium'
                                ? 'warning'
                                : 'default'
                          }
                        >
                          {rec.categoryLabel}
                        </Badge>
                        <p className="font-heading text-sm font-semibold text-foreground">
                          {rec.title}
                        </p>
                      </div>
                      <p className="font-ui text-xs text-muted-foreground">{rec.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Est. Annual Impact
                        </p>
                        <p className="font-numeric text-sm font-semibold text-success">
                          {formatCurrencyFromCents(
                            rec.estimatedAnnualSavingsCents,
                            DEFAULT_CURRENCY,
                          )}
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link to={ROUTES.simulator}>
                          Simulate
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
