import { ArrowDownRight, ArrowUpRight, History, Info, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type { PriceHistoryEntry, Subscription } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'
import {
  buildPriceTrendPoints,
  calculatePriceChangeMetrics,
  formatSignedPercentage,
} from '../calculations'
import { HistoricalPriceChart } from './HistoricalPriceChart'

interface PriceHistorySectionProps {
  subscription: Subscription
  entries?: readonly PriceHistoryEntry[]
  compact?: boolean
}

export function PriceHistorySection({
  subscription,
  entries,
  compact = false,
}: PriceHistorySectionProps) {
  const { user } = useAuth()
  const [fetchedEntries, setFetchedEntries] = useState<PriceHistoryEntry[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const shouldFetch = entries === undefined

  useEffect(() => {
    if (!shouldFetch) return
    let active = true

    const load = () => {
      setIsLoading(true)
      void intelligenceService
        .listSubscriptionPriceHistory(user?.id ?? null, subscription.id, subscription.name)
        .then((res) => {
          if (!active) return
          if (!res.error && res.data) {
            setFetchedEntries(res.data)
          }
          setIsLoading(false)
        })
    }

    load()
    window.addEventListener('subpilot:subscriptions-changed', load)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', load)
    }
  }, [shouldFetch, subscription.id, subscription.name, user?.id])

  const history = useMemo(() => {
    const raw = entries
      ? entries.filter((item) => item.subscriptionId === subscription.id)
      : fetchedEntries
    return [...raw].sort((a, b) => {
      const dateCmp = b.effectiveOn.localeCompare(a.effectiveOn)
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt)
    })
  }, [entries, fetchedEntries, subscription.id])

  const latestEntry = history[0] ?? null
  const latestMetrics = useMemo(() => {
    if (!latestEntry) return null
    return calculatePriceChangeMetrics(latestEntry.previousAmountCents, latestEntry.newAmountCents)
  }, [latestEntry])

  const trendPoints = useMemo(
    () => buildPriceTrendPoints(subscription, history),
    [history, subscription],
  )

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-heading inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
          <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
          Price Change Intelligence
        </span>
        <Badge variant="outline" className="text-[10px]">
          {history.length === 0
            ? 'No recorded changes'
            : `${history.length} change${history.length === 1 ? '' : 's'} logged`}
        </Badge>
      </div>

      {isLoading ? (
        <p className="font-ui py-4 text-center text-xs text-muted-foreground">
          Loading historical pricing records...
        </p>
      ) : history.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface-elevated/35 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-foreground">
                Current Recorded Price:{' '}
                <span className="font-numeric">
                  {formatCurrencyFromCents(subscription.amountCents, subscription.currency)}
                </span>
              </p>
              <p className="font-ui mt-1 text-muted-foreground">
                Whenever you update this subscription&apos;s price, the previous amount, new amount,
                and percentage change are preserved here automatically.
              </p>
            </div>
            <History className="h-5 w-5 shrink-0 text-muted-foreground/60" />
          </div>
        </div>
      ) : (
        <>
          {latestMetrics && latestEntry && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Previous Price
                </span>
                <span className="font-numeric mt-0.5 block text-xs font-bold text-muted-foreground line-through">
                  {formatCurrencyFromCents(latestMetrics.previousAmountCents, latestEntry.currency)}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Current Price
                </span>
                <span className="font-numeric mt-0.5 block text-xs font-bold text-foreground">
                  {formatCurrencyFromCents(latestMetrics.newAmountCents, latestEntry.currency)}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Difference
                </span>
                <span
                  className={cn(
                    'font-numeric mt-0.5 inline-flex items-center gap-0.5 text-xs font-bold',
                    latestMetrics.direction === 'increase' ? 'text-destructive' : 'text-success',
                  )}
                >
                  {latestMetrics.direction === 'increase' ? '+' : '-'}
                  {formatCurrencyFromCents(
                    latestMetrics.absoluteDifferenceCents,
                    latestEntry.currency,
                  )}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Change %
                </span>
                <span
                  className={cn(
                    'font-numeric mt-0.5 block text-xs font-bold',
                    latestMetrics.direction === 'increase' ? 'text-destructive' : 'text-success',
                  )}
                >
                  {formatSignedPercentage(latestMetrics.percentageDifference)}
                </span>
              </div>
            </div>
          )}

          {/* Historical Pricing Trend Chart */}
          <div className="rounded-xl border border-border bg-background/60 p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Historical Pricing Trend
            </p>
            <HistoricalPriceChart
              points={trendPoints}
              currency={subscription.currency}
              heightClassName={compact ? 'h-40' : 'h-52'}
            />
          </div>

          {/* Preserved Change History Table */}
          <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
            {history.map((entry) => {
              const metrics = calculatePriceChangeMetrics(
                entry.previousAmountCents,
                entry.newAmountCents,
              )
              const isIncrease = metrics.direction === 'increase'
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-numeric font-medium text-foreground">
                      Effective {formatShortDate(entry.effectiveOn)}
                    </p>
                    <p className="font-numeric text-[11px] text-muted-foreground">
                      {formatCurrencyFromCents(metrics.previousAmountCents, entry.currency)} →{' '}
                      {formatCurrencyFromCents(metrics.newAmountCents, entry.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'font-numeric inline-flex items-center gap-0.5 font-bold',
                        isIncrease ? 'text-destructive' : 'text-success',
                      )}
                    >
                      {isIncrease ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      )}
                      {isIncrease ? '+' : '-'}
                      {formatCurrencyFromCents(metrics.absoluteDifferenceCents, entry.currency)}
                    </span>
                    <Badge variant={isIncrease ? 'destructive' : 'success'} className="font-numeric text-[10px]">
                      {formatSignedPercentage(metrics.percentageDifference)}
                    </Badge>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <p className="font-ui flex items-start gap-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        <span>
          Only reflects price updates recorded by you or connected verified integrations — Subpilot
          never claims to detect external provider price changes automatically.
        </span>
      </p>
    </div>
  )
}
