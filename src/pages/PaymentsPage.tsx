import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  History,
  Layers,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  DropdownSelect,
  EmptyState,
  FormField,
  Modal,
  SectionAmbientGlow,
  ServiceAvatar,
  StatCard,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  buildCheckoutIdempotencyKey,
  deriveNextBillingDateAfterPayment,
  getPaymentAdapter,
} from '@/features/payments/adapters'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  PAYMENT_STATUS_LABELS,
  ROUTES,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService, paymentService } from '@/services'
import type {
  PaymentMethodRecord,
  PaymentMethodType,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  SelectOption,
  Subscription,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

type PaymentsTab = 'queue' | 'completed' | 'failed' | 'history' | 'methods'
type HistoryStatusFilter =
  | 'all'
  | 'pending'
  | 'processing'
  | 'successful'
  | 'failed'
  | 'cancelled'
  | 'refunded'

const HISTORY_FILTER_OPTIONS: readonly { value: HistoryStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
  { value: 'successful', label: 'Successful' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
]

function getStatusBadgeVariant(status: PaymentTransactionStatus) {
  if (status === 'successful' || status === 'completed') return 'success' as const
  if (status === 'failed') return 'destructive' as const
  if (status === 'pending') return 'warning' as const
  if (status === 'processing') return 'default' as const
  return 'secondary' as const
}

interface RazorpayCheckoutResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
}

const METHOD_TYPE_OPTIONS: readonly SelectOption<PaymentMethodType>[] = [
  { value: 'upi', label: 'UPI (Masked Handle)' },
  { value: 'card', label: 'Credit / Debit Card (Last 4 only)' },
  { value: 'netbanking', label: 'NetBanking' },
  { value: 'wallet', label: 'Digital Wallet' },
]

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve(true)
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(Boolean((window as RazorpayWindow).Razorpay))
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export function PaymentsPage() {
  const { user } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, allSubscriptions, updateSubscription } = useSubscriptions()
  const [defaultCurrency, setDefaultCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [userTimezone, setUserTimezone] = useState<string>('UTC')

  const [activeTab, setActiveTab] = useState<PaymentsTab>('queue')
  const [methods, setMethods] = useState<PaymentMethodRecord[]>([])
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([])
  const [razorpayStatus, setRazorpayStatus] = useState<{
    configured: boolean
    sandboxMode: boolean
  }>({ configured: false, sandboxMode: false })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busySubId, setBusySubId] = useState<string | null>(null)
  const [historyFilter, setHistoryFilter] = useState<HistoryStatusFilter>('all')
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransactionRecord | null>(null)

  // Explicit checkout authorization modal before initiating Razorpay order
  const [checkoutConfirmSub, setCheckoutConfirmSub] = useState<Subscription | null>(null)
  const [checkoutMandateChecked, setCheckoutMandateChecked] = useState(false)
  const [checkoutSelectedMethodId, setCheckoutSelectedMethodId] = useState<string>('')

  // Import from already-imported workspace apps modal
  const [workspaceImportOpen, setWorkspaceImportOpen] = useState(false)
  const [workspaceImportQuery, setWorkspaceImportQuery] = useState('')
  const [workspaceImportBusyId, setWorkspaceImportBusyId] = useState<string | null>(null)
  const [highlightedSubId, setHighlightedSubId] = useState<string | null>(null)

  // Manual payment confirmation modal
  const [manualModalSub, setManualModalSub] = useState<Subscription | null>(null)
  const [manualOutcome, setManualOutcome] = useState<'successful' | 'failed'>('successful')
  const [manualNotes, setManualNotes] = useState('')
  const [isSavingManual, setIsSavingManual] = useState(false)

  // Add payment method form
  const [methodLabel, setMethodLabel] = useState('')
  const [methodType, setMethodType] = useState<PaymentMethodType>('upi')
  const [brand, setBrand] = useState('')
  const [last4, setLast4] = useState('')
  const [upiMasked, setUpiMasked] = useState('')
  const [mandateSupported, setMandateSupported] = useState(true)
  const [isDefaultMethod, setIsDefaultMethod] = useState(false)
  const [isAddingMethod, setIsAddingMethod] = useState(false)

  const loadData = useCallback(async () => {
    setLoadError(null)
    const [mRes, tRes, rRes, pRes] = await Promise.all([
      paymentService.listPaymentMethods(user?.id ?? null),
      paymentService.listTransactions(user?.id ?? null),
      paymentService.checkRazorpayAvailability(),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
    ])
    setMethods(mRes.data ?? [])
    setTransactions(tRes.data ?? [])
    if (rRes.data) {
      setRazorpayStatus({
        configured: rRes.data.configured,
        sandboxMode: rRes.data.sandboxMode,
      })
    }
    if (pRes.data?.defaultCurrency) setDefaultCurrency(pRes.data.defaultCurrency)
    if (pRes.data?.timezone) setUserTimezone(pRes.data.timezone)
    setLoadError(tRes.error?.message || mRes.error?.message || null)
    setIsLoading(false)
  }, [user?.email, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadData()
    })
    return () => {
      active = false
    }
  }, [loadData])

  const subNameMap = useMemo(
    () => new Map(allSubscriptions.map((s) => [s.id, s.name])),
    [allSubscriptions],
  )

  const workspaceImportOptions = useMemo(() => {
    const q = workspaceImportQuery.trim().toLowerCase()
    return allSubscriptions
      .filter((sub) => {
        if (!q) return true
        return `${sub.name} ${sub.vendor ?? ''} ${sub.planName ?? ''} ${sub.category}`
          .toLowerCase()
          .includes(q)
      })
      .map((sub) => {
        const inQueue =
          !sub.archivedAt &&
          (sub.status === 'active' || sub.status === 'trial' || sub.status === 'payment_failed')
        return {
          sub,
          inQueue,
          adapter: getPaymentAdapter(sub.paymentIntegrationStatus).describe(sub),
        }
      })
      .sort((a, b) => Number(a.inQueue) - Number(b.inQueue) || a.sub.name.localeCompare(b.sub.name))
  }, [allSubscriptions, workspaceImportQuery])

  const openWorkspaceImportModal = () => {
    setWorkspaceImportQuery('')
    setWorkspaceImportOpen(true)
  }

  const handleImportWorkspaceAppToPayments = async (sub: Subscription, inQueue: boolean) => {
    if (!inQueue) {
      setWorkspaceImportBusyId(sub.id)
      const res = await updateSubscription(sub.id, {
        status: 'active',
        archivedAt: null,
      })
      setWorkspaceImportBusyId(null)
      if (res.error) {
        notify({
          title: 'Could not import to Payments',
          description: res.error.message,
          variant: 'error',
        })
        return
      }
      notify({
        title: `${sub.name} imported to Payments`,
        description: 'Added from your workspace into the active billing queue.',
        variant: 'success',
      })
    } else {
      notify({
        title: `${sub.name} selected`,
        description: 'Ready for checkout or manual payment recording below.',
        variant: 'info',
      })
    }
    setHighlightedSubId(sub.id)
    setActiveTab('queue')
    setWorkspaceImportOpen(false)
  }

  const actionableSubscriptions = useMemo(() => {
    return subscriptions
      .filter(
        (s) =>
          !s.archivedAt &&
          (s.status === 'active' || s.status === 'trial' || s.status === 'payment_failed'),
      )
      .map((sub) => ({
        sub,
        daysUntil: daysUntilDate(sub.nextBillingDate, userTimezone) ?? 999,
        adapter: getPaymentAdapter(sub.paymentIntegrationStatus).describe(sub),
      }))
      .sort((a, b) => a.daysUntil - b.daysUntil)
  }, [subscriptions, userTimezone])

  const failedSubscriptions = useMemo(
    () => actionableSubscriptions.filter((item) => item.sub.status === 'payment_failed'),
    [actionableSubscriptions],
  )

  const dueCount = actionableSubscriptions.filter((i) => i.daysUntil <= 3).length
  const upcomingCount = actionableSubscriptions.filter(
    (i) => i.daysUntil > 3 && i.daysUntil <= 14,
  ).length
  const completedTransactions = useMemo(
    () =>
      transactions.filter((t) => t.status === 'successful' || t.status === 'completed'),
    [transactions],
  )
  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return transactions
    if (historyFilter === 'successful') {
      return transactions.filter((t) => t.status === 'successful' || t.status === 'completed')
    }
    return transactions.filter((t) => t.status === historyFilter)
  }, [historyFilter, transactions])
  const completedTxCount = completedTransactions.length

  const dueSumCents = actionableSubscriptions
    .filter((i) => i.daysUntil <= 7 && i.sub.currency === defaultCurrency)
    .reduce((sum, i) => sum + i.sub.amountCents, 0)

  const openCheckoutAuthorization = (sub: Subscription) => {
    const defaultMethod = methods.find((m) => m.isDefault) ?? methods[0]
    setCheckoutSelectedMethodId(defaultMethod?.id ?? '')
    setCheckoutMandateChecked(false)
    setCheckoutConfirmSub(sub)
  }

  const handleRazorpayCheckout = async (sub: Subscription, selectedMethodId?: string) => {
    setBusySubId(sub.id)
    const selectedMethod = methods.find((m) => m.id === selectedMethodId)
    const snapshot = selectedMethod
      ? `${selectedMethod.label}${selectedMethod.last4 ? ` •••• ${selectedMethod.last4}` : selectedMethod.upiHandleMasked ? ` (${selectedMethod.upiHandleMasked})` : ''}`
      : undefined
    const idempotencyKey = buildCheckoutIdempotencyKey(sub.id, sub.nextBillingDate)
    const orderRes = await paymentService.createRazorpayOrder(sub.id, idempotencyKey, {
      mandateAuthorized: true,
      paymentMethodId: selectedMethod?.id,
      paymentMethodSnapshot: snapshot,
    })

    if (orderRes.error || !orderRes.data) {
      setBusySubId(null)
      notify({
        title:
          orderRes.error?.code === 'RAZORPAY_NOT_CONFIGURED'
            ? 'Razorpay Sandbox Credentials Required'
            : 'Checkout Unavailable',
        description:
          orderRes.error?.message ||
          'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Supabase secrets.',
        variant: 'warning',
      })
      return
    }

    const loaded = await loadRazorpayCheckoutScript()
    const RazorpayCtor = (window as RazorpayWindow).Razorpay
    if (!loaded || !RazorpayCtor) {
      setBusySubId(null)
      notify({
        title: 'Checkout script blocked',
        description: 'Could not load Razorpay Checkout JS SDK.',
        variant: 'error',
      })
      return
    }

    const orderData = orderRes.data
    const rzp = new RazorpayCtor({
      key: orderData.keyId,
      amount: orderData.amountCents,
      currency: orderData.currency,
      name: 'Subpilot',
      description: `${sub.name}${sub.planName ? ` (${sub.planName})` : ''} renewal`,
      order_id: orderData.orderId,
      handler: async (response: RazorpayCheckoutResponse) => {
        const verifyRes = await paymentService.verifyRazorpayPayment({
          transactionId: orderData.transactionId,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        })
        setBusySubId(null)
        if (verifyRes.error) {
          notify({
            title: 'Payment verification failed',
            description: verifyRes.error.message,
            variant: 'error',
          })
          return
        }
        const nextDate = deriveNextBillingDateAfterPayment(sub.nextBillingDate, sub.billingCycle)
        await updateSubscription(sub.id, { status: 'active', nextBillingDate: nextDate })
        notify({
          title: `Payment verified for ${sub.name}`,
          description: `Next renewal updated to ${formatShortDate(nextDate)}.`,
          variant: 'success',
        })
        void loadData()
      },
      modal: {
        ondismiss: () => {
          void paymentService.cancelRazorpayOrder(orderData.transactionId)
          setBusySubId(null)
          void loadData()
        },
      },
      theme: { color: '#7C3AED' },
    })
    rzp.open()
  }

  const openManualModal = (sub: Subscription, outcome: 'successful' | 'failed') => {
    setManualModalSub(sub)
    setManualOutcome(outcome)
    setManualNotes('')
  }

  const handleSaveManualRecord = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualModalSub) return
    setIsSavingManual(true)

    const adapter = getPaymentAdapter(manualModalSub.paymentIntegrationStatus).describe(
      manualModalSub,
    )
    const txRes = await paymentService.recordManualPayment(user?.id ?? null, {
      subscriptionId: manualModalSub.id,
      subscriptionName: manualModalSub.name,
      amountCents: manualModalSub.amountCents,
      currency: manualModalSub.currency,
      dueDate: manualModalSub.nextBillingDate,
      status: manualOutcome,
      notes: manualNotes,
      externalPortalUrl: adapter.officialPortalUrl,
    })

    if (txRes.error) {
      setIsSavingManual(false)
      notify({ title: 'Could not record payment', description: txRes.error.message, variant: 'error' })
      return
    }

    if (manualOutcome === 'successful') {
      const nextDate = deriveNextBillingDateAfterPayment(
        manualModalSub.nextBillingDate,
        manualModalSub.billingCycle,
      )
      await updateSubscription(manualModalSub.id, {
        status: 'active',
        nextBillingDate: nextDate,
      })
    } else {
      await updateSubscription(manualModalSub.id, { status: 'payment_failed' })
    }

    setIsSavingManual(false)
    setManualModalSub(null)
    notify({
      title:
        manualOutcome === 'successful'
          ? `Recorded manual payment for ${manualModalSub.name}`
          : `Marked ${manualModalSub.name} payment failed`,
      variant: manualOutcome === 'successful' ? 'success' : 'warning',
    })
    void loadData()
  }

  const handleAddMethod = async (e: FormEvent) => {
    e.preventDefault()
    if (!methodLabel.trim()) return
    setIsAddingMethod(true)
    const res = await paymentService.addPaymentMethod(user?.id ?? null, {
      label: methodLabel.trim(),
      methodType,
      brand: brand.trim() || null,
      last4: methodType === 'card' ? last4 : null,
      upiHandleMasked: methodType === 'upi' ? upiMasked.trim() : null,
      mandateSupported,
      isDefault: isDefaultMethod,
    })
    setIsAddingMethod(false)
    if (res.error) {
      notify({ title: 'Unable to add method', description: res.error.message, variant: 'error' })
      return
    }
    setMethodLabel('')
    setBrand('')
    setLast4('')
    setUpiMasked('')
    setMandateSupported(true)
    setIsDefaultMethod(false)
    notify({ title: 'Payment method metadata saved', variant: 'success' })
    void loadData()
  }

  const handleDeleteMethod = async (id: string) => {
    const res = await paymentService.deletePaymentMethod(id)
    if (res.error) {
      notify({ title: 'Delete failed', description: res.error.message, variant: 'error' })
      return
    }
    setMethods((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <AppLayout
      title="Payments"
      subtitle="Manage due renewals, payment failures, official billing portals, and Razorpay Sandbox checkout with honest verification."
    >
      <div className="relative space-y-6">
        <SectionAmbientGlow tone="dual" />

        {/* Summary KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Due Within 7 Days"
            value={formatCurrencyFromCents(dueSumCents, defaultCurrency)}
            description={`${dueCount} urgent (<= 3d)`}
            icon={Wallet}
          />
          <StatCard
            label="Upcoming (4–14d)"
            value={String(upcomingCount)}
            description="Scheduled renewals"
            icon={CreditCard}
          />
          <StatCard
            label="Payment Failures"
            value={String(failedSubscriptions.length)}
            description="Action required to avoid interruption"
            icon={ShieldAlert}
            trend={
              failedSubscriptions.length > 0
                ? { label: 'Needs attention', tone: 'negative' }
                : undefined
            }
          />
          <StatCard
            label="Recorded & Verified"
            value={String(completedTxCount)}
            description={
              razorpayStatus.configured
                ? razorpayStatus.sandboxMode
                  ? 'Razorpay Sandbox active'
                  : 'Razorpay active'
                : 'Manual & external tracking active'
            }
            icon={ShieldCheck}
          />
        </div>

        {/* Honest Capability Banner */}
        <div className="rounded-xl border border-border bg-surface-elevated/70 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            Payment Transparency &amp; Security Policy
          </p>
          <p className="mt-1 leading-relaxed">
            Services marked <strong className="text-foreground">Direct Sandbox Checkout</strong> initiate server-verified Razorpay Sandbox orders (UPI AutoPay / e-Mandate / Card / NetBanking) after explicit authorization when{' '}
            <code className="text-foreground">RAZORPAY_KEY_ID</code> and{' '}
            <code className="text-foreground">RAZORPAY_KEY_SECRET</code> are configured. Unsupported merchants are labeled{' '}
            <strong className="text-foreground">External Checkout</strong> — Subpilot opens their official billing portal and visually distinguishes user-recorded confirmations from verified gateway payments. No full PAN or CVV is ever collected or stored.
          </p>
        </div>

        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs">
            <span className="text-destructive">{loadError}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setIsLoading(true)
                void loadData()
              }}
            >
              Retry Load
            </Button>
          </div>
        )}

        {/* Tabs + Workspace Import CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Payment Center sections"
            className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
          >
            {[
              { id: 'queue' as const, label: `Upcoming & Due (${actionableSubscriptions.length})`, icon: Wallet },
              { id: 'completed' as const, label: `Successful (${completedTxCount})`, icon: CheckCircle2 },
              { id: 'failed' as const, label: `Failed (${failedSubscriptions.length})`, icon: AlertTriangle },
              { id: 'history' as const, label: `History (${transactions.length})`, icon: History },
              { id: 'methods' as const, label: `Payment Methods (${methods.length})`, icon: CreditCard },
            ].map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          <Button size="sm" onClick={openWorkspaceImportModal}>
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import Subscriptions</span>
          </Button>
        </div>

        {/* TAB 1 & 2: UPCOMING / DUE / FAILED */}
        {(activeTab === 'queue' || activeTab === 'failed') && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">
                {activeTab === 'failed'
                  ? 'Failed Subscription Payments'
                  : 'Upcoming & Due Subscription Bills'}
              </CardTitle>
              <CardDescription>
                {activeTab === 'failed'
                  ? 'Resolve failed billing alerts via Razorpay Sandbox retry or on the provider portal.'
                  : 'Pay supported plans in Razorpay Sandbox or open official external merchant portals.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(activeTab === 'failed' ? failedSubscriptions : actionableSubscriptions).length ===
              0 ? (
                <EmptyState
                  icon={activeTab === 'failed' ? ShieldCheck : Wallet}
                  title={
                    activeTab === 'failed'
                      ? 'Zero payment failures'
                      : 'No active or due subscriptions'
                  }
                  description={
                    activeTab === 'failed'
                      ? 'All your tracked subscriptions are in healthy billing standing.'
                      : 'Select an application from your workspace or add a new subscription first.'
                  }
                  action={
                    <Button size="sm" onClick={openWorkspaceImportModal}>
                      Import Subscriptions
                    </Button>
                  }
                />
              ) : (
                (activeTab === 'failed' ? failedSubscriptions : actionableSubscriptions).map(
                  ({ sub, daysUntil, adapter }) => {
                    const isFailed = sub.status === 'payment_failed'
                    const isDueSoon = daysUntil <= 3
                    return (
                      <div
                        key={sub.id}
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-surface-elevated/60 p-4 transition-colors',
                          highlightedSubId === sub.id
                            ? 'border-primary ring-1 ring-primary/40'
                            : 'border-border',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <ServiceAvatar
                            name={sub.name}
                            category={sub.category}
                            websiteUrl={sub.websiteUrl}
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={ROUTES.subscriptionDetail(sub.id)}
                                className="text-sm font-semibold text-foreground hover:underline"
                              >
                                {sub.name}
                              </Link>
                              {isFailed && <Badge variant="destructive">Payment Failed</Badge>}
                              {!isFailed && isDueSoon && (
                                <Badge variant="warning">
                                  {daysUntil <= 0 ? 'Due today' : `Due in ${daysUntil}d`}
                                </Badge>
                              )}
                              <Badge
                                variant={adapter.supportsInAppCheckout ? 'success' : 'secondary'}
                              >
                                {adapter.label}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {BILLING_CYCLE_LABELS[sub.billingCycle]} · Next date:{' '}
                              {formatShortDate(sub.nextBillingDate)}
                              {sub.paymentMethod ? ` · ${sub.paymentMethod}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-2 font-mono text-sm font-semibold text-foreground">
                            {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                          </span>

                          {adapter.supportsInAppCheckout && (
                            <Button
                              size="sm"
                              isLoading={busySubId === sub.id}
                              onClick={() => openCheckoutAuthorization(sub)}
                            >
                              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Pay via Razorpay</span>
                            </Button>
                          )}

                          {adapter.officialPortalUrl && (
                            <Button asChild size="sm" variant="outline">
                              <a
                                href={adapter.officialPortalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <span>{adapter.supportsInAppCheckout ? 'Billing Portal' : 'External Checkout'}</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openManualModal(sub, 'successful')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Record Paid</span>
                          </Button>

                          {!isFailed && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openManualModal(sub, 'failed')}
                            >
                              Mark Failed
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  },
                )
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: COMPLETED / SUCCESSFUL PAYMENTS */}
        {activeTab === 'completed' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Completed &amp; Verified Payments</CardTitle>
              <CardDescription>
                Shows settled Razorpay Sandbox transactions and manually confirmed external payments. Click any row for full audit details.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {completedTransactions.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed payments recorded yet"
                  description="Once a Razorpay Sandbox payment verifies or you record an external merchant payment, it appears here."
                />
              ) : (
                completedTransactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTransaction(tx)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-left text-xs transition-colors hover:border-primary/40 hover:bg-surface-elevated"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {(tx.subscriptionId && subNameMap.get(tx.subscriptionId)) || 'Subscription'}
                        </span>
                        <Badge variant={getStatusBadgeVariant(tx.status)}>
                          {PAYMENT_STATUS_LABELS[tx.status]}
                        </Badge>
                        <Badge variant={tx.verificationSource === 'razorpay_verified' ? 'success' : 'outline'}>
                          {tx.verificationSource === 'razorpay_verified' ? 'Gateway Verified' : 'Manual Record'}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {tx.paidAt ? `Settled ${formatShortDate(tx.paidAt)}` : formatShortDate(tx.createdAt)}
                        {tx.paymentMethodSnapshot ? ` · ${tx.paymentMethodSnapshot}` : ''}
                        {tx.providerPaymentId ? ` · Ref: ${tx.providerPaymentId}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {formatCurrencyFromCents(tx.amountCents, tx.currency)}
                    </span>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 3: HISTORY */}
        {activeTab === 'history' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Payment Transaction Ledger</CardTitle>
              <CardDescription>
                Shows verified Razorpay Sandbox transactions and explicitly user-recorded manual payments across every payment state. Click any item to inspect verification metadata.
              </CardDescription>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {HISTORY_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setHistoryFilter(opt.value)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                      historyFilter === opt.value
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {isLoading ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Loading payment history...
                </p>
              ) : filteredHistory.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No matching payment transactions"
                  description="Verified Razorpay checkouts and recorded external payments matching this filter will appear here."
                />
              ) : (
                filteredHistory.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTransaction(tx)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-left text-xs transition-colors hover:border-primary/40 hover:bg-surface-elevated"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {(tx.subscriptionId && subNameMap.get(tx.subscriptionId)) ||
                            'Subscription'}
                        </span>
                        <Badge variant={getStatusBadgeVariant(tx.status)}>
                          {PAYMENT_STATUS_LABELS[tx.status] ?? tx.status}
                        </Badge>
                        <Badge variant={tx.verificationSource === 'razorpay_verified' ? 'success' : 'outline'}>
                          {tx.verificationSource === 'razorpay_verified'
                            ? 'Gateway Verified'
                            : 'Manual Record'}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {tx.paidAt
                          ? `Paid ${formatShortDate(tx.paidAt)}`
                          : tx.dueDate
                            ? `Due ${formatShortDate(tx.dueDate)}`
                            : formatShortDate(tx.createdAt)}
                        {tx.paymentMethodSnapshot ? ` · ${tx.paymentMethodSnapshot}` : ''}
                        {tx.providerPaymentId ? ` · Ref: ${tx.providerPaymentId}` : ''}
                        {tx.failureReason ? ` · Reason: ${tx.failureReason}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {formatCurrencyFromCents(tx.amountCents, tx.currency)}
                    </span>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 4: SAVED PAYMENT METHODS (MASKED METADATA ONLY) */}
        {activeTab === 'methods' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="type-h4">Add Payment Method Metadata</CardTitle>
                <CardDescription>
                  Store only masked identifiers (card last 4 digits or masked UPI handle). Full card numbers and CVVs are never accepted.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e) => void handleAddMethod(e)} className="space-y-3.5">
                  <FormField
                    label="Nickname / Label"
                    required
                    placeholder="e.g. HDFC Millennia Card, Personal GPay UPI"
                    value={methodLabel}
                    onChange={(e) => setMethodLabel(e.target.value)}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Method Type</span>
                    <DropdownSelect
                      value={methodType}
                      onValueChange={(v) => setMethodType(v as PaymentMethodType)}
                      options={METHOD_TYPE_OPTIONS}
                      ariaLabel="Payment method type"
                    />
                  </div>
                  {methodType === 'card' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField
                        label="Card Network / Brand"
                        placeholder="Visa / Mastercard / RuPay"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                      />
                      <FormField
                        label="Last 4 Digits Only"
                        maxLength={4}
                        placeholder="4242"
                        value={last4}
                        onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      />
                    </div>
                  )}
                  {methodType === 'upi' && (
                    <FormField
                      label="Masked UPI Handle"
                      placeholder="e.g. pra***@okicici"
                      value={upiMasked}
                      onChange={(e) => setUpiMasked(e.target.value)}
                    />
                  )}
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={mandateSupported}
                      onChange={(e) => setMandateSupported(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Supports UPI AutoPay / recurring e-Mandate</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={isDefaultMethod}
                      onChange={(e) => setIsDefaultMethod(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Set as default payment label</span>
                  </label>
                  <Button type="submit" isLoading={isAddingMethod}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Save Method Metadata</span>
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="type-h4">Saved Payment Labels</CardTitle>
                <CardDescription>
                  Used to organize which card or UPI handle pays each recurring subscription.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {methods.length === 0 ? (
                  <EmptyState
                    icon={CreditCard}
                    title="No payment methods saved"
                    description="Add a masked card last-4 or UPI nickname on the left to organize billing."
                  />
                ) : (
                  methods.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{m.label}</span>
                          {m.isDefault && <Badge variant="success">Default</Badge>}
                          {m.mandateSupported && (
                            <Badge variant="outline">AutoPay / e-Mandate Ready</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {m.methodType.toUpperCase()}
                          {m.brand ? ` · ${m.brand}` : ''}
                          {m.last4 ? ` · •••• ${m.last4}` : ''}
                          {m.upiHandleMasked ? ` · ${m.upiHandleMasked}` : ''}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${m.label}`}
                        onClick={() => void handleDeleteMethod(m.id)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Explicit Razorpay Sandbox Authorization & Mandate Confirmation Modal */}
        <Modal
          open={Boolean(checkoutConfirmSub)}
          onOpenChange={(open) => !open && setCheckoutConfirmSub(null)}
          title={`Authorize Checkout — ${checkoutConfirmSub?.name ?? ''}`}
          description="Confirm payment method metadata and explicit Razorpay Sandbox mandate authorization before creating an order."
        >
          {checkoutConfirmSub && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated/60 p-3.5">
                <div>
                  <p className="font-semibold text-foreground">{checkoutConfirmSub.name}</p>
                  <p className="text-muted-foreground">
                    {BILLING_CYCLE_LABELS[checkoutConfirmSub.billingCycle]} ·{' '}
                    {checkoutConfirmSub.planName || 'Subscription Renewal'}
                  </p>
                </div>
                <span className="font-mono text-base font-bold text-foreground">
                  {formatCurrencyFromCents(
                    checkoutConfirmSub.amountCents,
                    checkoutConfirmSub.currency,
                  )}
                </span>
              </div>

              {methods.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block font-medium text-foreground">
                    Payment Method Label (Optional Reference)
                  </span>
                  <DropdownSelect
                    value={checkoutSelectedMethodId || 'none'}
                    onValueChange={(v) => setCheckoutSelectedMethodId(v === 'none' ? '' : v)}
                    options={[
                      { value: 'none', label: 'Select during Razorpay Checkout' },
                      ...methods.map((m) => ({
                        value: m.id,
                        label: `${m.label}${m.last4 ? ` (•••• ${m.last4})` : m.upiHandleMasked ? ` (${m.upiHandleMasked})` : ''}`,
                      })),
                    ]}
                    ariaLabel="Payment method label for checkout"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-primary/35 bg-primary/10 p-3 text-foreground">
                <input
                  type="checkbox"
                  checked={checkoutMandateChecked}
                  onChange={(e) => setCheckoutMandateChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  I authorize Subpilot to initiate a server-verified Razorpay Sandbox checkout order (including UPI AutoPay / e-Mandate support where selected) for{' '}
                  <strong>
                    {formatCurrencyFromCents(
                      checkoutConfirmSub.amountCents,
                      checkoutConfirmSub.currency,
                    )}
                  </strong>
                  . Session expires automatically after 30 minutes.
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCheckoutConfirmSub(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={!checkoutMandateChecked}
                  isLoading={busySubId === checkoutConfirmSub.id}
                  onClick={() => {
                    const targetSub = checkoutConfirmSub
                    const targetMethodId = checkoutSelectedMethodId
                    setCheckoutConfirmSub(null)
                    void handleRazorpayCheckout(targetSub, targetMethodId)
                  }}
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Proceed to Razorpay</span>
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Transaction Details Modal */}
        <Modal
          open={Boolean(selectedTransaction)}
          onOpenChange={(open) => !open && setSelectedTransaction(null)}
          title="Transaction Details"
          description="Audited payment record, verification source, and provider state."
        >
          {selectedTransaction && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/60 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {(selectedTransaction.subscriptionId &&
                      subNameMap.get(selectedTransaction.subscriptionId)) ||
                      'Subscription Payment'}
                  </p>
                  <p className="text-muted-foreground">
                    Provider: {(selectedTransaction.provider ?? 'manual').toUpperCase()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={getStatusBadgeVariant(selectedTransaction.status)}>
                    {PAYMENT_STATUS_LABELS[selectedTransaction.status] ?? selectedTransaction.status}
                  </Badge>
                  <span className="font-mono text-sm font-bold text-foreground">
                    {formatCurrencyFromCents(
                      selectedTransaction.amountCents,
                      selectedTransaction.currency,
                    )}
                  </span>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border/80 bg-background/50 p-3.5">
                <div>
                  <dt className="text-muted-foreground">Verification Source</dt>
                  <dd className="font-medium text-foreground">
                    {selectedTransaction.verificationSource === 'razorpay_verified'
                      ? 'Razorpay HMAC & API Verified'
                      : 'Manual User Record (Unverified by Gateway)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Signature / Mandate</dt>
                  <dd className="font-medium text-foreground">
                    {selectedTransaction.providerSignatureVerified ? 'HMAC Verified' : 'Not Gateway Signed'}
                    {selectedTransaction.mandateAuthorized ? ' · Mandate Authorized' : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Order ID</dt>
                  <dd className="font-mono text-foreground">
                    {selectedTransaction.providerOrderId || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Payment ID</dt>
                  <dd className="font-mono text-foreground">
                    {selectedTransaction.providerPaymentId || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Payment Method</dt>
                  <dd className="font-medium text-foreground">
                    {selectedTransaction.paymentMethodSnapshot || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Timestamp / Expiry</dt>
                  <dd className="font-medium text-foreground">
                    {selectedTransaction.paidAt
                      ? `Paid ${formatShortDate(selectedTransaction.paidAt)}`
                      : selectedTransaction.sessionExpiresAt
                        ? `Expires ${formatShortDate(selectedTransaction.sessionExpiresAt)}`
                        : formatShortDate(selectedTransaction.createdAt)}
                  </dd>
                </div>
              </dl>

              {selectedTransaction.failureReason && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                  <strong>Failure / Cancellation Note:</strong> {selectedTransaction.failureReason}
                </div>
              )}

              {selectedTransaction.notes && (
                <p className="rounded-lg border border-border bg-surface-elevated/40 p-3 text-muted-foreground">
                  <strong className="text-foreground">Notes:</strong> {selectedTransaction.notes}
                </p>
              )}

              <div className="flex justify-end gap-2">
                {selectedTransaction.externalPortalUrl && (
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={selectedTransaction.externalPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>Open Billing Portal</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setSelectedTransaction(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Manual Confirmation Modal */}
        <Modal
          open={Boolean(manualModalSub)}
          onOpenChange={(open) => !open && setManualModalSub(null)}
          title={
            manualOutcome === 'successful'
              ? `Record External Payment — ${manualModalSub?.name ?? ''}`
              : `Mark Payment Failed — ${manualModalSub?.name ?? ''}`
          }
          description={
            manualOutcome === 'successful'
              ? 'Records an explicit manual user confirmation (`manual_user_record`) and advances the next renewal date. Visually distinguished from gateway-verified payments.'
              : 'Flags this subscription as Payment Failed so it surfaces in your dashboard and payment alerts.'
          }
        >
          <form onSubmit={(e) => void handleSaveManualRecord(e)} className="space-y-4">
            <FormField
              label={manualOutcome === 'successful' ? 'Notes / Reference (optional)' : 'Failure Reason'}
              placeholder={
                manualOutcome === 'successful'
                  ? 'e.g. Paid via HDFC netbanking on merchant portal'
                  : 'e.g. Card expired or insufficient UPI limit'
              }
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setManualModalSub(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={manualOutcome === 'successful' ? 'default' : 'destructive'}
                isLoading={isSavingManual}
              >
                {manualOutcome === 'successful' ? 'Confirm Paid' : 'Mark Payment Failed'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Import From Already-Imported Workspace Applications Modal */}
        <Modal
          open={workspaceImportOpen}
          onOpenChange={setWorkspaceImportOpen}
          title="Import from Your Workspace Applications"
          description="Select any application already imported in your Subpilot workspace to bring into Payments, initiate checkout, or record billing."
          size="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={workspaceImportQuery}
                onChange={(e) => setWorkspaceImportQuery(e.target.value)}
                placeholder="Search your imported workspace apps..."
                aria-label="Search imported workspace applications"
                className="h-9 w-full rounded-lg border border-border bg-background/80 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {workspaceImportOptions.length === 0 ? (
              <EmptyState
                icon={Layers}
                title={
                  allSubscriptions.length === 0
                    ? 'No applications imported in your workspace yet'
                    : 'No matching workspace applications'
                }
                description={
                  allSubscriptions.length === 0
                    ? 'Add or import applications in Discover Applications first — they will appear here as selectable payment options.'
                    : 'Try clearing your search query to view all imported workspace applications.'
                }
                action={
                  allSubscriptions.length === 0 ? (
                    <Button asChild size="sm">
                      <Link to={ROUTES.import}>Open Discover Applications</Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {workspaceImportOptions.map(({ sub, inQueue, adapter }) => {
                  const busy = workspaceImportBusyId === sub.id
                  return (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/60 p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <ServiceAvatar
                          name={sub.name}
                          category={sub.category}
                          websiteUrl={sub.websiteUrl}
                          logoUrl={sub.logoUrl}
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-foreground">{sub.name}</span>
                            <Badge variant={inQueue ? 'success' : 'secondary'}>
                              {sub.archivedAt
                                ? 'Archived'
                                : SUBSCRIPTION_STATUS_LABELS[sub.status] ?? sub.status}
                            </Badge>
                            <Badge variant={adapter.supportsInAppCheckout ? 'success' : 'outline'}>
                              {adapter.label}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {sub.planName ? `${sub.planName} · ` : ''}
                            {formatCurrencyFromCents(sub.amountCents, sub.currency)} /{' '}
                            {BILLING_CYCLE_LABELS[sub.billingCycle]} · Next:{' '}
                            {formatShortDate(sub.nextBillingDate)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {inQueue && adapter.supportsInAppCheckout && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setWorkspaceImportOpen(false)
                              openCheckoutAuthorization(sub)
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pay Now</span>
                          </Button>
                        )}
                        {inQueue && !adapter.supportsInAppCheckout && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setWorkspaceImportOpen(false)
                              openManualModal(sub, 'successful')
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Record Payment</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={inQueue ? 'ghost' : 'default'}
                          isLoading={busy}
                          onClick={() => void handleImportWorkspaceAppToPayments(sub, inQueue)}
                        >
                          <span>{inQueue ? 'Select' : 'Import to Payments'}</span>
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Link
                to={ROUTES.import}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Need a new service? Add in Discover Applications →
              </Link>
              <Button type="button" size="sm" variant="outline" onClick={() => setWorkspaceImportOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </AppLayout>
  )
}
