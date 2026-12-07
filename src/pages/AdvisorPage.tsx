import {
  AlertTriangle,
  ArrowRight,
  Info,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, SectionAmbientGlow, Spinner } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { generateAdvisorRecommendations, type AdvisorAnswer } from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/layouts/AppLayout'
import { DEFAULT_CURRENCY, ROUTES } from '@/lib/constants'
import {
  advisorService,
  intelligenceService,
  type AdvisorAvailability,
  type AdvisorMessageRecord,
} from '@/services'
import { formatCurrencyFromCents } from '@/utils/currency'

const SUGGESTED_PROMPTS = [
  'How much do I spend monthly?',
  'Which subscriptions have payment failures?',
  'What are my most expensive subscriptions?',
  'Which subscriptions have low health scores?',
  'How much could I save annually?',
  'What renewals are coming next?',
  'Which subscriptions should I review?',
  'Show my subscription spending trends.',
] as const

interface ChatTurn {
  id: string
  prompt: string
  answer: AdvisorAnswer
  provider: string | null
  createdAt: string
}

function messagesToChatTurns(messages: readonly AdvisorMessageRecord[]): ChatTurn[] {
  const turns: ChatTurn[] = []
  let pendingPrompt: AdvisorMessageRecord | null = null

  for (const msg of messages) {
    if (msg.role === 'user') {
      pendingPrompt = msg
      continue
    }
    if (msg.role === 'assistant') {
      turns.push({
        id: msg.id,
        prompt: pendingPrompt?.content ?? 'Follow-up question',
        answer: {
          headline: msg.headline ?? 'Subscription Advisor',
          summary: msg.content,
          bullets: msg.bullets,
        },
        provider: msg.provider,
        createdAt: new Date(msg.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
      pendingPrompt = null
    }
  }

  return turns
}

export function AdvisorPage() {
  const { user } = useAuth()
  const { subscriptions, isLoading, updateSubscription } = useSubscriptions()
  const [confirmPauseSubId, setConfirmPauseSubId] = useState<string | null>(null)
  const [isApplyingAction, setIsApplyingAction] = useState(false)
  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [availability, setAvailability] = useState<AdvisorAvailability>({
    status: 'checking',
    provider: null,
  })
  const [inputQuery, setInputQuery] = useState('')
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [history, setHistory] = useState<ChatTurn[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [queryError, setQueryError] = useState<string | null>(null)
  const [isThinking, setIsThinking] = useState(false)
  const [rateLimitRemaining, setRateLimitRemaining] = useState<number | null>(null)

  const checkServerStatus = useCallback(async () => {
    setAvailability({ status: 'checking', provider: null })
    const result = await advisorService.checkAvailability()
    setAvailability(result)
  }, [])

  useEffect(() => {
    let active = true
    void Promise.all([
      advisorService.checkAvailability(),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      intelligenceService.listAdvisorConversations(user?.id ?? null),
    ]).then(async ([availRes, prefRes, convosRes]) => {
      if (!active) return
      setAvailability(availRes)
      if (!prefRes.error && prefRes.data?.defaultCurrency) {
        setPreferredCurrency(prefRes.data.defaultCurrency)
      }

      const latestConvo = convosRes.data?.[0]
      if (!latestConvo) {
        setActiveConversationId(null)
        setHistory([])
        return
      }

      setActiveConversationId(latestConvo.id)
      setIsLoadingHistory(true)
      const msgsRes = await intelligenceService.listAdvisorMessages(
        user?.id ?? null,
        latestConvo.id,
      )
      if (!active) return
      setIsLoadingHistory(false)
      if (!msgsRes.error && msgsRes.data) {
        setHistory(messagesToChatTurns(msgsRes.data))
      }
    })
    return () => {
      active = false
    }
  }, [user?.email, user?.id])

  const recommendations = useMemo(
    () => generateAdvisorRecommendations(subscriptions),
    [subscriptions],
  )

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim()
    if (!trimmed) {
      setQueryError('Enter a question or select one of the suggested prompts.')
      return
    }
    if (availability.status !== 'ready') {
      setQueryError(
        availability.message ??
          'Configure a server-side AI provider key before sending questions.',
      )
      return
    }

    setQueryError(null)
    setIsThinking(true)
    setInputQuery('')

    const conversationContext = history.flatMap((turn) => [
      { role: 'user' as const, content: turn.prompt },
      {
        role: 'assistant' as const,
        content: `${turn.answer.headline}: ${turn.answer.summary}`,
      },
    ])

    const res = await advisorService.askAdvisor(trimmed, conversationContext)
    setIsThinking(false)

    if (res.notConfigured) {
      setAvailability({
        status: 'not_configured',
        provider: null,
        reason: res.error?.code,
        message: res.error?.message,
      })
      setQueryError(res.error?.message ?? 'AI provider key is not configured on the server.')
      return
    }

    if (res.error || !res.data) {
      setQueryError(res.error?.message ?? 'Could not retrieve an advisor response.')
      return
    }

    setRateLimitRemaining(res.data.rateLimitRemaining)
    const answer = res.data.answer
    const provider = res.data.provider

    let convoId = activeConversationId
    if (!convoId) {
      const createdRes = await intelligenceService.createAdvisorConversation(
        user?.id ?? null,
        trimmed.slice(0, 60),
        provider,
      )
      if (!createdRes.error && createdRes.data) {
        convoId = createdRes.data.id
        setActiveConversationId(convoId)
      }
    }

    if (convoId) {
      const savedRes = await intelligenceService.appendAdvisorTurn(user?.id ?? null, convoId, {
        prompt: trimmed,
        answer,
        provider,
      })
      if (savedRes.error) {
        setQueryError(savedRes.error.message)
      }
    }

    setHistory((prev) => [
      ...prev,
      {
        id: `turn-${Date.now()}`,
        prompt: trimmed,
        answer,
        provider,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void askQuestion(inputQuery)
  }

  const handleClearConversation = async () => {
    const convoId = activeConversationId
    setHistory([])
    setActiveConversationId(null)
    setQueryError(null)
    if (convoId) {
      await intelligenceService.deleteAdvisorConversation(user?.id ?? null, convoId)
    }
  }

  return (
    <AppLayout
      title="Subpilot AI"
      subtitle="Ask questions about your subscriptions powered by server-verified calculations."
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
              Grounded conversational insights across your spending, Value Engine scores, trials, and
              renewals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              Server-side JWT + RLS · PII stripped
            </Badge>
            {availability.status === 'ready' && availability.provider && (
              <Badge variant="success" className="capitalize">
                Connected: {availability.provider}
              </Badge>
            )}
          </div>
        </div>

        {/* Conversational Console */}
        <div className="relative">
          <SectionAmbientGlow tone="dual" withDots />
          <Card>
            <CardHeader className="border-b border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    AI Subscription Advisor Chat
                  </CardTitle>
                  <CardDescription>
                    Analyzes only your authenticated records and verified financial math — never
                    exposes API keys in the browser.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {rateLimitRemaining !== null && availability.status === 'ready' && (
                    <Badge variant="outline" className="font-numeric text-[10px]">
                      {rateLimitRemaining} req left / min
                    </Badge>
                  )}
                  {history.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleClearConversation()}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear conversation
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              {availability.status === 'checking' || isLoadingHistory ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
                  <Spinner size="sm" />
                  <span>
                    {availability.status === 'checking'
                      ? 'Checking secure AI Advisor backend status...'
                      : 'Loading saved advisor conversation...'}
                  </span>
                </div>
              ) : availability.status !== 'ready' ? (
                <div className="space-y-4 rounded-xl border border-warning/40 bg-warning/[0.06] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                      <div className="space-y-1">
                        <h3 className="font-heading text-sm font-bold text-foreground">
                          {availability.status === 'auth_required'
                            ? 'Sign in required for AI Advisor'
                            : 'AI Provider API Key Not Configured'}
                        </h3>
                        <p className="font-ui text-xs leading-relaxed text-muted-foreground">
                          {availability.message}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void checkServerStatus()}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Re-check status
                    </Button>
                  </div>

                  {availability.status === 'not_configured' && (
                    <div className="space-y-2 rounded-lg border border-border bg-card p-3.5 text-xs">
                      <p className="font-heading font-semibold text-foreground">
                        Server-Side Setup (Keep API Keys Out of Frontend Code)
                      </p>
                      <ol className="font-ui list-inside list-decimal space-y-1 text-muted-foreground">
                        <li>
                          Configure a Gemini or OpenAI API key as a Supabase Edge Function secret:
                          <code className="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                            supabase secrets set GEMINI_API_KEY=your_key
                          </code>
                        </li>
                        <li>
                          Deploy the JWT-protected Edge Function:
                          <code className="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                            supabase functions deploy ai-advisor
                          </code>
                        </li>
                        <li>Click Re-check status above while signed in to start chatting.</li>
                      </ol>
                    </div>
                  )}

                  {availability.status === 'auth_required' && (
                    <Button asChild size="sm">
                      <Link to={ROUTES.auth}>Sign in to continue</Link>
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {/* Suggested Questions */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Suggested Questions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={isThinking || isLoading}
                          onClick={() => void askQuestion(prompt)}
                          className="font-ui rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Conversation History */}
                  <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-border bg-background/60 p-4">
                    {history.length === 0 && !isThinking ? (
                      <div className="py-6 text-center">
                        <p className="font-script text-2xl leading-none text-primary">
                          ask anything
                        </p>
                        <p className="font-heading mt-1.5 text-sm font-semibold text-foreground">
                          Choose a prompt above or ask your own question below
                        </p>
                        <p className="font-ui mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                          All numbers come from server-verified calculations on your subscription
                          ledger — never invented estimates.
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
                                <p className="font-ui mt-1 text-muted-foreground">
                                  {turn.answer.summary}
                                </p>
                                {turn.answer.bullets.length > 0 && (
                                  <ul className="font-ui mt-2.5 space-y-1 border-t border-border pt-2 text-foreground">
                                    {turn.answer.bullets.map((b, i) => (
                                      <li key={i} className="flex items-start gap-1.5">
                                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                                        <span>{b}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}

                        {isThinking && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Spinner size="sm" />
                            <span>Verifying subscription metrics &amp; generating response...</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Input Form */}
                  <form onSubmit={handleSubmit} className="flex items-center gap-2">
                    <Input
                      value={inputQuery}
                      onChange={(e) => setInputQuery(e.target.value)}
                      maxLength={600}
                      placeholder="Ask about monthly spend, Value Engine scores, trials, or entertainment totals..."
                      aria-label="Ask your AI subscription advisor"
                    />
                    <Button type="submit" disabled={isLoading || isThinking}>
                      <Send className="h-3.5 w-3.5" />
                      Ask
                    </Button>
                  </form>

                  {queryError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{queryError}</span>
                    </div>
                  )}
                </>
              )}

              <p className="font-ui flex items-start gap-2 rounded-lg border border-border bg-surface-elevated/50 px-3 py-2 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  AI Advisor offers grounded observations and suggestions only using server-computed
                  totals — it never fabricates subscriptions, modifies your records, or cancels
                  services automatically.
                </span>
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Verified Deterministic Signals */}
        {recommendations.length === 0 ? (
          <EmptyState
            icon={Zap}
            scriptAccent="clear signals"
            title="No optimization signals yet"
            description="Add subscriptions and rate them in the Value Engine to surface trial, overlap, and annual-billing opportunities."
            action={
              <Button asChild size="sm">
                <Link to={ROUTES.subscriptions}>Manage Subscriptions</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            <h3 className="font-heading text-sm font-bold tracking-tight text-foreground">
              Deterministic Portfolio Signals ({recommendations.length})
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
                            preferredCurrency,
                          )}
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link to={ROUTES.simulator}>
                          Simulate
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      {(() => {
                        const recSubId = /^(?:health|trial|annual)-(.+)$/.exec(rec.id)?.[1] ?? null
                        if (!recSubId) return null
                        return (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setConfirmPauseSubId(recSubId)}
                          >
                            Confirm Pause
                          </Button>
                        )
                      })()}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
        {confirmPauseSubId && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm subscription pause"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          >
            <Card className="w-full max-w-md border-border">
              <CardHeader>
                <CardTitle className="text-base">Confirm Action</CardTitle>
                <CardDescription>
                  AI Advisor never modifies subscriptions automatically. Confirm if you want to mark{' '}
                  <strong>
                    {subscriptions.find((s) => s.id === confirmPauseSubId)?.name ?? 'this plan'}
                  </strong>{' '}
                  as paused in Subpilot.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmPauseSubId(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  isLoading={isApplyingAction}
                  onClick={async () => {
                    setIsApplyingAction(true)
                    await updateSubscription(confirmPauseSubId, { status: 'paused' })
                    setIsApplyingAction(false)
                    setConfirmPauseSubId(null)
                  }}
                >
                  Yes, Pause in Subpilot
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
