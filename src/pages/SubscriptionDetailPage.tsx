import {
  ArrowLeft,
  Calendar,
  CreditCard,
  ExternalLink,
  Info,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EmptyState, Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PriceHistorySection } from '@/features/price-intelligence'
import { SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  getCategoryLabel,
  ROUTES,
  SUBSCRIPTION_STATUS_LABELS,
  USAGE_FREQUENCY_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { CreateSubscriptionInput } from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { formatShortDate } from '@/utils/date'
import { sanitizeExternalHttpUrl } from '@/utils/validation'

export function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { notify } = useNotifications()
  const {
    allSubscriptions,
    priceHistory,
    monthlyBudgetCents,
    isLoading,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const subscription = useMemo(
    () => allSubscriptions.find((item) => item.id === id) ?? null,
    [allSubscriptions, id],
  )

  const subHistory = useMemo(
    () => (subscription ? priceHistory.filter((h) => h.subscriptionId === subscription.id) : []),
    [priceHistory, subscription],
  )

  const handleSaveEdit = async (input: CreateSubscriptionInput): Promise<boolean> => {
    if (!subscription) return false
    const res = await updateSubscription(subscription.id, input)
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return false
    }
    notify({ title: `${input.name} updated`, variant: 'success' })
    setEditOpen(false)
    return true
  }

  const handleConfirmDelete = async () => {
    if (!subscription) return
    setIsDeleting(true)
    const res = await deleteSubscription(subscription.id)
    setIsDeleting(false)
    if (res.error) {
      notify({ title: 'Delete failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${subscription.name} deleted`, variant: 'info' })
    navigate(ROUTES.subscriptions)
  }

  if (!isLoading && !subscription) {
    return (
      <AppLayout
        title="Subscription Details"
        subtitle="Inspect cost breakdown, Value Engine score, and historical pricing changes."
        backgroundVariant="subscriptions"
      >
        <EmptyState
          icon={CreditCard}
          scriptAccent="not found"
          title="Subscription record not found"
          description="This subscription may have been deleted or belongs to another workspace."
          action={
            <Button asChild size="sm">
              <Link to={ROUTES.subscriptions}>Back to Subscriptions</Link>
            </Button>
          }
          className="py-12"
        />
      </AppLayout>
    )
  }

  if (!subscription) {
    return (
      <AppLayout
        title="Subscription Details"
        subtitle="Loading subscription details..."
        backgroundVariant="subscriptions"
      >
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading subscription details...
        </div>
      </AppLayout>
    )
  }

  const safeWebsiteUrl = sanitizeExternalHttpUrl(subscription.websiteUrl)
  const monthlyCents = normalizeToMonthlyCents(subscription.amountCents, subscription.billingCycle)
  const annualCents = normalizeToAnnualCents(subscription.amountCents, subscription.billingCycle)
  const evaluation = subscription.evaluation

  return (
    <AppLayout
      title={subscription.name}
      subtitle="Subscription ledger record, Value Engine evaluation, and price change history."
      backgroundVariant="subscriptions"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to={ROUTES.subscriptions}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Subscriptions
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit Price &amp; Details
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive hover:border-destructive/40 hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>

        {/* Hero Summary Card */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <ServiceAvatar
                  name={subscription.name}
                  category={subscription.category}
                  websiteUrl={subscription.websiteUrl}
                  size="lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{subscription.name}</CardTitle>
                    <Badge
                      variant={
                        subscription.status === 'active'
                          ? 'success'
                          : subscription.status === 'trial'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1">
                    {subscription.vendor ? `${subscription.vendor} · ` : ''}
                    {getCategoryLabel(subscription.category)} ·{' '}
                    {BILLING_CYCLE_LABELS[subscription.billingCycle]}
                  </CardDescription>
                </div>
              </div>

              <div className="text-right">
                <p className="font-numeric text-3xl font-bold text-foreground">
                  {formatCurrencyFromCents(subscription.amountCents, subscription.currency)}
                </p>
                <p className="font-numeric text-xs text-muted-foreground">
                  {formatCurrencyFromCents(monthlyCents, subscription.currency)}/mo ·{' '}
                  {formatCurrencyFromCents(annualCents, subscription.currency)}/yr
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  Next Renewal
                </span>
                <p className="font-numeric mt-1 font-semibold text-foreground">
                  {formatShortDate(subscription.nextBillingDate)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <span className="text-[11px] text-muted-foreground">Start Date</span>
                <p className="font-numeric mt-1 font-semibold text-foreground">
                  {subscription.startedAt ? formatShortDate(subscription.startedAt) : 'Not recorded'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <CreditCard className="h-3.5 w-3.5 text-primary" />
                  Payment Method
                </span>
                <p className="font-ui mt-1 font-semibold text-foreground">
                  {subscription.paymentMethod || 'Not specified'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <span className="text-[11px] text-muted-foreground">Website</span>
                {safeWebsiteUrl ? (
                  <a
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-ui mt-1 inline-flex max-w-full items-center gap-1 truncate font-semibold text-primary hover:underline"
                  >
                    <span className="truncate">
                      {safeWebsiteUrl.replace(/^https?:\/\//, '')}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <p className="font-ui mt-1 font-semibold text-muted-foreground">Not linked</p>
                )}
              </div>
            </div>

            {subscription.notes && (
              <div className="mt-4 rounded-xl border border-border bg-background/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Notes
                </p>
                <p className="font-ui mt-1 text-xs leading-relaxed text-foreground">
                  {subscription.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Price Change Intelligence Section */}
        <PriceHistorySection subscription={subscription} entries={subHistory} />

        {/* Value Engine Evaluation Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ShieldCheck className="h-4 w-4 text-success" />
              Subscription Value Engine
            </CardTitle>
            {evaluation ? (
              <Badge
                variant={
                  evaluation.classification === 'High Value' ||
                  evaluation.classification === 'Good Value'
                    ? 'success'
                    : evaluation.classification === 'Review'
                      ? 'warning'
                      : 'destructive'
                }
              >
                <span className="font-numeric font-bold">{evaluation.score}/100</span>
                <span>· {evaluation.classification}</span>
              </Badge>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.valueEngine}>Score in Value Engine</Link>
              </Button>
            )}
          </CardHeader>
          {evaluation && (
            <CardContent className="space-y-3 text-xs">
              <p className="text-muted-foreground">
                Usage:{' '}
                <strong className="text-foreground">
                  {USAGE_FREQUENCY_LABELS[evaluation.usageFrequency]}
                </strong>{' '}
                · {evaluation.rationale}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {evaluation.breakdown.map((factor) => (
                  <div
                    key={factor.key}
                    className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">{factor.label}</span>
                      <span className="font-numeric font-semibold text-foreground">
                        {factor.normalizedScore}/100
                      </span>
                    </div>
                    <p className={cn('mt-0.5 font-semibold text-foreground')}>
                      {factor.valueLabel}
                    </p>
                  </div>
                ))}
              </div>
              <p className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Info className="h-3.5 w-3.5 text-primary" />
                User-evaluated score only — edit anytime in the Value Engine.
              </p>
            </CardContent>
          )}
        </Card>

        {editOpen && (
          <SubscriptionFormModal
            open={editOpen}
            onOpenChange={setEditOpen}
            initialValue={subscription}
            defaultCurrency={subscription.currency}
            monthlyBudgetCents={monthlyBudgetCents}
            onSubmit={handleSaveEdit}
          />
        )}

        <Modal
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={`Delete ${subscription.name}?`}
          description="Permanently removes this subscription and its historical price log from Subpilot."
          size="sm"
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                isLoading={isDeleting}
                onClick={() => void handleConfirmDelete()}
              >
                Delete subscription
              </Button>
            </div>
          }
        >
          <p className="font-ui text-xs text-muted-foreground">
            This removes your tracking record only and does not cancel external billing.
          </p>
        </Modal>
      </div>
    </AppLayout>
  )
}
