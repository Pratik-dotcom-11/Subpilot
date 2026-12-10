import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DropdownSelect, Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  BILLING_CYCLE_LABELS,
  MERCHANT_INTEGRATION_LEVEL_LABELS,
  PAYMENT_STATUS_LABELS,
  ROUTES,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { gmailService, paymentService } from '@/services'
import type {
  MerchantIntegrationRecord,
  PaymentMethodRecord,
  PaymentTransactionRecord,
  SelectOption,
  ServicePlanRecord,
  Subscription,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'
import { sanitizeExternalHttpUrl } from '@/utils/validation'
import {
  buildCheckoutIdempotencyKey,
  buildOrderSummaryAmounts,
  getPaymentAdapter,
  getPaymentVerificationSourceInfo,
} from './adapters'

export type PurchaseStep =
  | 'plan_select'
  | 'order_summary'
  | 'payment_confirmation'
  | 'redirecting'
  | 'processing'
  | 'successful'
  | 'failed'
  | 'pending'

interface RazorpayCheckoutResponse {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

interface RazorpayCheckoutInstance {
  on?: (event: string, handler: (response: { error?: { description?: string } }) => void) => void
  open: () => void
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance
}

let razorpayScriptPromise: Promise<boolean> | null = null

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve(true)
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise<boolean>((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => resolve(Boolean((window as RazorpayWindow).Razorpay))
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }
  return razorpayScriptPromise
}

export interface MerchantPurchaseFlowModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string | null
  subscription?: Subscription | null
  initialPlan?: ServicePlanRecord | null
  availablePlans?: ServicePlanRecord[]
  merchantName?: string
  merchantLogoUrl?: string | null
  merchantWebsiteUrl?: string | null
  merchantIntegration?: MerchantIntegrationRecord | null
  paymentMethods: PaymentMethodRecord[]
  userEmail?: string
  onCompleted?: (result: {
    status: 'successful' | 'failed' | 'pending' | 'cancelled' | 'unverified'
    transaction?: PaymentTransactionRecord | null
    subscriptionId?: string | null
  }) => void
}

export function MerchantPurchaseFlowModal({
  open,
  onOpenChange,
  subscription,
  initialPlan,
  availablePlans,
  merchantName: merchantNameProp,
  merchantLogoUrl,
  merchantWebsiteUrl,
  merchantIntegration: integrationProp,
  paymentMethods,
  userEmail,
  onCompleted,
}: MerchantPurchaseFlowModalProps) {
  const [step, setStep] = useState<PurchaseStep>('plan_select')
  const [plans, setPlans] = useState<ServicePlanRecord[]>(availablePlans ?? [])
  const [selectedPlan, setSelectedPlan] = useState<ServicePlanRecord | null>(initialPlan ?? null)
  const [integration, setIntegration] = useState<MerchantIntegrationRecord | null>(
    integrationProp ?? null,
  )
  const [selectedMethodId, setSelectedMethodId] = useState('')
  const [authorizedChecked, setAuthorizedChecked] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [errorTitle, setErrorTitle] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [priceChangedNotice, setPriceChangedNotice] = useState<string | null>(null)
  const [verifiedTx, setVerifiedTx] = useState<PaymentTransactionRecord | null>(null)
  const [externalSessionInfo, setExternalSessionInfo] = useState<{
    transactionId: string
    orderReference: string
    checkoutUrl: string
  } | null>(null)
  const [externalRefInput, setExternalRefInput] = useState('')
  const [sessionIdempotencyKey, setSessionIdempotencyKey] = useState<string>('')

  const resolvedMerchantName =
    integration?.merchantName ||
    merchantNameProp ||
    subscription?.vendor ||
    subscription?.name ||
    'Merchant'

  // Reset modal flow whenever opened with a new target
  useEffect(() => {
    if (!open) return
    let active = true
    void Promise.resolve().then(() => {
      if (!active) return
      setErrorTitle(null)
      setErrorMessage(null)
      setPriceChangedNotice(null)
      setVerifiedTx(null)
      setExternalSessionInfo(null)
      setExternalRefInput('')
      setAuthorizedChecked(false)
      setIsBusy(false)
      setIntegration(integrationProp ?? null)

      const defaultMethod = paymentMethods.find((m) => m.isDefault) ?? paymentMethods[0]
      setSelectedMethodId(defaultMethod?.id ?? '')

      const initialList = availablePlans ?? []
      setPlans(initialList)

      if (initialPlan) {
        setSelectedPlan(initialPlan)
        setStep('order_summary')
        setSessionIdempotencyKey(
          buildCheckoutIdempotencyKey(initialPlan.id, new Date().toISOString().slice(0, 10)),
        )
      } else if (subscription) {
        setSelectedPlan(
          initialList.find((p) => p.id === subscription.planId) ?? initialList[0] ?? null,
        )
        setStep(initialList.length > 1 ? 'plan_select' : 'order_summary')
        setSessionIdempotencyKey(
          buildCheckoutIdempotencyKey(
            subscription.id,
            subscription.nextBillingDate || new Date().toISOString().slice(0, 10),
          ),
        )
      } else {
        setSelectedPlan(initialList[0] ?? null)
        setStep('plan_select')
      }
    })
    return () => {
      active = false
    }
  }, [open, initialPlan, subscription, availablePlans, integrationProp, paymentMethods])

  // Lazy-load plans & merchant integration record if not supplied by caller
  useEffect(() => {
    if (!open) return
    const svcId = initialPlan?.serviceId ?? subscription?.serviceId
    if (!svcId) return
    let active = true
    void Promise.all([
      availablePlans && availablePlans.length > 0
        ? Promise.resolve({ data: availablePlans, error: null })
        : gmailService.listServicePlans(svcId),
      integrationProp
        ? Promise.resolve({ data: [integrationProp], error: null })
        : paymentService.listMerchantIntegrations(),
    ]).then(([plansRes, intRes]) => {
      if (!active) return
      const loadedPlans = (plansRes.data ?? []).filter((p) => p.isActive)
      if (loadedPlans.length > 0 && (!availablePlans || availablePlans.length === 0)) {
        setPlans(loadedPlans)
        if (!initialPlan) {
          const matched =
            loadedPlans.find((p) => p.id === subscription?.planId) ?? loadedPlans[0] ?? null
          setSelectedPlan(matched)
        }
      }
      if (!integrationProp) {
        const matchedInt =
          (intRes.data ?? []).find((row) => row.serviceId === svcId) ?? null
        setIntegration(matchedInt)
      }
    })
    return () => {
      active = false
    }
  }, [open, initialPlan, subscription?.serviceId, subscription?.planId, availablePlans, integrationProp])

  const activeAmountCents = selectedPlan?.priceCents ?? subscription?.amountCents ?? 0
  const activeCurrency = selectedPlan?.currency ?? subscription?.currency ?? 'INR'
  const activeBillingCycle = selectedPlan?.billingCycle ?? subscription?.billingCycle ?? 'monthly'
  const activePlanName = selectedPlan?.planName ?? subscription?.planName ?? resolvedMerchantName

  const isDirectSandboxCapable = Boolean(
    integration?.integrationLevel === 'A_direct_authorized' ||
      selectedPlan?.supportsDirectCheckout ||
      subscription?.paymentIntegrationStatus === 'direct_razorpay',
  )

  const capability = useMemo(() => {
    const adapter = getPaymentAdapter(
      isDirectSandboxCapable ? 'direct_razorpay' : 'external_only',
      integration?.integrationLevel,
    )
    return adapter.describe(
      {
        name: resolvedMerchantName,
        vendor: resolvedMerchantName,
        websiteUrl:
          selectedPlan?.sourceUrl ??
          merchantWebsiteUrl ??
          subscription?.websiteUrl ??
          null,
        paymentIntegrationStatus: isDirectSandboxCapable ? 'direct_razorpay' : 'external_only',
      },
      integration,
    )
  }, [
    integration,
    isDirectSandboxCapable,
    merchantWebsiteUrl,
    resolvedMerchantName,
    selectedPlan?.sourceUrl,
    subscription?.websiteUrl,
  ])

  const summaryAmounts = useMemo(
    () =>
      buildOrderSummaryAmounts({
        priceCents: activeAmountCents,
        currency: activeCurrency,
        billingCycle: activeBillingCycle,
      }),
    [activeAmountCents, activeBillingCycle, activeCurrency],
  )

  const methodOptions: SelectOption<string>[] = useMemo(() => {
    const base = paymentMethods.map((m) => ({
      value: m.id,
      label: `${m.label}${m.last4 ? ` •••• ${m.last4}` : m.upiHandleMasked ? ` (${m.upiHandleMasked})` : ''}`,
    }))
    base.push({ value: '', label: 'Select payment instrument inside Razorpay Sandbox' })
    return base
  }, [paymentMethods])

  const handleLaunchCheckout = async () => {
    setErrorTitle(null)
    setErrorMessage(null)
    setPriceChangedNotice(null)
    setIsBusy(true)

    const idempotencyKey =
      sessionIdempotencyKey ||
      buildCheckoutIdempotencyKey(
        selectedPlan?.id ?? subscription?.id ?? 'order',
        new Date().toISOString().slice(0, 10),
      )

    if (capability.supportsInAppCheckout) {
      setStep('redirecting')
      const selectedMethod = paymentMethods.find((m) => m.id === selectedMethodId)
      const snapshot = selectedMethod
        ? `${selectedMethod.label}${selectedMethod.last4 ? ` •••• ${selectedMethod.last4}` : selectedMethod.upiHandleMasked ? ` (${selectedMethod.upiHandleMasked})` : ''}`
        : undefined

      const orderRes = await paymentService.createRazorpayOrder(
        {
          subscriptionId: subscription?.id,
          planId: selectedPlan?.id,
        },
        idempotencyKey,
        {
          mandateAuthorized: true,
          paymentMethodId: selectedMethod?.id,
          paymentMethodSnapshot: snapshot,
          expectedPriceCents: selectedPlan ? activeAmountCents : undefined,
        },
      )

      if (orderRes.error || !orderRes.data) {
        setIsBusy(false)
        if (orderRes.error?.code === 'PRICE_CHANGED') {
          setPriceChangedNotice(orderRes.error.message)
          setStep('order_summary')
          return
        }
        setErrorTitle('Checkout Unavailable')
        setErrorMessage(
          orderRes.error?.message ||
            'Unable to start Razorpay Sandbox checkout. Check provider configuration.',
        )
        setStep('failed')
        return
      }

      const loaded = await loadRazorpayCheckoutScript()
      const RazorpayCtor = (window as RazorpayWindow).Razorpay
      if (!loaded || !RazorpayCtor) {
        await paymentService.cancelRazorpayOrder(orderRes.data.transactionId)
        setIsBusy(false)
        setErrorTitle('Checkout Script Blocked')
        setErrorMessage(
          'Razorpay Checkout SDK could not load in your browser. Disable script blockers and try again.',
        )
        setStep('failed')
        return
      }

      const { orderId, keyId, amountCents, currency, transactionId, sandboxMode } = orderRes.data
      setStep('processing')

      const rz = new RazorpayCtor({
        key: keyId,
        amount: Math.max(100, amountCents),
        currency,
        name: resolvedMerchantName,
        description: `${activePlanName} (${sandboxMode ? 'Razorpay Sandbox' : 'Verified'})`,
        order_id: orderId,
        prefill: userEmail ? { email: userEmail } : undefined,
        theme: { color: '#7c3aed' },
        modal: {
          ondismiss: () => {
            void paymentService.cancelRazorpayOrder(transactionId).then(() => {
              setIsBusy(false)
              setErrorTitle('Checkout Cancelled')
              setErrorMessage(
                'You closed checkout before authorization. No charge was captured.',
              )
              setStep('pending')
              onCompleted?.({ status: 'cancelled', subscriptionId: subscription?.id })
            })
          },
        },
        handler: async (response: RazorpayCheckoutResponse) => {
          setStep('processing')
          const verifyRes = await paymentService.verifyRazorpayPayment({
            transactionId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            planId: selectedPlan?.id,
          })
          setIsBusy(false)
          if (verifyRes.error || !verifyRes.data) {
            setErrorTitle('Verification Failed')
            setErrorMessage(
              verifyRes.error?.message ||
                'Payment signature or provider confirmation could not be verified.',
            )
            setStep('failed')
            onCompleted?.({ status: 'failed', subscriptionId: subscription?.id })
            return
          }
          setVerifiedTx(verifyRes.data)
          setStep('successful')
          onCompleted?.({
            status: 'successful',
            transaction: verifyRes.data,
            subscriptionId: verifyRes.data.subscriptionId ?? subscription?.id,
          })
        },
      })

      rz.on?.('payment.failed', (failure) => {
        setIsBusy(false)
        setErrorTitle('Payment Declined')
        setErrorMessage(
          failure.error?.description || 'The payment provider reported a declined transaction.',
        )
        setStep('failed')
        onCompleted?.({ status: 'failed', subscriptionId: subscription?.id })
      })

      rz.open()
      return
    }

    // Level B / C: Official Merchant Checkout Redirect
    setStep('redirecting')
    const extRes = await paymentService.createExternalCheckoutSession(
      {
        subscriptionId: subscription?.id,
        planId: selectedPlan?.id,
      },
      idempotencyKey,
      {
        mandateAuthorized: true,
        expectedPriceCents: selectedPlan ? activeAmountCents : undefined,
      },
    )
    setIsBusy(false)

    if (extRes.error || !extRes.data) {
      if (extRes.error?.code === 'PRICE_CHANGED') {
        setPriceChangedNotice(extRes.error.message)
        setStep('order_summary')
        return
      }
      setErrorTitle('External Merchant Checkout Unavailable')
      setErrorMessage(
        extRes.error?.message ||
          `No verified official checkout URL is available for ${resolvedMerchantName}.`,
      )
      setStep('failed')
      return
    }

    setExternalSessionInfo({
      transactionId: extRes.data.transactionId,
      orderReference: extRes.data.orderReference,
      checkoutUrl: extRes.data.checkoutUrl,
    })

    const safeUrl = sanitizeExternalHttpUrl(extRes.data.checkoutUrl)
    if (safeUrl) {
      window.open(safeUrl, '_blank', 'noopener,noreferrer')
    }
    setStep('processing')
  }

  const handleConfirmExternalReturn = async (
    outcome: 'unverified_paid' | 'pending' | 'cancelled',
  ) => {
    if (!externalSessionInfo) return
    setIsBusy(true)
    const res = await paymentService.confirmExternalCheckoutResult({
      transactionId: externalSessionInfo.transactionId,
      outcome,
      externalReference: externalRefInput.trim() || undefined,
    })
    setIsBusy(false)
    if (res.error || !res.data) {
      setErrorTitle('Could not update session')
      setErrorMessage(res.error?.message || 'Unable to update external checkout status.')
      setStep('failed')
      return
    }
    setVerifiedTx(res.data)
    setStep('pending')
    onCompleted?.({
      status: outcome === 'cancelled' ? 'cancelled' : outcome === 'pending' ? 'pending' : 'unverified',
      transaction: res.data,
      subscriptionId: subscription?.id,
    })
  }

  return (
    <Modal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isBusy || step !== 'redirecting') onOpenChange(nextOpen)
      }}
      title={`${resolvedMerchantName} · Official Checkout`}
      description={capability.label}
      className="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Progress Pill Trail */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {[
            { id: 'plan_select', label: '1. Plan' },
            { id: 'order_summary', label: '2. Order Summary' },
            { id: 'payment_confirmation', label: '3. Authorization' },
            { id: 'processing', label: '4. Merchant Checkout' },
          ].map((item, idx) => {
            const isActive =
              step === item.id ||
              (item.id === 'processing' &&
                (step === 'redirecting' ||
                  step === 'successful' ||
                  step === 'failed' ||
                  step === 'pending'))
            return (
              <span
                key={item.id}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 font-medium transition-colors',
                  isActive
                    ? 'border-primary/45 bg-primary/15 text-foreground'
                    : 'border-border/70 bg-surface-elevated/40',
                )}
              >
                {idx > 0 ? '' : ''}
                {item.label}
              </span>
            )
          })}
        </div>

        {/* STEP 1: PLAN SELECTION */}
        {step === 'plan_select' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ServiceAvatar
                  name={resolvedMerchantName}
                  category={subscription?.category ?? 'productivity'}
                  websiteUrl={capability.officialPortalUrl}
                  logoUrl={merchantLogoUrl ?? subscription?.logoUrl}
                />
                <div>
                  <p className="text-sm font-semibold text-foreground">{resolvedMerchantName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {MERCHANT_INTEGRATION_LEVEL_LABELS[capability.integrationLevel]}
                  </p>
                </div>
              </div>
              <Badge variant={capability.supportsInAppCheckout ? 'success' : 'secondary'}>
                {capability.supportsInAppCheckout ? 'Sandbox Direct' : 'Official Portal'}
              </Badge>
            </div>

            {plans.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface-elevated/50 p-3.5 text-muted-foreground">
                No extra catalogue tiers loaded — proceeding with your tracked plan:{' '}
                <strong className="text-foreground">
                  {activePlanName} ({formatCurrencyFromCents(activeAmountCents, activeCurrency)})
                </strong>
                .
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {plans.map((p) => {
                  const selected = selectedPlan?.id === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlan(p)
                        setSessionIdempotencyKey(
                          buildCheckoutIdempotencyKey(p.id, new Date().toISOString().slice(0, 10)),
                        )
                      }}
                      className={cn(
                        'flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors',
                        selected
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-surface-elevated/40 hover:border-border/90',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{p.planName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {BILLING_CYCLE_LABELS[p.billingCycle]} · {p.regionCode}
                          </p>
                        </div>
                        <span className="font-numeric text-sm font-bold text-foreground">
                          {p.pricingUnavailable
                            ? 'Unavailable'
                            : formatCurrencyFromCents(p.priceCents, p.currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Source: {p.sourceLabel} · Verified {formatShortDate(p.lastVerifiedAt)}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => setStep('order_summary')}>
                <span>Continue to Order Summary</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 2: DETAILED ORDER SUMMARY */}
        {step === 'order_summary' && (
          <div className="space-y-3">
            {priceChangedNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-semibold">Verified Plan Price Updated</p>
                  <p className="mt-0.5 text-[11px] opacity-90">{priceChangedNotice}</p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-surface-elevated/60 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Order Summary
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    {resolvedMerchantName} — {activePlanName}
                  </p>
                </div>
                <Badge variant={capability.supportsInAppCheckout ? 'success' : 'warning'}>
                  {capability.supportsInAppCheckout ? 'Razorpay Sandbox' : 'External Official Portal'}
                </Badge>
              </div>

              <dl className="grid grid-cols-2 gap-2.5 border-t border-border/70 pt-3">
                <div>
                  <dt className="text-muted-foreground">Merchant Recipient</dt>
                  <dd className="font-medium text-foreground">{capability.merchantName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Billing Interval</dt>
                  <dd className="font-medium text-foreground">
                    {BILLING_CYCLE_LABELS[activeBillingCycle] ?? activeBillingCycle}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Plan Price</dt>
                  <dd className="font-numeric font-medium text-foreground">
                    {formatCurrencyFromCents(summaryAmounts.baseAmountCents, activeCurrency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Taxes &amp; Subpilot Fees</dt>
                  <dd className="font-medium text-foreground">₹0 platform fee</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Checkout Provider</dt>
                  <dd className="font-medium text-foreground">{capability.label}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Pricing Source</dt>
                  <dd className="font-medium text-foreground">
                    {selectedPlan?.sourceLabel ?? integration?.pricingSourceLabel ?? 'Subscription Ledger'}
                  </dd>
                </div>
              </dl>

              <div className="rounded-lg border border-border/70 bg-background/50 p-2.5 text-[11px] text-muted-foreground space-y-1">
                <p>
                  <strong className="text-foreground">Renewal Terms:</strong>{' '}
                  {summaryAmounts.renewalTerms}
                </p>
                <p>{summaryAmounts.taxNote}</p>
              </div>
            </div>

            {capability.limitations.length > 0 && (
              <div className="rounded-xl border border-border/80 bg-surface-elevated/35 p-3 text-[11px] text-muted-foreground">
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Merchant Integration Scope</span>
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {capability.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {plans.length > 1 ? (
                <Button type="button" variant="ghost" onClick={() => setStep('plan_select')}>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Change Plan</span>
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => setStep('payment_confirmation')}>
                  <span>Review Authorization</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: EXPLICIT PAYMENT CONFIRMATION */}
        {step === 'payment_confirmation' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-primary/35 bg-primary/10 p-3.5 space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Explicit Checkout Authorization Required</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2 text-[11px]">
                <p className="text-muted-foreground">
                  Paying Merchant:{' '}
                  <strong className="text-foreground">{capability.merchantName}</strong>
                </p>
                <p className="text-muted-foreground">
                  Total Amount:{' '}
                  <strong className="font-numeric text-foreground">
                    {formatCurrencyFromCents(summaryAmounts.totalAmountCents, activeCurrency)}
                  </strong>
                </p>
                <p className="text-muted-foreground">
                  Recurring / Mandate:{' '}
                  <strong className="text-foreground">
                    {activeBillingCycle === 'one_time'
                      ? 'One-time checkout'
                      : capability.supportsRecurringMandate
                        ? 'Recurring mandate supported (Sandbox)'
                        : 'Managed directly by merchant'}
                  </strong>
                </p>
                <p className="text-muted-foreground">
                  Destination:{' '}
                  <strong className="text-foreground">
                    {capability.supportsInAppCheckout
                      ? 'Razorpay India Sandbox Modal'
                      : capability.officialPortalUrl || 'Official Merchant Website'}
                  </strong>
                </p>
              </div>
              <p className="text-[11px] text-muted-foreground">{capability.complianceNotice}</p>
            </div>

            {capability.supportsInAppCheckout && (
              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-foreground">
                  Preferred Payment Instrument (Masked Metadata Only)
                </span>
                <DropdownSelect
                  value={selectedMethodId}
                  onValueChange={setSelectedMethodId}
                  options={methodOptions}
                  ariaLabel="Preferred payment instrument"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-elevated/40 p-3">
              <input
                type="checkbox"
                checked={authorizedChecked}
                onChange={(e) => setAuthorizedChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <span className="leading-relaxed text-muted-foreground">
                I confirm purchase details for{' '}
                <strong className="text-foreground">
                  {resolvedMerchantName} ({activePlanName})
                </strong>{' '}
                at{' '}
                <strong className="font-numeric text-foreground">
                  {formatCurrencyFromCents(summaryAmounts.totalAmountCents, activeCurrency)}
                </strong>
                .{' '}
                {capability.supportsInAppCheckout
                  ? 'I authorize opening Razorpay Sandbox checkout and logging this order under Payment Authorizations.'
                  : 'I understand Subpilot will redirect me to the official merchant site and never requests my merchant password.'}
              </span>
            </label>

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep('order_summary')}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={!authorizedChecked || isBusy}
                  isLoading={isBusy}
                  onClick={() => void handleLaunchCheckout()}
                >
                  {capability.supportsInAppCheckout ? (
                    <>
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Proceed to Razorpay Sandbox</span>
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Official Merchant Checkout</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 & 5: REDIRECTING / PROCESSING / EXTERNAL RETURN */}
        {(step === 'redirecting' || step === 'processing') && (
          <div className="space-y-4">
            {capability.supportsInAppCheckout ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface-elevated/50 py-8 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {step === 'redirecting'
                      ? `Preparing Official ${resolvedMerchantName} Order...`
                      : 'Completing & Verifying Payment Result...'}
                  </p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    Subpilot verifies every payment via HMAC-SHA256 signature and direct Razorpay server API lookup before marking any subscription active.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-border bg-surface-elevated/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Official Merchant Checkout Opened
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Order {externalSessionInfo?.orderReference || 'created'} · Complete your purchase securely on {resolvedMerchantName}.
                    </p>
                  </div>
                  {externalSessionInfo?.checkoutUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={externalSessionInfo.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>Re-open Site</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                </div>

                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] text-amber-100">
                  Subpilot never assumes a merchant return URL equals a paid subscription. After completing checkout on {resolvedMerchantName}, select your outcome below:
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-foreground">
                    Optional Merchant Invoice / Receipt Reference
                  </label>
                  <input
                    type="text"
                    value={externalRefInput}
                    onChange={(e) => setExternalRefInput(e.target.value)}
                    placeholder="e.g., INV-2026-8841 or UPI Ref"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  <Button
                    type="button"
                    size="sm"
                    isLoading={isBusy}
                    onClick={() => void handleConfirmExternalReturn('unverified_paid')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Completed (Unverified)</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    isLoading={isBusy}
                    onClick={() => void handleConfirmExternalReturn('pending')}
                  >
                    <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mark Pending</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    isLoading={isBusy}
                    onClick={() => void handleConfirmExternalReturn('cancelled')}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cancelled Checkout</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 6: PAYMENT SUCCESSFUL (VERIFIED) */}
        {step === 'successful' && verifiedTx && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                <p className="text-sm font-semibold">Payment Verified &amp; Confirmed</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Verified server-side with HMAC-SHA256 &amp; provider API parity. Your subscription status and renewal schedule have been synchronized.
              </p>
              <dl className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
                <div>
                  <dt className="text-muted-foreground">Payment ID</dt>
                  <dd className="font-mono text-foreground">{verifiedTx.providerPaymentId || '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Amount Paid</dt>
                  <dd className="font-numeric font-semibold text-foreground">
                    {formatCurrencyFromCents(verifiedTx.amountCents, verifiedTx.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Verification Source</dt>
                  <dd className="text-foreground">
                    {getPaymentVerificationSourceInfo(verifiedTx.verificationSource).label}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="text-foreground">
                    {PAYMENT_STATUS_LABELS[verifiedTx.status] ?? verifiedTx.status}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex justify-end gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.payments} onClick={() => onOpenChange(false)}>
                  View Payment Ledger
                </Link>
              </Button>
              <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        )}

        {/* STEP 7: PAYMENT FAILED / ERROR */}
        {step === 'failed' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="h-5 w-5" />
                <p className="text-sm font-semibold">{errorTitle || 'Payment Could Not Complete'}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                {errorMessage || 'Checkout failed or session expired before provider verification.'}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setSessionIdempotencyKey(
                    buildCheckoutIdempotencyKey(
                      selectedPlan?.id ?? subscription?.id ?? 'retry',
                      new Date().toISOString().slice(0, 10),
                    ),
                  )
                  setStep('payment_confirmation')
                }}
              >
                Retry Checkout Safely
              </Button>
            </div>
          </div>
        )}

        {/* STEP 8: PENDING / UNVERIFIED / CANCELLED OUTCOME */}
        {step === 'pending' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-300">
                <Clock3 className="h-5 w-5" />
                <p className="text-sm font-semibold">
                  {verifiedTx?.status === 'cancelled' || errorTitle === 'Checkout Cancelled'
                    ? 'Checkout Cancelled'
                    : verifiedTx?.status === 'pending'
                      ? 'Payment Pending Confirmation'
                      : 'External Checkout Recorded (Unverified)'}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                {errorMessage ||
                  verifiedTx?.notes ||
                  'Recorded accurately with honest verification provenance. Subpilot will only upgrade status to Merchant Verified / Payment Provider Verified when authoritative confirmation is received.'}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to={ROUTES.payments} onClick={() => onOpenChange(false)}>
                  Inspect in Payments
                </Link>
              </Button>
              <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
