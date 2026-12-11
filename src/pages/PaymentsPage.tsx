import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  History,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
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
  MerchantPurchaseFlowModal,
  getPaymentAdapter,
  getPaymentVerificationSourceInfo,
} from '@/features/payments'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  MERCHANT_INTEGRATION_LEVEL_LABELS,
  PAYMENT_STATUS_LABELS,
  ROUTES,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService, paymentService } from '@/services'
import type {
  MerchantIntegrationRecord,
  PaymentAuditLogRecord,
  PaymentAuthorizationRecord,
  PaymentMethodRecord,
  PaymentMethodType,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  SelectOption,
  Subscription,
  SubscriptionOrderRecord,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'
import { sanitizeExternalHttpUrl } from '@/utils/validation'

type PaymentsTab =
  | 'queue'
  | 'all'
  | 'completed'
  | 'pending'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'methods'

const METHOD_TYPE_OPTIONS: readonly SelectOption<PaymentMethodType>[] = [
  { value: 'upi', label: 'UPI (Masked Handle)' },
  { value: 'card', label: 'Credit / Debit Card (Last 4 only)' },
  { value: 'netbanking', label: 'NetBanking' },
  { value: 'wallet', label: 'Digital Wallet' },
]

const STATUS_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'created', label: 'Created' },
  { value: 'checkout_initiated', label: 'Checkout initiated' },
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
  { value: 'successful', label: 'Successful' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'unverified', label: 'Unverified' },
]

const DATE_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All dates' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
]

const AMOUNT_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'Any amount' },
  { value: 'under_500', label: 'Under ₹500' },
  { value: '500_2000', label: '₹500 – ₹2,000' },
  { value: 'over_2000', label: 'Over ₹2,000' },
]

function getStatusBadgeVariant(status: PaymentTransactionStatus) {
  if (status === 'successful' || status === 'completed') return 'success' as const
  if (status === 'failed') return 'destructive' as const
  if (status === 'pending' || status === 'unverified') return 'warning' as const
  if (status === 'processing' || status === 'checkout_initiated') return 'default' as const
  return 'secondary' as const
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
  const [orders, setOrders] = useState<SubscriptionOrderRecord[]>([])
  const [integrations, setIntegrations] = useState<MerchantIntegrationRecord[]>([])
  const [authorizations, setAuthorizations] = useState<PaymentAuthorizationRecord[]>([])
  const [selectedTxAuditLogs, setSelectedTxAuditLogs] = useState<PaymentAuditLogRecord[]>([])
  const [isLoadingAudit, setIsLoadingAudit] = useState(false)
  const [checkingRefundId, setCheckingRefundId] = useState<string | null>(null)
  const [revokingAuthId, setRevokingAuthId] = useState<string | null>(null)

  const [razorpayStatus, setRazorpayStatus] = useState<{
    configured: boolean
    sandboxMode: boolean
  }>({ configured: false, sandboxMode: false })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransactionRecord | null>(null)

  // Filters for transaction ledger
  const [merchantFilter, setMerchantFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [subscriptionFilter, setSubscriptionFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('all')
  const [amountFilter, setAmountFilter] = useState('all')
  const [referenceNowMs] = useState(() => Date.now())

  // Merchant-Direct Purchase Flow Modal target
  const [purchaseTargetSub, setPurchaseTargetSub] = useState<Subscription | null>(null)
  const [purchaseFlowOpen, setPurchaseFlowOpen] = useState(false)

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
    const [mRes, tRes, rRes, pRes, iRes, oRes, aRes] = await Promise.all([
      paymentService.listPaymentMethods(user?.id ?? null),
      paymentService.listTransactions(user?.id ?? null),
      paymentService.checkRazorpayAvailability(),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      paymentService.listMerchantIntegrations(),
      paymentService.listSubscriptionOrders(user?.id ?? null),
      paymentService.listPaymentAuthorizations(user?.id ?? null),
    ])
    setMethods(mRes.data ?? [])
    setTransactions(tRes.data ?? [])
    setIntegrations(iRes.data ?? [])
    setOrders(oRes.data ?? [])
    setAuthorizations(aRes.data ?? [])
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

  // Fetch audit trail whenever a transaction is opened
  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (!active) return
      if (!selectedTransaction || !user?.id) {
        setSelectedTxAuditLogs([])
        setIsLoadingAudit(false)
        return
      }
      setIsLoadingAudit(true)
      return paymentService.listPaymentAuditLogs(user.id, selectedTransaction.id).then((res) => {
        if (!active) return
        setSelectedTxAuditLogs(res.data ?? [])
        setIsLoadingAudit(false)
      })
    })
    return () => {
      active = false
    }
  }, [selectedTransaction, user?.id])

  const integrationByServiceId = useMemo(
    () => new Map(integrations.filter((i) => i.serviceId).map((i) => [i.serviceId!, i])),
    [integrations],
  )

  const integrationById = useMemo(
    () => new Map(integrations.map((i) => [i.id, i])),
    [integrations],
  )

  const subNameMap = useMemo(
    () => new Map(allSubscriptions.map((s) => [s.id, s.name])),
    [allSubscriptions],
  )

  const subscriptionFilterOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: 'all', label: 'All subscriptions' },
      ...allSubscriptions.map((s) => ({ value: s.id, label: s.name })),
    ],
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
        const integration = sub.serviceId ? integrationByServiceId.get(sub.serviceId) ?? null : null
        return {
          sub,
          inQueue,
          adapter: getPaymentAdapter(
            sub.paymentIntegrationStatus,
            integration?.integrationLevel,
          ).describe(sub, integration),
        }
      })
      .sort((a, b) => Number(a.inQueue) - Number(b.inQueue) || a.sub.name.localeCompare(b.sub.name))
  }, [allSubscriptions, integrationByServiceId, workspaceImportQuery])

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
        description: 'Ready for Merchant-Direct Checkout or manual billing recording below.',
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
      .map((sub) => {
        const integration = sub.serviceId ? integrationByServiceId.get(sub.serviceId) ?? null : null
        return {
          sub,
          integration,
          daysUntil: daysUntilDate(sub.nextBillingDate, userTimezone) ?? 999,
          adapter: getPaymentAdapter(
            sub.paymentIntegrationStatus,
            integration?.integrationLevel,
          ).describe(sub, integration),
        }
      })
      .sort((a, b) => a.daysUntil - b.daysUntil)
  }, [integrationByServiceId, subscriptions, userTimezone])

  const failedSubscriptions = useMemo(
    () => actionableSubscriptions.filter((item) => item.sub.status === 'payment_failed'),
    [actionableSubscriptions],
  )

  const dueCount = actionableSubscriptions.filter((i) => i.daysUntil <= 3).length
  const upcomingCount = actionableSubscriptions.filter(
    (i) => i.daysUntil > 3 && i.daysUntil <= 14,
  ).length

  const completedTransactions = useMemo(
    () => transactions.filter((t) => t.status === 'successful' || t.status === 'completed'),
    [transactions],
  )
  const pendingTransactions = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.status === 'created' ||
          t.status === 'checkout_initiated' ||
          t.status === 'pending' ||
          t.status === 'processing' ||
          t.status === 'unverified',
      ),
    [transactions],
  )
  const failedTransactions = useMemo(
    () => transactions.filter((t) => t.status === 'failed'),
    [transactions],
  )
  const cancelledTransactions = useMemo(
    () => transactions.filter((t) => t.status === 'cancelled'),
    [transactions],
  )
  const refundedTransactions = useMemo(
    () => transactions.filter((t) => t.status === 'refunded'),
    [transactions],
  )

  const filteredAllTransactions = useMemo(() => {
    const q = merchantFilter.trim().toLowerCase()
    const daysMsMap: Record<string, number> = {
      '7d': 7 * 86_400_000,
      '30d': 30 * 86_400_000,
      '90d': 90 * 86_400_000,
    }
    return transactions.filter((tx) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'successful') {
          if (tx.status !== 'successful' && tx.status !== 'completed') return false
        } else if (tx.status !== statusFilter) {
          return false
        }
      }
      if (subscriptionFilter !== 'all' && tx.subscriptionId !== subscriptionFilter) {
        return false
      }
      if (dateFilter !== 'all') {
        const cutoff = referenceNowMs - (daysMsMap[dateFilter] ?? 0)
        const txMs = new Date(tx.paidAt || tx.createdAt).getTime()
        if (!Number.isNaN(txMs) && txMs < cutoff) return false
      }
      if (amountFilter !== 'all') {
        if (amountFilter === 'under_500' && tx.amountCents >= 50_000) return false
        if (amountFilter === '500_2000' && (tx.amountCents < 50_000 || tx.amountCents > 200_000)) {
          return false
        }
        if (amountFilter === 'over_2000' && tx.amountCents <= 200_000) return false
      }
      if (q) {
        const subName = tx.subscriptionId ? subNameMap.get(tx.subscriptionId) ?? '' : ''
        const haystack = `${tx.merchantName ?? ''} ${subName} ${tx.planName ?? ''} ${tx.providerPaymentId ?? ''} ${tx.providerOrderId ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [
    amountFilter,
    dateFilter,
    merchantFilter,
    referenceNowMs,
    statusFilter,
    subNameMap,
    subscriptionFilter,
    transactions,
  ])

  const dueSumCents = actionableSubscriptions
    .filter((i) => i.daysUntil <= 7 && i.sub.currency === defaultCurrency)
    .reduce((sum, i) => sum + i.sub.amountCents, 0)

  const openPurchaseFlowForSub = (sub: Subscription) => {
    setPurchaseTargetSub(sub)
    setPurchaseFlowOpen(true)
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
      notify({ title: 'Could not save payment record', description: txRes.error.message, variant: 'error' })
      return
    }

    if (manualOutcome === 'successful') {
      const nextDate = new Date(
        new Date(manualModalSub.nextBillingDate).getTime() + 30 * 86_400_000,
      )
        .toISOString()
        .slice(0, 10)
      await updateSubscription(manualModalSub.id, {
        status: 'active',
        nextBillingDate: nextDate,
      })
      notify({
        title: `Manual payment recorded for ${manualModalSub.name}`,
        description: `Labeled Manually recorded. Next renewal advanced to ${formatShortDate(nextDate)}.`,
        variant: 'success',
      })
    } else {
      await updateSubscription(manualModalSub.id, { status: 'payment_failed' })
      notify({
        title: `${manualModalSub.name} flagged as Payment Failed`,
        variant: 'warning',
      })
    }

    setIsSavingManual(false)
    setManualModalSub(null)
    void loadData()
  }

  const handleCheckRefund = async (tx: PaymentTransactionRecord) => {
    setCheckingRefundId(tx.id)
    const res = await paymentService.checkRefundStatus(tx.id)
    setCheckingRefundId(null)
    if (res.error) {
      notify({ title: 'Refund status lookup failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: res.data?.refunded ? 'Refund confirmed processed' : 'Refund lookup complete',
      description: `Provider status: ${res.data?.refundStatus ?? 'none'}`,
      variant: res.data?.refunded ? 'success' : 'info',
    })
    if (res.data?.transaction) setSelectedTransaction(res.data.transaction)
    void loadData()
  }

  const handleConfirmPendingExternal = async (
    tx: PaymentTransactionRecord,
    outcome: 'unverified_paid' | 'cancelled',
  ) => {
    const res = await paymentService.confirmExternalCheckoutResult({
      transactionId: tx.id,
      outcome,
    })
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: outcome === 'cancelled' ? 'External session cancelled' : 'Marked External Unverified',
      description:
        outcome === 'cancelled'
          ? 'Updated order, checkout session, and ledger state cleanly.'
          : 'Awaiting authoritative merchant receipt or billing evidence.',
      variant: 'info',
    })
    if (selectedTransaction?.id === tx.id && res.data) {
      setSelectedTransaction(res.data)
    }
    void loadData()
  }

  const handleRevokeAuthorization = async (authId: string) => {
    setRevokingAuthId(authId)
    const res = await paymentService.revokeAuthorization(user?.id ?? null, authId)
    setRevokingAuthId(null)
    if (res.error) {
      notify({ title: 'Could not revoke mandate', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: 'Authorization revoked in Subpilot ledger',
      description: 'If a bank UPI AutoPay / merchant mandate is still active, also cancel directly with the merchant.',
      variant: 'info',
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

  const renderTransactionRow = (tx: PaymentTransactionRecord) => {
    const sourceInfo = getPaymentVerificationSourceInfo(tx.verificationSource)
    const displayName =
      tx.merchantName ||
      (tx.subscriptionId && subNameMap.get(tx.subscriptionId)) ||
      'Subscription Payment'
    return (
      <button
        key={tx.id}
        type="button"
        onClick={() => setSelectedTransaction(tx)}
        className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-left text-xs transition-colors hover:border-primary/40 hover:bg-surface-elevated"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">{displayName}</span>
            {tx.planName && (
              <span className="text-[11px] text-muted-foreground">({tx.planName})</span>
            )}
            <Badge variant={getStatusBadgeVariant(tx.status)}>
              {PAYMENT_STATUS_LABELS[tx.status] ?? tx.status}
            </Badge>
            <Badge variant={sourceInfo.badgeVariant}>{sourceInfo.label}</Badge>
          </div>
          <p className="text-muted-foreground">
            {tx.paidAt
              ? `Paid ${formatShortDate(tx.paidAt)}`
              : tx.dueDate
                ? `Due ${formatShortDate(tx.dueDate)}`
                : formatShortDate(tx.createdAt)}
            {tx.provider ? ` · ${tx.provider.toUpperCase()}` : ''}
            {tx.paymentMethodSnapshot ? ` · ${tx.paymentMethodSnapshot}` : ''}
            {tx.providerPaymentId ? ` · Ref: ${tx.providerPaymentId}` : ''}
            {tx.failureReason ? ` · ${tx.failureReason}` : ''}
          </p>
        </div>
        <span className="font-numeric text-sm font-semibold text-foreground">
          {formatCurrencyFromCents(tx.amountCents, tx.currency)}
        </span>
      </button>
    )
  }

  const renderTransactionList = (transactions: PaymentTransactionRecord[]) => (
    <MotionStaggerGroup className="space-y-2.5">
      {transactions.map((tx) => (
        <MotionStaggerItem key={tx.id}>{renderTransactionRow(tx)}</MotionStaggerItem>
      ))}
    </MotionStaggerGroup>
  )

  return (
    <AppLayout
      title="Payments"
      subtitle="Merchant-Direct subscription purchasing, Razorpay Sandbox checkout, external portals, recurring mandates, and verified ledger history."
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
            label="Pending / Unverified"
            value={String(pendingTransactions.length)}
            description={`${upcomingCount} scheduled renewals (4–14d)`}
            icon={Clock3}
          />
          <StatCard
            label="Payment Failures"
            value={String(failedSubscriptions.length + failedTransactions.length)}
            description="Action required to avoid interruption"
            icon={ShieldAlert}
            trend={
              failedSubscriptions.length > 0
                ? { label: 'Needs attention', tone: 'negative' }
                : undefined
            }
          />
          <StatCard
            label="Verified & Settled"
            value={String(completedTransactions.length)}
            description={
              razorpayStatus.configured
                ? razorpayStatus.sandboxMode
                  ? 'Razorpay Sandbox active'
                  : 'Razorpay active'
                : 'Merchant-Direct + External ledger'
            }
            icon={ShieldCheck}
          />
        </div>

        {/* Compliance & Merchant-Direct Boundary Banner */}
        <div className="rounded-xl border border-border bg-surface-elevated/70 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            Merchant-Direct Payment Architecture &amp; Compliance Boundary
          </p>
          <p className="mt-1 leading-relaxed">
            Subpilot routes every purchase strictly according to each merchant&apos;s verified integration level: services supporting{' '}
            <strong className="text-foreground">Direct Authorized Checkout</strong> run through server-verified Razorpay India Sandbox (UPI AutoPay / Cards / NetBanking, HMAC-SHA256 &amp; webhook reconciliation). Unsupported third-party services open their{' '}
            <strong className="text-foreground">Official Merchant Portal</strong> so funds go straight to the merchant without fund-pooling, escrow, raw card/CVV storage, or password collection.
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
            className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
          >
            {[
              { id: 'queue' as const, label: `Upcoming (${actionableSubscriptions.length})`, icon: Wallet },
              { id: 'all' as const, label: `All Transactions (${transactions.length})`, icon: History },
              { id: 'completed' as const, label: `Completed (${completedTransactions.length})`, icon: CheckCircle2 },
              { id: 'pending' as const, label: `Pending (${pendingTransactions.length})`, icon: Clock3 },
              { id: 'failed' as const, label: `Failed (${failedSubscriptions.length + failedTransactions.length})`, icon: AlertTriangle },
              { id: 'cancelled' as const, label: `Cancelled (${cancelledTransactions.length})`, icon: Ban },
              { id: 'refunded' as const, label: `Refunded (${refundedTransactions.length})`, icon: RotateCcw },
              { id: 'methods' as const, label: `Methods & Mandates (${methods.length})`, icon: CreditCard },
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
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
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

        {/* TAB: UPCOMING SUBSCRIPTION BILLS */}
        {activeTab === 'queue' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Upcoming &amp; Due Subscription Bills</CardTitle>
              <CardDescription>
                Launch the guided Merchant-Direct Checkout flow (Order Summary, Authorization, Official Checkout) or record external merchant confirmations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {actionableSubscriptions.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="No active or due subscriptions"
                  description="Select an application from your workspace or add a new subscription first."
                  action={
                    <Button size="sm" onClick={openWorkspaceImportModal}>
                      Import Subscriptions
                    </Button>
                  }
                />
              ) : (
                actionableSubscriptions.map(({ sub, daysUntil, adapter }) => {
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
                          logoUrl={sub.logoUrl}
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
                            <Badge variant={adapter.supportsInAppCheckout ? 'success' : 'secondary'}>
                              {MERCHANT_INTEGRATION_LEVEL_LABELS[adapter.integrationLevel]}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {sub.planName ? `${sub.planName} · ` : ''}
                            {BILLING_CYCLE_LABELS[sub.billingCycle]} · Next:{' '}
                            {formatShortDate(sub.nextBillingDate)}
                            {sub.paymentMethod ? ` · ${sub.paymentMethod}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-2 font-numeric text-sm font-semibold text-foreground">
                          {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                        </span>

                        <Button
                          size="sm"
                          onClick={() => openPurchaseFlowForSub(sub)}
                        >
                          <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {adapter.supportsInAppCheckout
                              ? 'Pay via Razorpay'
                              : 'Official Checkout'}
                          </span>
                        </Button>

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
                })
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: ALL TRANSACTIONS WITH FULL FILTERS */}
        {activeTab === 'all' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Complete Payment Ledger</CardTitle>
              <CardDescription>
                Filter across merchants, dates, payment lifecycle statuses, amount tiers, and subscriptions. Every row distinguishes Merchant/Provider verified payments from External Unverified and Manually Recorded confirmations.
              </CardDescription>
              <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-5">
                <FormField
                  label="Merchant"
                  placeholder="Search merchant or ID..."
                  value={merchantFilter}
                  onChange={(e) => setMerchantFilter(e.target.value)}
                />
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Status</span>
                  <DropdownSelect
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    options={STATUS_FILTER_OPTIONS}
                    ariaLabel="Filter by payment status"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Subscription</span>
                  <DropdownSelect
                    value={subscriptionFilter}
                    onValueChange={setSubscriptionFilter}
                    options={subscriptionFilterOptions}
                    ariaLabel="Filter by subscription"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Date Range</span>
                  <DropdownSelect
                    value={dateFilter}
                    onValueChange={setDateFilter}
                    options={DATE_FILTER_OPTIONS}
                    ariaLabel="Filter by date range"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Amount</span>
                  <DropdownSelect
                    value={amountFilter}
                    onValueChange={setAmountFilter}
                    options={AMOUNT_FILTER_OPTIONS}
                    ariaLabel="Filter by amount range"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {isLoading ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Loading payment ledger...
                </p>
              ) : filteredAllTransactions.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No matching transactions"
                  description="Clear active filters or initiate a plan checkout from Plans / Upcoming to create verified payment records."
                />
              ) : (
                renderTransactionList(filteredAllTransactions)
              )}

              {orders.length > 0 && (
                <div className="mt-4 border-t border-border/70 pt-4">
                  <p className="mb-2 text-xs font-semibold text-foreground">
                    Recent Subscription Orders ({orders.length})
                  </p>
                  <div className="grid gap-2 md:grid-cols-2">
                    {orders.slice(0, 6).map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/50 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {ord.merchantName} · {ord.planName}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {ord.orderReference} · {formatShortDate(ord.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={getStatusBadgeVariant(ord.status)}>
                            {PAYMENT_STATUS_LABELS[ord.status] ?? ord.status}
                          </Badge>
                          <span className="font-numeric font-semibold text-foreground">
                            {formatCurrencyFromCents(ord.totalAmountCents, ord.currency)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: COMPLETED PAYMENTS */}
        {activeTab === 'completed' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Completed &amp; Verified Payments</CardTitle>
              <CardDescription>
                Settled Razorpay Sandbox payments verified via HMAC-SHA256 &amp; webhook reconciliation, alongside explicitly recorded external confirmations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {completedTransactions.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed payments yet"
                  description="Completed Razorpay Sandbox checkouts and manual payment records appear here."
                />
              ) : (
                renderTransactionList(completedTransactions)
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: PENDING & UNVERIFIED CHECKOUTS */}
        {activeTab === 'pending' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Pending &amp; Unverified External Checkouts</CardTitle>
              <CardDescription>
                Open checkout sessions and external merchant visits awaiting authoritative confirmation. Subpilot never prematurely marks unverified returns as Successful.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingTransactions.length === 0 ? (
                <EmptyState
                  icon={Clock3}
                  title="No pending or unverified checkouts"
                  description="When you open an external merchant portal or have a pending Razorpay order, it appears here for tracking."
                />
              ) : (
                <MotionStaggerGroup className="space-y-3">
                {pendingTransactions.map((tx) => (
                  <MotionStaggerItem key={tx.id}>
                  <div className="space-y-2">
                    {renderTransactionRow(tx)}
                    {tx.provider === 'external' && (
                      <div className="flex flex-wrap items-center justify-end gap-2 px-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleConfirmPendingExternal(tx, 'cancelled')}
                        >
                          Cancel Session
                        </Button>
                        {tx.externalPortalUrl && (
                          <Button asChild size="sm" variant="ghost">
                            <a
                              href={tx.externalPortalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <span>Re-open Merchant Site</span>
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  </MotionStaggerItem>
                ))}
                </MotionStaggerGroup>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: FAILED PAYMENTS */}
        {activeTab === 'failed' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Failed Payments &amp; Billing Alerts</CardTitle>
              <CardDescription>
                Subscriptions flagged as Payment Failed and failed/expired checkout attempts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {failedSubscriptions.length === 0 && failedTransactions.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="Zero payment failures"
                  description="All your tracked subscriptions and payment sessions are in healthy standing."
                />
              ) : (
                <>
                  {failedSubscriptions.map(({ sub, adapter }) => (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{sub.name}</p>
                        <p className="text-muted-foreground">
                          Billing Failed · {adapter.label}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => openPurchaseFlowForSub(sub)}>
                        Retry Official Checkout
                      </Button>
                    </div>
                  ))}
                  {renderTransactionList(failedTransactions)}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: CANCELLED CHECKOUTS */}
        {activeTab === 'cancelled' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Cancelled Checkout Sessions</CardTitle>
              <CardDescription>
                Checkout orders aborted before payment capture or cancelled by user on return.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {cancelledTransactions.length === 0 ? (
                <EmptyState
                  icon={Ban}
                  title="No cancelled checkouts"
                  description="Dismissed or cancelled checkout attempts will appear here."
                />
              ) : (
                renderTransactionList(cancelledTransactions)
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: REFUNDED TRANSACTIONS */}
        {activeTab === 'refunded' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4">Refunded Payments</CardTitle>
              <CardDescription>
                Verified refunds synchronized via Razorpay webhook events or provider refund status lookups.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {refundedTransactions.length === 0 ? (
                <EmptyState
                  icon={RotateCcw}
                  title="No refunded payments"
                  description="Click any verified Razorpay payment in Completed or All Transactions to query live refund status from Razorpay."
                />
              ) : (
                renderTransactionList(refundedTransactions)
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB: PAYMENT METHODS & RECURRING MANDATES */}
        {activeTab === 'methods' && (
          <div className="space-y-6">
            {/* Recurring Authorizations & Mandates */}
            <Card>
              <CardHeader>
                <CardTitle className="type-h4">
                  Authorized Recurring Mandates &amp; Payment Consents
                </CardTitle>
                <CardDescription>
                  Tracks explicit user checkout authorizations and sandbox recurring mandates. Subpilot never auto-charges imported Gmail receipts or transfers external merchant mandates without authorization.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {authorizations.length === 0 ? (
                  <EmptyState
                    icon={ShieldCheck}
                    title="No active authorizations recorded"
                    description="Whenever you confirm an official checkout or Razorpay Sandbox mandate, your explicit authorization record appears here."
                  />
                ) : (
                  authorizations.map((auth) => {
                    const subName = auth.subscriptionId ? subNameMap.get(auth.subscriptionId) : null
                    const integration = auth.merchantIntegrationId
                      ? integrationById.get(auth.merchantIntegrationId)
                      : null
                    const mgmtUrl = sanitizeExternalHttpUrl(integration?.managementPortalUrl)
                    return (
                      <div
                        key={auth.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {integration?.merchantName || subName || 'Authorized Checkout'}
                            </span>
                            <Badge
                              variant={
                                auth.mandateStatus === 'active' || auth.mandateStatus === 'authorized'
                                  ? 'success'
                                  : auth.mandateStatus === 'revoked'
                                    ? 'secondary'
                                    : 'warning'
                              }
                            >
                              {auth.mandateStatus.replace('_', ' ')}
                            </Badge>
                            <Badge variant="outline">
                              {auth.authorizationType === 'recurring_mandate'
                                ? 'Recurring Mandate'
                                : 'One-Time Checkout'}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground">{auth.consentSummary}</p>
                          <p className="text-[11px] text-muted-foreground">
                            Authorized {formatShortDate(auth.authorizedAt)}
                            {auth.maxAmountCents !== null
                              ? ` · Up to ${formatCurrencyFromCents(auth.maxAmountCents, auth.currency)}`
                              : ''}
                            {auth.mandateReference ? ` · Ref: ${auth.mandateReference}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {mgmtUrl && (
                            <Button asChild size="sm" variant="outline">
                              <a href={mgmtUrl} target="_blank" rel="noopener noreferrer">
                                <span>Manage on Merchant</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            </Button>
                          )}
                          {(auth.mandateStatus === 'active' || auth.mandateStatus === 'authorized') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              isLoading={revokingAuthId === auth.id}
                              onClick={() => void handleRevokeAuthorization(auth.id)}
                            >
                              Revoke Consent
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>

            {/* Masked Payment Methods */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="type-h4">Saved Masked Payment Metadata</CardTitle>
                  <CardDescription>
                    Masked labels only (e.g., Visa •••• 4242, UPI AutoPay handle). Subpilot never collects or stores full card numbers, CVV, or bank PINs.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {methods.length === 0 ? (
                    <EmptyState
                      icon={CreditCard}
                      title="No saved payment method labels"
                      description="Add masked method labels to track which card or UPI handle pays which service."
                    />
                  ) : (
                    methods.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">{m.label}</span>
                            {m.isDefault && <Badge variant="default">Default</Badge>}
                            {m.mandateSupported && <Badge variant="success">UPI AutoPay / Mandate</Badge>}
                          </div>
                          <p className="text-muted-foreground">
                            {m.methodType.toUpperCase()}
                            {m.brand ? ` · ${m.brand}` : ''}
                            {m.last4 ? ` · •••• ${m.last4}` : ''}
                            {m.upiHandleMasked ? ` · ${m.upiHandleMasked}` : ''}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove ${m.label}`}
                          onClick={() => void handleDeleteMethod(m.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="type-h4">Add Payment Method Label</CardTitle>
                  <CardDescription>
                    Store display metadata safely for UPI, Card (last 4 only), or NetBanking.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleAddMethod(e)} className="space-y-3">
                    <FormField
                      label="Display Label"
                      required
                      placeholder="e.g., HDFC Millennia or Personal UPI"
                      value={methodLabel}
                      onChange={(e) => setMethodLabel(e.target.value)}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <span className="mb-1.5 block text-xs font-medium text-foreground">
                          Type
                        </span>
                        <DropdownSelect
                          value={methodType}
                          onValueChange={setMethodType}
                          options={METHOD_TYPE_OPTIONS}
                          ariaLabel="Payment method type"
                        />
                      </div>
                      <FormField
                        label="Network / Bank"
                        placeholder="Visa, HDFC, PhonePe"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                      />
                    </div>
                    {methodType === 'card' && (
                      <FormField
                        label="Last 4 digits only"
                        maxLength={4}
                        placeholder="4242"
                        value={last4}
                        onChange={(e) => setLast4(e.target.value)}
                      />
                    )}
                    {methodType === 'upi' && (
                      <FormField
                        label="Masked UPI Handle"
                        placeholder="pr***@okhdfcbank"
                        value={upiMasked}
                        onChange={(e) => setUpiMasked(e.target.value)}
                      />
                    )}
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={mandateSupported}
                        onChange={(e) => setMandateSupported(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>Supports recurring mandate (UPI AutoPay / e-Mandate)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={isDefaultMethod}
                        onChange={(e) => setIsDefaultMethod(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>Set as default label</span>
                    </label>
                    <Button type="submit" isLoading={isAddingMethod}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Masked Method</span>
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Guided Merchant-Direct Purchase Funnel Modal (Screens 1 - 8) */}
        <MerchantPurchaseFlowModal
          open={purchaseFlowOpen}
          onOpenChange={setPurchaseFlowOpen}
          userId={user?.id ?? null}
          subscription={purchaseTargetSub}
          merchantIntegration={
            purchaseTargetSub?.serviceId
              ? integrationByServiceId.get(purchaseTargetSub.serviceId) ?? null
              : null
          }
          paymentMethods={methods}
          userEmail={user?.email ?? undefined}
          onCompleted={() => void loadData()}
        />

        {/* Transaction Details & Audit Trail Modal (Screen 9) */}
        <Modal
          open={Boolean(selectedTransaction)}
          onOpenChange={(open) => !open && setSelectedTransaction(null)}
          title="Transaction Details &amp; Audit History"
          description="Audited payment record, verification source provenance, and immutable transition trail."
          className="max-w-xl"
        >
          {selectedTransaction && (() => {
            const sourceInfo = getPaymentVerificationSourceInfo(
              selectedTransaction.verificationSource,
            )
            return (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/60 p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {selectedTransaction.merchantName ||
                        (selectedTransaction.subscriptionId &&
                          subNameMap.get(selectedTransaction.subscriptionId)) ||
                        'Subscription Payment'}
                    </p>
                    <p className="text-muted-foreground">
                      {selectedTransaction.planName ? `${selectedTransaction.planName} · ` : ''}
                      Provider: {(selectedTransaction.provider ?? 'manual').toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={getStatusBadgeVariant(selectedTransaction.status)}>
                      {PAYMENT_STATUS_LABELS[selectedTransaction.status] ??
                        selectedTransaction.status}
                    </Badge>
                    <span className="font-numeric text-sm font-bold text-foreground">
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
                    <dd className="mt-0.5 font-medium text-foreground">
                      <Badge variant={sourceInfo.badgeVariant}>{sourceInfo.label}</Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Signature / Mandate</dt>
                    <dd className="font-medium text-foreground">
                      {selectedTransaction.providerSignatureVerified
                        ? 'HMAC Verified'
                        : 'Not Gateway Signed'}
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
                    <dt className="text-muted-foreground">Payment / Receipt Ref</dt>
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
                    <dt className="text-muted-foreground">Refund Status</dt>
                    <dd className="font-medium text-foreground">
                      {selectedTransaction.refundStatus
                        ? `${selectedTransaction.refundStatus}${selectedTransaction.refundReference ? ` (${selectedTransaction.refundReference})` : ''}`
                        : 'None'}
                    </dd>
                  </div>
                </dl>

                {selectedTransaction.failureReason && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                    <strong>Failure / Cancellation Note:</strong>{' '}
                    {selectedTransaction.failureReason}
                  </div>
                )}

                {selectedTransaction.notes && (
                  <p className="rounded-lg border border-border bg-surface-elevated/40 p-3 text-muted-foreground">
                    <strong className="text-foreground">Notes:</strong>{' '}
                    {selectedTransaction.notes}
                  </p>
                )}

                {/* Audit Trail */}
                <div className="space-y-2 rounded-xl border border-border/80 bg-surface-elevated/35 p-3">
                  <p className="font-semibold text-foreground">Payment Audit Trail</p>
                  {isLoadingAudit ? (
                    <p className="text-muted-foreground">Loading audit history...</p>
                  ) : selectedTxAuditLogs.length === 0 ? (
                    <p className="text-muted-foreground">
                      Created {formatShortDate(selectedTransaction.createdAt)}.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedTxAuditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-1.5 last:border-b-0 last:pb-0"
                        >
                          <span className="text-foreground">{log.summary}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatShortDate(log.createdAt)} · {log.actor}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  {selectedTransaction.provider === 'razorpay' &&
                    selectedTransaction.providerPaymentId &&
                    selectedTransaction.status !== 'refunded' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        isLoading={checkingRefundId === selectedTransaction.id}
                        onClick={() => void handleCheckRefund(selectedTransaction)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Check Refund Status</span>
                      </Button>
                    )}
                  {selectedTransaction.externalPortalUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={selectedTransaction.externalPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>Official Portal</span>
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
            )
          })()}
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
              ? 'Records an explicit manually entered confirmation (Manually recorded). Visually distinguished from gateway-verified payments.'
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
          description="Select any application already imported in your Subpilot workspace to bring into Payments, initiate official checkout, or record billing."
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
                        {inQueue && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setWorkspaceImportOpen(false)
                              openPurchaseFlowForSub(sub)
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {adapter.supportsInAppCheckout ? 'Pay Now' : 'Official Checkout'}
                            </span>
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
