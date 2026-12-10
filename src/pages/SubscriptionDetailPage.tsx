import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Globe2,
  History,
  Info,
  PauseCircle,
  Pencil,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EmptyState, Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getEvidenceStatusBadge } from '@/features/import/providerAdapters'
import { MerchantPurchaseFlowModal, getPaymentVerificationSourceInfo } from '@/features/payments'
import { PriceHistorySection } from '@/features/price-intelligence'
import { SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  getCategoryLabel,
  INTEGRATION_STATE_LABELS,
  PAYMENT_INTEGRATION_LABELS,
  PAYMENT_STATUS_LABELS,
  ROUTES,
  STATUS_SOURCE_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  USAGE_FREQUENCY_LABELS,
  VERIFICATION_ERROR_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { gmailService, paymentService, subscriptionService } from '@/services'
import type {
  CreateSubscriptionInput,
  MerchantIntegrationRecord,
  PaymentMethodRecord,
  PaymentTransactionRecord,
  ServicePlanRecord,
  SubscriptionActivityLog,
  SubscriptionEvidenceRecord,
} from '@/types'
import {
  formatCurrencyFromCents,
  normalizeToAnnualCents,
  normalizeToMonthlyCents,
} from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'
import { sanitizeExternalHttpUrl } from '@/utils/validation'

export function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useNotifications()
  const {
    allSubscriptions,
    priceHistory,
    monthlyBudgetCents,
    isLoading,
    refresh,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()

  const [editOpen, setEditOpen] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [isCanceling, setIsCanceling] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [activityLogs, setActivityLogs] = useState<SubscriptionActivityLog[]>([])
  const [evidenceLogs, setEvidenceLogs] = useState<SubscriptionEvidenceRecord[]>([])
  const [subPayments, setSubPayments] = useState<PaymentTransactionRecord[]>([])
  const [availablePlans, setAvailablePlans] = useState<ServicePlanRecord[]>([])
  const [merchantIntegrations, setMerchantIntegrations] = useState<MerchantIntegrationRecord[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([])
  const [purchaseFlowOpen, setPurchaseFlowOpen] = useState(false)
  const [extrasLoading, setExtrasLoading] = useState(true)
  const [extrasError, setExtrasError] = useState<string | null>(null)
  const [switchingPlanId, setSwitchingPlanId] = useState<string | null>(null)
  const [isCheckingEvidence, setIsCheckingEvidence] = useState(false)

  const subscription = useMemo(
    () => allSubscriptions.find((item) => item.id === id) ?? null,
    [allSubscriptions, id],
  )

  const subHistory = useMemo(
    () => (subscription ? priceHistory.filter((h) => h.subscriptionId === subscription.id) : []),
    [priceHistory, subscription],
  )

  const currentPlanRecord = useMemo(() => {
    if (!subscription || availablePlans.length === 0) return null
    if (subscription.planId) {
      const byId = availablePlans.find((p) => p.id === subscription.planId)
      if (byId) return byId
    }
    if (subscription.planName) {
      const q = subscription.planName.toLowerCase()
      return availablePlans.find((p) => p.planName.toLowerCase() === q) ?? null
    }
    return null
  }, [availablePlans, subscription])

  const subscriptionId = subscription?.id
  const subscriptionServiceId = subscription?.serviceId

  const loadSubscriptionExtras = useCallback(async () => {
    if (!subscriptionId) return
    setExtrasLoading(true)
    setExtrasError(null)
    const [actRes, evRes, txRes, plansRes, intRes, methRes] = await Promise.all([
      paymentService.listActivityLogs(user?.id ?? null, subscriptionId),
      gmailService.listSubscriptionEvidence(user?.id ?? null, subscriptionId),
      paymentService.listTransactions(user?.id ?? null),
      subscriptionServiceId
        ? gmailService.listServicePlans(subscriptionServiceId)
        : Promise.resolve({ data: [] as ServicePlanRecord[], error: null }),
      paymentService.listMerchantIntegrations(),
      paymentService.listPaymentMethods(user?.id ?? null),
    ])

    setActivityLogs(actRes.data ?? [])
    setEvidenceLogs(evRes.data ?? [])
    setSubPayments(
      (txRes.data ?? []).filter((tx) => tx.subscriptionId === subscriptionId),
    )
    setAvailablePlans(plansRes.data ?? [])
    setMerchantIntegrations(intRes.data ?? [])
    setPaymentMethods(methRes.data ?? [])
    const firstErr = txRes.error?.message || plansRes.error?.message || actRes.error?.message || null
    setExtrasError(firstErr)
    setExtrasLoading(false)
  }, [subscriptionId, subscriptionServiceId, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadSubscriptionExtras()
    })
    return () => {
      active = false
    }
  }, [loadSubscriptionExtras])

  const handleCheckEvidence = async () => {
    if (!subscription) return
    setIsCheckingEvidence(true)
    const syncRes = await gmailService.runIntelligenceSync({
      subscriptionId: subscription.id,
      force: true,
    })
    setIsCheckingEvidence(false)
    if (syncRes.error) {
      notify({
        title: 'Intelligence sync issue',
        description: syncRes.error.message,
        variant: 'error',
      })
      return
    }
    const [actRes, evRes] = await Promise.all([
      paymentService.listActivityLogs(user?.id ?? null, subscription.id),
      gmailService.listSubscriptionEvidence(user?.id ?? null, subscription.id),
    ])
    setActivityLogs(actRes.data ?? [])
    setEvidenceLogs(evRes.data ?? [])
    void refresh()
    const summaryResult = syncRes.data?.statusesUpdated
      ? 'Status updated from latest verified evidence.'
      : 'Checked provider integration, payment history, and Gmail evidence cleanly.'
    notify({
      title: 'Intelligence check complete',
      description: summaryResult,
      variant: syncRes.data?.conflictsDetected ? 'warning' : 'success',
    })
  }

  const handleToggleArchive = async () => {
    if (!subscription) return
    const nextArchived = subscription.archivedAt ? null : new Date().toISOString()
    const res = await updateSubscription(subscription.id, { archivedAt: nextArchived })
    if (res.error) {
      notify({ title: 'Archive failed', description: res.error.message, variant: 'error' })
      return
    }
    await paymentService.appendActivityLog(
      user?.id ?? null,
      subscription.id,
      nextArchived ? 'archived' : 'restored',
      nextArchived ? 'Subscription archived' : 'Subscription restored from archive',
    )
    notify({
      title: nextArchived ? `${subscription.name} archived` : `${subscription.name} restored`,
      variant: 'success',
    })
  }

  const handleOpenReceipt = async () => {
    if (!subscription?.receiptStoragePath) return
    const res = await subscriptionService.getReceiptSignedUrl(subscription.receiptStoragePath)
    if (res.error || !res.data) {
      notify({ title: 'Receipt unavailable', description: res.error?.message, variant: 'error' })
      return
    }
    window.open(res.data, '_blank', 'noopener,noreferrer')
  }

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

  const handleConfirmCancel = async () => {
    if (!subscription) return
    setIsCanceling(true)
    const res = await updateSubscription(subscription.id, {
      status: 'canceled',
      canceledAt: new Date().toISOString(),
    })
    setIsCanceling(false)
    if (res.error) {
      notify({ title: 'Could not cancel', description: res.error.message, variant: 'error' })
      return
    }
    await paymentService.appendActivityLog(
      user?.id ?? null,
      subscription.id,
      'subscription_canceled',
      `Marked ${subscription.name} as cancelled`,
    )
    setCancelConfirmOpen(false)
    notify({ title: `${subscription.name} marked cancelled`, variant: 'info' })
    void loadSubscriptionExtras()
  }

  const handleTogglePause = async () => {
    if (!subscription) return
    const nextStatus = subscription.status === 'paused' ? 'active' : 'paused'
    const res = await updateSubscription(subscription.id, { status: nextStatus })
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    await paymentService.appendActivityLog(
      user?.id ?? null,
      subscription.id,
      nextStatus === 'paused' ? 'subscription_paused' : 'subscription_resumed',
      nextStatus === 'paused' ? 'Paused subscription tracking' : 'Resumed active tracking',
    )
    notify({
      title:
        nextStatus === 'paused'
          ? `${subscription.name} paused`
          : `${subscription.name} resumed`,
      variant: 'success',
    })
    void loadSubscriptionExtras()
  }

  const handleSwitchPlan = async (plan: ServicePlanRecord) => {
    if (!subscription) return
    setSwitchingPlanId(plan.id)
    const res = await updateSubscription(subscription.id, {
      planId: plan.id,
      planName: plan.planName,
      amountCents: plan.priceCents,
      currency: plan.currency,
      billingCycle: plan.billingCycle,
    })
    setSwitchingPlanId(null)
    if (res.error) {
      notify({ title: 'Could not update plan', description: res.error.message, variant: 'error' })
      return
    }
    await paymentService.appendActivityLog(
      user?.id ?? null,
      subscription.id,
      'plan_changed',
      `Switched tracked plan to ${plan.planName} (${formatCurrencyFromCents(plan.priceCents, plan.currency)})`,
    )
    notify({
      title: `Switched to ${plan.planName}`,
      description: 'Plan details and billing cadence updated in your ledger.',
      variant: 'success',
    })
    void loadSubscriptionExtras()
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
              Back to My Applications
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {(subscription.status === 'active' || subscription.status === 'paused') && (
              <Button type="button" variant="outline" size="sm" onClick={() => void handleTogglePause()}>
                {subscription.status === 'paused' ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </>
                )}
              </Button>
            )}
            {subscription.status !== 'canceled' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancelConfirmOpen(true)}
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Mark Cancelled</span>
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => void handleToggleArchive()}>
              {subscription.archivedAt ? (
                <>
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" />
                  <span>Archive</span>
                </>
              )}
            </Button>
            {subscription.receiptStoragePath && (
              <Button type="button" variant="outline" size="sm" onClick={() => void handleOpenReceipt()}>
                <FileText className="h-3.5 w-3.5" />
                <span>View Receipt</span>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link
                to={
                  subscription.serviceId
                    ? `${ROUTES.plans}?tab=compare&service=${subscription.serviceId}`
                    : ROUTES.plans
                }
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Compare Plans</span>
              </Link>
            </Button>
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
                  logoUrl={subscription.logoUrl}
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
                            : subscription.status === 'payment_failed'
                              ? 'destructive'
                              : 'secondary'
                      }
                    >
                      {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                    </Badge>
                    {subscription.statusSource && (
                      <Badge variant="outline">
                        {STATUS_SOURCE_LABELS[subscription.statusSource]}
                      </Badge>
                    )}
                    <Badge variant="outline">
                      {PAYMENT_INTEGRATION_LABELS[subscription.paymentIntegrationStatus]}
                    </Badge>
                    <Badge variant={getEvidenceStatusBadge(subscription.evidenceStatus).variant}>
                      {getEvidenceStatusBadge(subscription.evidenceStatus).label}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1">
                    {subscription.planName ? `${subscription.planName} · ` : ''}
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
            {(() => {
              const daysLeft = daysUntilDate(subscription.nextBillingDate)
              return (
                <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-border bg-background/60 p-3">
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      Next Renewal
                    </span>
                    <p className="font-numeric mt-1 font-semibold text-foreground">
                      {formatShortDate(subscription.nextBillingDate)}
                      {daysLeft !== null && (
                        <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                          ({daysLeft === 0 ? 'today' : daysLeft > 0 ? `in ${daysLeft}d` : `${Math.abs(daysLeft)}d ago`})
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      Auto-renew: {subscription.autoRenew ? 'Enabled' : 'Disabled'} · Reminder:{' '}
                      {subscription.reminderDaysBefore}d before
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-background/60 p-3">
                    <span className="text-[11px] text-muted-foreground">
                      {subscription.status === 'trial' && subscription.trialEndsAt
                        ? 'Trial End Date'
                        : 'Start Date'}
                    </span>
                    <p className="font-numeric mt-1 font-semibold text-foreground">
                      {subscription.status === 'trial' && subscription.trialEndsAt
                        ? formatShortDate(subscription.trialEndsAt)
                        : subscription.startedAt
                          ? formatShortDate(subscription.startedAt)
                          : 'Not recorded'}
                    </p>
                    {subscription.status === 'trial' && (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {subscription.trialConvertsToPaid
                          ? 'Converts to paid plan'
                          : 'Ends without auto-conversion'}
                      </p>
                    )}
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
              )
            })()}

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

        {extrasError && (
          <Card className="border-destructive/35 bg-destructive/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
              <span className="text-destructive">{extrasError}</span>
              <Button size="sm" variant="outline" onClick={() => void loadSubscriptionExtras()}>
                Retry Load
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Plan Details & Available Regional Plans */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Globe2 className="h-4 w-4 text-primary" />
                Plan Details &amp; Available Plans
              </CardTitle>
              <CardDescription>
                Current tier metadata alongside regional plans available for {subscription.name}.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link
                to={
                  subscription.serviceId
                    ? `${ROUTES.plans}?tab=compare&service=${subscription.serviceId}`
                    : ROUTES.plans
                }
              >
                Open Plan Comparison
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Current Tracked Plan
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    {subscription.planName || `${BILLING_CYCLE_LABELS[subscription.billingCycle]} Tier`}
                  </p>
                  {currentPlanRecord?.planDescription && (
                    <p className="mt-0.5 text-muted-foreground">{currentPlanRecord.planDescription}</p>
                  )}
                </div>
                <span className="font-numeric text-sm font-bold text-foreground">
                  {formatCurrencyFromCents(subscription.amountCents, subscription.currency)} /{' '}
                  {BILLING_CYCLE_LABELS[subscription.billingCycle]}
                </span>
              </div>
              {currentPlanRecord && currentPlanRecord.features.length > 0 && (
                <ul className="mt-2.5 grid gap-1 sm:grid-cols-2">
                  {currentPlanRecord.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-1.5 text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {extrasLoading ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-xl border border-border bg-surface-elevated/40"
                  />
                ))}
              </div>
            ) : availablePlans.length === 0 ? (
              <p className="text-muted-foreground">
                No regional catalogue plans are linked to this custom record yet. You can explore and
                compare verified regional pricing in{' '}
                <Link to={ROUTES.plans} className="font-medium text-primary hover:underline">
                  Subscription Plans
                </Link>
                .
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {availablePlans.map((plan) => {
                  const isCurrent =
                    currentPlanRecord?.id === plan.id ||
                    (subscription.planName?.toLowerCase() === plan.planName.toLowerCase() &&
                      subscription.currency === plan.currency)
                  return (
                    <div
                      key={plan.id}
                      className={cn(
                        'flex flex-col justify-between gap-2.5 rounded-xl border p-3.5',
                        isCurrent
                          ? 'border-primary/60 bg-primary/5'
                          : 'border-border bg-surface-elevated/40',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">{plan.planName}</span>
                            <Badge variant="outline" className="text-[10px]">
                              {plan.regionCode}
                            </Badge>
                            {isCurrent && <Badge variant="success">Current</Badge>}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {BILLING_CYCLE_LABELS[plan.billingCycle]} · Source: {plan.sourceLabel}
                          </p>
                        </div>
                        <span className="font-numeric font-bold text-foreground">
                          {plan.pricingUnavailable
                            ? 'Unavailable'
                            : formatCurrencyFromCents(plan.priceCents, plan.currency)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <a
                          href={plan.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                        >
                          <span>Official Plan URL</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {!isCurrent && !plan.pricingUnavailable && (
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={switchingPlanId === plan.id}
                            onClick={() => void handleSwitchPlan(plan)}
                          >
                            Switch Tracked Plan
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subscription Payment History */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Wallet className="h-4 w-4 text-primary" />
                Payment History
              </CardTitle>
              <CardDescription>
                Verified Razorpay transactions and manually recorded payments for {subscription.name}.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setPurchaseFlowOpen(true)}>
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Purchase / Renew</span>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.payments}>Open Payments</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {extrasLoading ? (
              <div className="h-16 animate-pulse rounded-xl border border-border bg-surface-elevated/40" />
            ) : subPayments.length === 0 ? (
              <p className="text-muted-foreground">
                No payment records logged yet for {subscription.name}. Open{' '}
                <Link to={ROUTES.payments} className="font-medium text-primary hover:underline">
                  Payments
                </Link>{' '}
                to pay via Razorpay Sandbox or record an external billing confirmation.
              </p>
            ) : (
              subPayments.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface-elevated/40 px-3 py-2.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          tx.status === 'successful' || tx.status === 'completed'
                            ? 'success'
                            : tx.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {PAYMENT_STATUS_LABELS[tx.status] ?? tx.status}
                      </Badge>
                      {(() => {
                        const src = getPaymentVerificationSourceInfo(tx.verificationSource)
                        return <Badge variant={src.badgeVariant}>{src.label}</Badge>
                      })()}
                      {tx.paymentMethodSnapshot && (
                        <span className="text-muted-foreground">{tx.paymentMethodSnapshot}</span>
                      )}
                    </div>
                    <p className="font-numeric text-[11px] text-muted-foreground">
                      {tx.paidAt
                        ? `Paid ${formatShortDate(tx.paidAt)}`
                        : tx.dueDate
                          ? `Due ${formatShortDate(tx.dueDate)}`
                          : formatShortDate(tx.createdAt)}
                      {tx.providerPaymentId ? ` · Ref: ${tx.providerPaymentId}` : ''}
                      {tx.failureReason ? ` · ${tx.failureReason}` : ''}
                    </p>
                  </div>
                  <span className="font-numeric text-sm font-semibold text-foreground">
                    {formatCurrencyFromCents(tx.amountCents, tx.currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Price Change Intelligence Section */}
        <PriceHistorySection subscription={subscription} entries={subHistory} />

        {/* Gmail & Provider Evidence Verification */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Gmail &amp; Provider Verification Evidence
              </CardTitle>
              <CardDescription>
                Shows whether status is confirmed via Gmail receipts, authorized Sandbox checkout, or requires manual/external tracking.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isCheckingEvidence}
              onClick={() => void handleCheckEvidence()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Run Intelligence Check</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Integration State
                </span>
                <span className="mt-1 block font-semibold text-foreground">
                  {subscription.integrationState
                    ? INTEGRATION_STATE_LABELS[subscription.integrationState]
                    : 'Manual tracking only'}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Verification Source &amp; Confidence
                </span>
                <span className="mt-1 block font-semibold text-foreground">
                  {subscription.statusSource
                    ? STATUS_SOURCE_LABELS[subscription.statusSource]
                    : 'Manually entered'}{' '}
                  ({subscription.verificationConfidenceScore ?? 40}%)
                </span>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Last / Next Verification
                </span>
                <span className="font-numeric mt-1 block font-semibold text-foreground">
                  {subscription.lastEvidenceCheckedAt
                    ? formatShortDate(subscription.lastEvidenceCheckedAt)
                    : 'Not checked'}{' '}
                  ·{' '}
                  {subscription.nextVerificationAt
                    ? formatShortDate(subscription.nextVerificationAt)
                    : 'Scheduled'}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Evidence Reference
                </span>
                <span className="font-mono mt-1 block truncate font-medium text-foreground">
                  {subscription.verificationEvidenceRef || 'None recorded'}
                </span>
              </div>
            </div>

            {(subscription.verificationErrorCode || subscription.statusConflictSummary) && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-foreground">
                <p className="font-semibold">
                  {subscription.verificationErrorCode
                    ? VERIFICATION_ERROR_LABELS[subscription.verificationErrorCode]
                    : 'Status conflict notice'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {subscription.statusConflictSummary || subscription.verificationErrorMessage}
                </p>
              </div>
            )}

            {evidenceLogs.length === 0 ? (
              <p className="text-muted-foreground">
                No evidence checks recorded yet. Click Re-check Evidence to scan connected Gmail receipts or provider status.
              </p>
            ) : (
              evidenceLogs.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface-elevated/40 px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-foreground">{ev.evidenceSummary}</p>
                    {ev.senderEmail && (
                      <p className="text-[11px] text-muted-foreground">
                        From {ev.senderEmail}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary">{ev.confidence} confidence</Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {formatShortDate(ev.observedAt)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Activity Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <History className="h-4 w-4 text-primary" />
              Activity &amp; Billing Audit Log
            </CardTitle>
            <CardDescription>
              Chronological events across Gmail discovery, manual edits, and verified payments.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {activityLogs.length === 0 ? (
              <p className="text-muted-foreground">No recorded activity events yet.</p>
            ) : (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface-elevated/40 px-3 py-2"
                >
                  <span className="font-medium text-foreground">{log.summary}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {formatShortDate(log.createdAt)} · {log.source}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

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
          open={cancelConfirmOpen}
          onOpenChange={setCancelConfirmOpen}
          title={`Mark ${subscription.name} as cancelled?`}
          description="Stops counting this subscription in active monthly and annual spend totals while preserving historical records."
          size="sm"
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCancelConfirmOpen(false)}>
                Keep Active
              </Button>
              <Button
                variant="destructive"
                size="sm"
                isLoading={isCanceling}
                onClick={() => void handleConfirmCancel()}
              >
                Confirm Cancellation
              </Button>
            </div>
          }
        >
          <p className="font-ui text-xs text-muted-foreground">
            Subpilot never cancels billing with external vendors automatically. Cancel directly on{' '}
            {safeWebsiteUrl ? (
              <a
                href={safeWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                the official merchant portal
              </a>
            ) : (
              'the merchant billing portal'
            )}{' '}
            as well.
          </p>
        </Modal>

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
        <MerchantPurchaseFlowModal
          open={purchaseFlowOpen}
          onOpenChange={setPurchaseFlowOpen}
          userId={user?.id ?? null}
          subscription={subscription}
          availablePlans={availablePlans}
          merchantIntegration={
            subscription.serviceId
              ? merchantIntegrations.find((m) => m.serviceId === subscription.serviceId) ?? null
              : null
          }
          paymentMethods={paymentMethods}
          userEmail={user?.email ?? undefined}
          onCompleted={() => void loadSubscriptionExtras()}
        />
      </div>
    </AppLayout>
  )
}
