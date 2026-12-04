import { Calendar, CreditCard, ExternalLink, Info, Pencil, ShieldCheck, Trash2 } from 'lucide-react'
import { Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getEvaluationBreakdown } from '@/features/analytics'
import {
  BILLING_CYCLE_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  getCategoryLabel,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Subscription } from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

interface SubscriptionDetailModalProps {
  subscription: Subscription | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: (subscription: Subscription) => void
  onDelete?: (subscription: Subscription) => void
}

export function SubscriptionDetailModal({
  subscription,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: SubscriptionDetailModalProps) {
  if (!subscription) return null

  const evaluation = subscription.evaluation
  const breakdown = evaluation
    ? getEvaluationBreakdown({
        usageFrequency: evaluation.usageFrequency,
        importance: evaluation.importance,
        satisfaction: evaluation.satisfaction,
        affordability: evaluation.affordability,
      })
    : []

  const monthlyCents = normalizeToMonthlyCents(subscription.amountCents, subscription.billingCycle)
  const annualCents = normalizeToAnnualCents(subscription.amountCents, subscription.billingCycle)

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={subscription.name}
      description={
        subscription.vendor
          ? `${subscription.vendor} · ${getCategoryLabel(subscription.category)}`
          : getCategoryLabel(subscription.category)
      }
      size="lg"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-elevated/50 p-4">
          <div className="flex items-center gap-3">
            <ServiceAvatar
              name={subscription.name}
              category={subscription.category}
              websiteUrl={subscription.websiteUrl}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-heading text-sm font-bold text-foreground">
                  {subscription.name}
                </span>
                <Badge
                  variant={
                    subscription.status === 'active'
                      ? 'success'
                      : subscription.status === 'trial'
                        ? 'warning'
                        : subscription.status === 'paused'
                          ? 'secondary'
                          : 'outline'
                  }
                >
                  {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                </Badge>
              </div>
              <p className="font-ui text-xs text-muted-foreground">
                {BILLING_CYCLE_LABELS[subscription.billingCycle]} · Monthly equiv:{' '}
                <span className="font-numeric font-semibold text-foreground">
                  {formatCurrencyFromCents(monthlyCents, subscription.currency)}/mo
                </span>
              </p>
              <p className="font-numeric text-[11px] text-muted-foreground">
                Annualized: {formatCurrencyFromCents(annualCents, subscription.currency)}/yr
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="font-numeric text-2xl font-bold text-foreground">
              {formatCurrencyFromCents(subscription.amountCents, subscription.currency)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {BILLING_CYCLE_LABELS[subscription.billingCycle]}
            </p>
          </div>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-3">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              Next Renewal
            </span>
            <p className="font-numeric mt-1 font-semibold text-foreground">
              {formatShortDate(subscription.nextBillingDate)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <span className="text-[11px] text-muted-foreground">Start Date</span>
            <p className="font-numeric mt-1 font-semibold text-foreground">
              {subscription.startedAt ? formatShortDate(subscription.startedAt) : 'Not recorded'}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <CreditCard className="h-3.5 w-3.5 text-primary" />
              Payment Method
            </span>
            <p className="font-ui mt-1 font-semibold text-foreground">
              {subscription.paymentMethod || 'Not specified'}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <span className="text-[11px] text-muted-foreground">Website</span>
            {subscription.websiteUrl ? (
              <a
                href={subscription.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-ui mt-1 inline-flex max-w-full items-center gap-1 truncate font-semibold text-primary hover:underline"
              >
                <span className="truncate">
                  {subscription.websiteUrl.replace(/^https?:\/\//, '')}
                </span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ) : (
              <p className="font-ui mt-1 font-semibold text-muted-foreground">Not linked</p>
            )}
          </div>
        </div>

        {subscription.notes && (
          <div className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Notes
            </p>
            <p className="font-ui mt-1 text-xs leading-relaxed text-foreground">
              {subscription.notes}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-heading inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
              <ShieldCheck className="h-4 w-4 text-success" />
              Subscription Value Engine
            </span>
            {evaluation ? (
              <Badge
                variant={
                  evaluation.classification === 'High Value' ||
                  evaluation.classification === 'Good Value'
                    ? 'success'
                    : evaluation.classification === 'Review Recommended'
                      ? 'warning'
                      : 'destructive'
                }
              >
                <span className="font-numeric font-bold">{evaluation.score}/100</span>
                <span>· {evaluation.classification}</span>
              </Badge>
            ) : (
              <Badge variant="outline">Not evaluated yet</Badge>
            )}
          </div>

          {evaluation ? (
            <div className="mt-3 space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {breakdown.map((factor) => (
                  <div
                    key={factor.label}
                    className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">{factor.label}</span>
                      <span className="font-numeric font-semibold text-foreground">
                        {factor.points}/{factor.maxPoints}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold capitalize text-foreground">
                      {factor.valueLabel}
                    </p>
                  </div>
                ))}
              </div>
              <p className="font-ui text-xs text-muted-foreground">{evaluation.rationale}</p>
              <p className={cn('text-xs font-medium text-foreground')}>
                Suggested action: {evaluation.suggestedAction}
              </p>
            </div>
          ) : (
            <p className="font-ui mt-2 text-xs text-muted-foreground">
              Edit this subscription or open Insights to evaluate usage frequency, importance,
              satisfaction, and affordability.
            </p>
          )}

          <p className="font-ui mt-3 flex items-center gap-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
            <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
            Tracking record only — cancel or update billing directly with your service provider.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {onDelete ? (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:border-destructive/40 hover:text-destructive"
              onClick={() => {
                onOpenChange(false)
                onDelete(subscription)
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onEdit(subscription)
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit subscription
              </Button>
            )}
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
