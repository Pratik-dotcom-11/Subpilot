import { ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { generateAdvisorRecommendations } from '@/features/analytics'
import { useSubscriptions } from '@/features/subscriptions'
import { AppLayout } from '@/layouts/AppLayout'
import { DEFAULT_CURRENCY, ROUTES } from '@/lib/constants'
import { formatCurrencyFromCents } from '@/utils/currency'

const ADVISOR_CAPABILITIES = [
  {
    id: 'overlap',
    title: 'Overlap & Redundancy Detection',
    description: 'Spots duplicate AI, cloud, or media tools sharing similar capabilities.',
    icon: Sparkles,
    badge: 'Live Rules',
  },
  {
    id: 'cadence',
    title: 'Annual vs. Monthly Optimization',
    description: 'Flags recurring monthly tools where annual billing unlocks meaningful discounts.',
    icon: Zap,
    badge: 'Savings Engine',
  },
  {
    id: 'privacy',
    title: 'User-Scoped Intelligence',
    description: 'Analysis runs strictly on your RLS-protected subscription ledger.',
    icon: ShieldCheck,
    badge: 'RLS Enforced',
  },
] as const

export function AdvisorPage() {
  const { subscriptions } = useSubscriptions()
  const recommendations = useMemo(
    () => generateAdvisorRecommendations(subscriptions),
    [subscriptions],
  )

  return (
    <AppLayout
      title="AI Advisor"
      subtitle="Actionable subscription recommendations tailored to your stack"
    >
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          {ADVISOR_CAPABILITIES.map((cap) => {
            const Icon = cap.icon
            return (
              <Card key={cap.id} className="hover:border-border-strong">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <Badge variant="outline">{cap.badge}</Badge>
                  </div>
                  <CardTitle>{cap.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{cap.description}</CardDescription>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {recommendations.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No optimization alerts yet"
            description="Add your active subscriptions to generate overlap, trial-conversion, and annual-switch recommendations."
            action={
              <Button asChild>
                <Link to={ROUTES.subscriptions}>Add subscriptions</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Recommended Actions ({recommendations.length})
            </h2>
            <div className="grid gap-3">
              {recommendations.map((rec) => (
                <Card key={rec.id} className="hover:border-border-strong">
                  <CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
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
                        <p className="text-sm font-semibold text-foreground">{rec.title}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{rec.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Est. Annual Impact
                        </p>
                        <p className="font-mono text-sm font-semibold text-success tabular-nums">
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
