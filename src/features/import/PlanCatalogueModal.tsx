import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BILLING_CYCLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { paymentService } from '@/services'
import type { DirectoryService, ServicePlanRecord } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'
import {
  describeProviderAdapter,
  filterPlansByRegion,
  REGION_LABELS,
} from './providerAdapters'
import {
  comparePlanWithBaseline,
  detectDefaultUserRegion,
  sortPlansWithRegionPriority,
} from './planComparison'

interface RazorpayCheckoutResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
}

function loadRazorpaySdk(): Promise<boolean> {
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

interface PlanCatalogueModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: DirectoryService | null
  plans: readonly ServicePlanRecord[]
  defaultCurrency?: string
  onTrackPlan: (service: DirectoryService, plan: ServicePlanRecord) => Promise<void>
  onCheckoutSuccess: (plan: ServicePlanRecord) => void
  onCheckoutError: (title: string, description: string, variant: 'warning' | 'error') => void
}

export function PlanCatalogueModal({
  open,
  onOpenChange,
  service,
  plans,
  defaultCurrency = 'INR',
  onTrackPlan,
  onCheckoutSuccess,
  onCheckoutError,
}: PlanCatalogueModalProps) {
  const defaultRegion = detectDefaultUserRegion(defaultCurrency)
  const activePlans = useMemo(() => plans.filter((p) => p.isActive), [plans])
  const availableRegions = useMemo(
    () => Array.from(new Set(activePlans.map((p) => p.regionCode))),
    [activePlans],
  )
  const [regionFilter, setRegionFilter] = useState<string>(
    availableRegions.includes(defaultRegion) ? defaultRegion : 'ALL',
  )
  const [compareBaselineId, setCompareBaselineId] = useState<string>('none')
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null)
  const [mandateAuthorized, setMandateAuthorized] = useState(false)

  const visiblePlans = useMemo(() => {
    if (!service) return []
    const effectiveFilter =
      regionFilter === 'ALL' || availableRegions.includes(regionFilter as ServicePlanRecord['regionCode'])
        ? regionFilter
        : 'ALL'
    return sortPlansWithRegionPriority(
      filterPlansByRegion(activePlans, effectiveFilter),
      defaultRegion,
    )
  }, [activePlans, availableRegions, defaultRegion, regionFilter, service])

  const compareBaselinePlan = useMemo(
    () => visiblePlans.find((p) => p.id === compareBaselineId) ?? visiblePlans[0] ?? null,
    [compareBaselineId, visiblePlans],
  )

  if (!service) return null
  const capability = describeProviderAdapter(service)

  const handleDirectCheckout = async (plan: ServicePlanRecord) => {
    if (!mandateAuthorized) {
      onCheckoutError(
        'Authorization Required',
        'Please confirm explicit payment & mandate authorization below before initiating checkout.',
        'warning',
      )
      return
    }
    setBusyPlanId(plan.id)
    const idempotencyKey = `plan_${plan.id}_${Math.floor(Date.now() / 60_000)}`
    const orderRes = await paymentService.createRazorpayOrder(
      { planId: plan.id },
      idempotencyKey,
      { mandateAuthorized: true },
    )

    if (orderRes.error || !orderRes.data) {
      setBusyPlanId(null)
      onCheckoutError(
        orderRes.error?.code === 'RAZORPAY_NOT_CONFIGURED'
          ? 'Razorpay Sandbox Credentials Required'
          : 'Checkout Unavailable',
        orderRes.error?.message ||
          'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Supabase Edge Function Secrets.',
        'warning',
      )
      return
    }

    const loaded = await loadRazorpaySdk()
    const RazorpayCtor = (window as RazorpayWindow).Razorpay
    if (!loaded || !RazorpayCtor) {
      setBusyPlanId(null)
      onCheckoutError('Checkout SDK blocked', 'Unable to load Razorpay Checkout JS.', 'error')
      return
    }

    const orderData = orderRes.data
    const rzp = new RazorpayCtor({
      key: orderData.keyId,
      amount: orderData.amountCents,
      currency: orderData.currency,
      name: 'Subpilot',
      description: `${service.name} — ${plan.planName}`,
      order_id: orderData.orderId,
      handler: async (response: RazorpayCheckoutResponse) => {
        const verifyRes = await paymentService.verifyRazorpayPayment({
          transactionId: orderData.transactionId,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
          planId: plan.id,
        })
        setBusyPlanId(null)
        if (verifyRes.error) {
          onCheckoutError('Verification Failed', verifyRes.error.message, 'error')
          return
        }
        onCheckoutSuccess(plan)
        onOpenChange(false)
      },
      modal: {
        ondismiss: () => {
          void paymentService.cancelRazorpayOrder(orderData.transactionId)
          setBusyPlanId(null)
        },
      },
      theme: { color: '#7C3AED' },
    })
    rzp.open()
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`${service.name} — Plans & Regional Pricing`}
      description="Verified plan catalogue with source citations and honest checkout capability."
      size="lg"
    >
      <div className="space-y-4">
        {/* Service Capability Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/60 p-3.5">
          <div className="flex items-center gap-3">
            <ServiceAvatar
              name={service.name}
              category={service.category}
              websiteUrl={service.officialBillingUrl}
              size="md"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{service.name}</span>
                <Badge variant={capability.supportsDirectCheckout ? 'success' : 'secondary'}>
                  {capability.title}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{capability.description}</p>
            </div>
          </div>

          {availableRegions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Globe2 className="mr-1 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              {availableRegions.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    regionFilter === reg
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  {REGION_LABELS[reg] ?? reg}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRegionFilter('ALL')}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  regionFilter === 'ALL'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                All
              </button>
            </div>
          )}
        </div>

        {/* Plans List with Part C Inline Comparison */}
        {visiblePlans.length > 1 && compareBaselinePlan && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-3 py-2 text-[11px]">
            <span className="font-medium text-muted-foreground">
              Compare price &amp; feature diffs against:
            </span>
            <select
              value={compareBaselinePlan.id}
              onChange={(e) => setCompareBaselineId(e.target.value)}
              aria-label="Baseline plan for comparison"
              className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
            >
              {visiblePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.planName} ({p.regionCode})
                </option>
              ))}
            </select>
          </div>
        )}

        {visiblePlans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            No active regional plans for {service.name} yet. Visit the official site or create a custom plan in Plan Catalogue.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visiblePlans.map((plan) => {
              const comp =
                compareBaselinePlan && visiblePlans.length > 1
                  ? comparePlanWithBaseline(
                      {
                        id: compareBaselinePlan.id,
                        planName: compareBaselinePlan.planName,
                        amountCents: compareBaselinePlan.priceCents,
                        currency: compareBaselinePlan.currency,
                        billingCycle: compareBaselinePlan.billingCycle,
                        features: compareBaselinePlan.features,
                        tierRank: compareBaselinePlan.tierRank,
                      },
                      plan,
                    )
                  : null

              return (
              <div
                key={plan.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-elevated/45 p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-foreground">{plan.planName}</p>
                        {comp && comp.changeDirection !== 'current' && comp.changeDirection !== 'unavailable' && (
                          <Badge
                            variant={
                              comp.changeDirection === 'upgrade'
                                ? 'default'
                                : comp.changeDirection === 'downgrade'
                                  ? 'success'
                                  : 'secondary'
                            }
                            className="text-[10px]"
                          >
                            {comp.changeDirection === 'upgrade'
                              ? 'Upgrade'
                              : comp.changeDirection === 'downgrade'
                                ? 'Downgrade'
                                : 'Switch'}
                            {comp.monthlyDiffCents !== null && comp.monthlyDiffCents !== 0
                              ? ` (${comp.monthlyDiffCents > 0 ? '+' : '-'}${formatCurrencyFromCents(Math.abs(comp.monthlyDiffCents), plan.currency)}/mo)`
                              : ''}
                          </Badge>
                        )}
                        {comp?.changeDirection === 'current' && (
                          <Badge variant="outline" className="text-[10px]">
                            Baseline
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {REGION_LABELS[plan.regionCode] ?? plan.regionCode} ·{' '}
                        {BILLING_CYCLE_LABELS[plan.billingCycle]}
                      </p>
                    </div>
                    {plan.pricingUnavailable ? (
                      <Badge variant="warning">Pricing Unavailable</Badge>
                    ) : (
                      <p className="font-numeric text-base font-bold text-foreground">
                        {formatCurrencyFromCents(plan.priceCents, plan.currency)}
                      </p>
                    )}
                  </div>

                  {plan.planDescription && (
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {plan.planDescription}
                    </p>
                  )}

                  {plan.features.length > 0 && (
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                    <a
                      href={plan.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <span>Source: {plan.sourceLabel}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <span>Updated {formatShortDate(plan.lastVerifiedAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {plan.supportsDirectCheckout && !plan.pricingUnavailable ? (
                    <Button
                      size="sm"
                      className="w-full"
                      isLoading={busyPlanId === plan.id}
                      onClick={() => void handleDirectCheckout(plan)}
                    >
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Purchase via Razorpay Sandbox</span>
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        className="flex-1"
                        isLoading={busyPlanId === plan.id}
                        onClick={async () => {
                          setBusyPlanId(plan.id)
                          await onTrackPlan(service, plan)
                          setBusyPlanId(null)
                          onOpenChange(false)
                        }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Track Plan in Subpilot</span>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={plan.sourceUrl} target="_blank" rel="noopener noreferrer">
                          <span>Official Site</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    </>
                  )}
                </div>
              </div>
              )
            })}
          </div>
        )}

        {visiblePlans.some((p) => p.supportsDirectCheckout && !p.pricingUnavailable) && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-primary/35 bg-primary/10 px-3 py-2.5 text-xs text-foreground">
            <input
              type="checkbox"
              checked={mandateAuthorized}
              onChange={(e) => setMandateAuthorized(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-primary"
            />
            <span>
              <strong className="font-semibold">Explicit Payment Authorization:</strong> I authorize Subpilot to
              create a verified Razorpay Sandbox checkout order (and UPI AutoPay / e-Mandate where applicable) for my
              selected plan.
            </span>
          </label>
        )}

        <p className="flex items-start gap-2 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-[11px] text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span>
            Pricing comes from official regional provider listings at the verified date shown above. Only plans marked{' '}
            <strong className="text-foreground">Authorized Sandbox Checkout</strong> process direct in-app purchases; other merchants require an official partnership and open cleanly on the merchant&apos;s site.
          </span>
        </p>
      </div>
    </Modal>
  )
}
