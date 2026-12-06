import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  History,
  Plus,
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
import { BILLING_CYCLE_LABELS, DEFAULT_CURRENCY, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService, paymentService } from '@/services'
import type {
  PaymentMethodRecord,
  PaymentMethodType,
  PaymentTransactionRecord,
  SelectOption,
  Subscription,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

type PaymentsTab = 'queue' | 'failed' | 'history' | 'methods'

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
  const { subscriptions, updateSubscription } = useSubscriptions()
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
  const [busySubId, setBusySubId] = useState<string | null>(null)

  // Manual payment confirmation modal
  const [manualModalSub, setManualModalSub] = useState<Subscription | null>(null)
  const [manualOutcome, setManualOutcome] = useState<'completed' | 'failed'>('completed')
  const [manualNotes, setManualNotes] = useState('')
  const [isSavingManual, setIsSavingManual] = useState(false)

  // Add payment method form
  const [methodLabel, setMethodLabel] = useState('')
  const [methodType, setMethodType] = useState<PaymentMethodType>('upi')
  const [brand, setBrand] = useState('')
  const [last4, setLast4] = useState('')
  const [upiMasked, setUpiMasked] = useState('')
  const [isDefaultMethod, setIsDefaultMethod] = useState(false)
  const [isAddingMethod, setIsAddingMethod] = useState(false)

  const loadData = useCallback(async () => {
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
    () => new Map(subscriptions.map((s) => [s.id, s.name])),
    [subscriptions],
  )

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
  const completedTxCount = transactions.filter((t) => t.status === 'completed').length

  const dueSumCents = actionableSubscriptions
    .filter((i) => i.daysUntil <= 7 && i.sub.currency === defaultCurrency)
    .reduce((sum, i) => sum + i.sub.amountCents, 0)

  const handleRazorpayCheckout = async (sub: Subscription) => {
    setBusySubId(sub.id)
    const idempotencyKey = buildCheckoutIdempotencyKey(sub.id, sub.nextBillingDate)
    const orderRes = await paymentService.createRazorpayOrder(sub.id, idempotencyKey)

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
        ondismiss: () => setBusySubId(null),
      },
      theme: { color: '#7C3AED' },
    })
    rzp.open()
  }

  const openManualModal = (sub: Subscription, outcome: 'completed' | 'failed') => {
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

    if (manualOutcome === 'completed') {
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
        manualOutcome === 'completed'
          ? `Recorded manual payment for ${manualModalSub.name}`
          : `Marked ${manualModalSub.name} payment failed`,
      variant: manualOutcome === 'completed' ? 'success' : 'warning',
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
      title="Payment Center"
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
            Services marked <strong className="text-foreground">Direct Sandbox Checkout</strong> can initiate server-verified Razorpay Sandbox orders (UPI / Card / NetBanking) once{' '}
            <code className="text-foreground">RAZORPAY_KEY_ID</code> and{' '}
            <code className="text-foreground">RAZORPAY_KEY_SECRET</code> are configured. All other providers are labeled{' '}
            <strong className="text-foreground">External payment</strong> — Subpilot links to their official billing portal and only marks them paid when you explicitly record confirmation. No full PAN or CVV is ever collected or stored.
          </p>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Payment Center sections"
          className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
        >
          {[
            { id: 'queue' as const, label: `Upcoming & Due (${actionableSubscriptions.length})`, icon: Wallet },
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
                      : 'Import or add subscriptions first to manage renewals and payments here.'
                  }
                  action={
                    <Button asChild size="sm">
                      <Link to={ROUTES.import}>Import Subscriptions</Link>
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
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-elevated/60 p-4"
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
                              onClick={() => void handleRazorpayCheckout(sub)}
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
                                <span>Billing Portal</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openManualModal(sub, 'completed')}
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

        {/* TAB 3: HISTORY */}
        {activeTab === 'history' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Payment Transaction Ledger</CardTitle>
              <CardDescription>
                Shows verified Razorpay Sandbox transactions and explicitly user-recorded manual payments.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {isLoading ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Loading payment history...
                </p>
              ) : transactions.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No payment transactions yet"
                  description="Verified Razorpay checkouts and recorded external payments will appear here."
                />
              ) : (
                transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {(tx.subscriptionId && subNameMap.get(tx.subscriptionId)) ||
                            'Subscription'}
                        </span>
                        <Badge
                          variant={
                            tx.status === 'completed'
                              ? 'success'
                              : tx.status === 'failed'
                                ? 'destructive'
                                : 'secondary'
                          }
                        >
                          {tx.status}
                        </Badge>
                        <Badge variant="outline">
                          {tx.verificationSource === 'razorpay_verified'
                            ? 'Razorpay Verified'
                            : 'User Recorded'}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {tx.paidAt
                          ? `Paid ${formatShortDate(tx.paidAt)}`
                          : tx.dueDate
                            ? `Due ${formatShortDate(tx.dueDate)}`
                            : formatShortDate(tx.createdAt)}
                        {tx.providerPaymentId ? ` · Ref: ${tx.providerPaymentId}` : ''}
                        {tx.failureReason ? ` · Reason: ${tx.failureReason}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {formatCurrencyFromCents(tx.amountCents, tx.currency)}
                    </span>
                  </div>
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
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{m.label}</span>
                          {m.isDefault && <Badge variant="success">Default</Badge>}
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

        {/* Manual Confirmation Modal */}
        <Modal
          open={Boolean(manualModalSub)}
          onOpenChange={(open) => !open && setManualModalSub(null)}
          title={
            manualOutcome === 'completed'
              ? `Record External Payment — ${manualModalSub?.name ?? ''}`
              : `Mark Payment Failed — ${manualModalSub?.name ?? ''}`
          }
          description={
            manualOutcome === 'completed'
              ? 'Records an explicit manual user confirmation (`manual_user_record`) and advances the next renewal date.'
              : 'Flags this subscription as Payment Failed so it surfaces in your dashboard and payment alerts.'
          }
        >
          <form onSubmit={(e) => void handleSaveManualRecord(e)} className="space-y-4">
            <FormField
              label={manualOutcome === 'completed' ? 'Notes / Reference (optional)' : 'Failure Reason'}
              placeholder={
                manualOutcome === 'completed'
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
                variant={manualOutcome === 'completed' ? 'default' : 'destructive'}
                isLoading={isSavingManual}
              >
                {manualOutcome === 'completed' ? 'Confirm Paid' : 'Mark Payment Failed'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  )
}
