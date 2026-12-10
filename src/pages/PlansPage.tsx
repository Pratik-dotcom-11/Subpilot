import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  GitCompareArrows,
  Globe2,
  Layers,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  DropdownSelect,
  EmptyState,
  FormField,
  SectionAmbientGlow,
  ServiceAvatar,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  buildBaselineFromSubscription,
  comparePlanWithBaseline,
  detectDefaultUserRegion,
  identifyMatchingPlan,
  sortPlansWithRegionPriority,
  type RegionCode,
} from '@/features/import/planComparison'
import { REGION_LABELS } from '@/features/import/providerAdapters'
import { MerchantPurchaseFlowModal } from '@/features/payments'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { gmailService, intelligenceService, paymentService } from '@/services'
import type {
  DirectoryService,
  MerchantIntegrationRecord,
  PaymentMethodRecord,
  SelectOption,
  ServicePlanRecord,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

type PlansTab = 'browse' | 'compare' | 'admin'
type PlanBillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual'

const REGION_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'IN', label: 'India (INR)' },
  { value: 'US', label: 'United States (USD)' },
  { value: 'GB', label: 'United Kingdom (GBP)' },
  { value: 'EU', label: 'Europe (EUR)' },
  { value: 'CA', label: 'Canada (CAD)' },
  { value: 'AU', label: 'Australia (AUD)' },
  { value: 'ALL', label: 'All regions' },
]

const ADMIN_REGION_OPTIONS: readonly SelectOption<RegionCode>[] = [
  { value: 'IN', label: 'India (IN)' },
  { value: 'US', label: 'United States (US)' },
  { value: 'GB', label: 'United Kingdom (GB)' },
  { value: 'EU', label: 'Europe (EU)' },
  { value: 'CA', label: 'Canada (CA)' },
  { value: 'AU', label: 'Australia (AU)' },
]

const PLAN_CYCLE_OPTIONS: readonly SelectOption<PlanBillingCycle>[] = [
  { value: 'monthly', label: BILLING_CYCLE_LABELS.monthly },
  { value: 'annual', label: BILLING_CYCLE_LABELS.annual },
  { value: 'quarterly', label: BILLING_CYCLE_LABELS.quarterly },
  { value: 'half_yearly', label: BILLING_CYCLE_LABELS.half_yearly },
  { value: 'weekly', label: BILLING_CYCLE_LABELS.weekly },
]

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((c) => ({
  value: c,
  label: c,
}))

const TIER_RANK_OPTIONS: readonly SelectOption<string>[] = [
  { value: '1', label: 'Tier 1 — Starter / Mobile / Student' },
  { value: '2', label: 'Tier 2 — Standard / Individual' },
  { value: '3', label: 'Tier 3 — Family / Duo / Pro' },
  { value: '4', label: 'Tier 4 — Premium / Ultimate' },
]

export function PlansPage() {
  const location = useLocation()
  const { user } = useAuth()
  const { notify } = useNotifications()
  const { subscriptions, createSubscription, updateSubscription } = useSubscriptions()

  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search])
  const initialTabParam = searchParams.get('tab')
  const initialServiceParam = searchParams.get('service')

  const [activeTab, setActiveTab] = useState<PlansTab>(
    initialTabParam === 'compare' || initialTabParam === 'admin' ? initialTabParam : 'browse',
  )
  const [services, setServices] = useState<DirectoryService[]>([])
  const [plans, setPlans] = useState<ServicePlanRecord[]>([])
  const [merchantIntegrations, setMerchantIntegrations] = useState<MerchantIntegrationRecord[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([])
  const [purchaseTargetPlan, setPurchaseTargetPlan] = useState<ServicePlanRecord | null>(null)
  const [purchaseFlowOpen, setPurchaseFlowOpen] = useState(false)
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [defaultRegion, setDefaultRegion] = useState<RegionCode>('IN')
  const [regionFilter, setRegionFilter] = useState<string>('IN')
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [checkoutFilter, setCheckoutFilter] = useState<string>('all')
  const [showDisabledPlans, setShowDisabledPlans] = useState(false)

  // Comparison state (Part C & D)
  const [compareServiceId, setCompareServiceId] = useState<string>(initialServiceParam ?? '')
  const [customBaselinePlanId, setCustomBaselinePlanId] = useState<string>('auto')

  // Catalogue Administration form state (Part E)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)
  const [adminServiceId, setAdminServiceId] = useState<string>('')
  const [adminPlanName, setAdminPlanName] = useState('')
  const [adminPlanDesc, setAdminPlanDesc] = useState('')
  const [adminRegion, setAdminRegion] = useState<RegionCode>('IN')
  const [adminCurrency, setAdminCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [adminPriceInput, setAdminPriceInput] = useState('')
  const [adminCycle, setAdminCycle] = useState<PlanBillingCycle>('monthly')
  const [adminTierRank, setAdminTierRank] = useState('2')
  const [adminFeaturesInput, setAdminFeaturesInput] = useState('')
  const [adminSourceLabel, setAdminSourceLabel] = useState('')
  const [adminSourceUrl, setAdminSourceUrl] = useState('')
  const [adminPricingUnavailable, setAdminPricingUnavailable] = useState(false)
  const [isSavingAdmin, setIsSavingAdmin] = useState(false)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [trackingPlanId, setTrackingPlanId] = useState<string | null>(null)

  const loadCatalogue = useCallback(async () => {
    setIsLoadingData(true)
    const [svcRes, planRes, prefRes, intRes, methRes] = await Promise.all([
      gmailService.listDirectoryServices(),
      gmailService.listServicePlans(undefined, true),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      paymentService.listMerchantIntegrations(),
      paymentService.listPaymentMethods(user?.id ?? null),
    ])
    const svcList = svcRes.data ?? []
    const planList = planRes.data ?? []
    setServices(svcList)
    setPlans(planList)
    setMerchantIntegrations(intRes.data ?? [])
    setPaymentMethods(methRes.data ?? [])

    if (prefRes.data) {
      const detected = detectDefaultUserRegion(
        prefRes.data.defaultCurrency,
        prefRes.data.timezone,
      )
      setDefaultRegion(detected)
      setRegionFilter((prev) => (prev === 'IN' && detected !== 'IN' ? detected : prev))
    }

    setCompareServiceId((prev) => {
      if (prev && svcList.some((s) => s.id === prev)) return prev
      return initialServiceParam && svcList.some((s) => s.id === initialServiceParam)
        ? initialServiceParam
        : svcList.find((s) => s.slug === 'netflix')?.id ?? svcList[0]?.id ?? ''
    })
    setAdminServiceId((prev) => prev || svcList[0]?.id || '')
    setIsLoadingData(false)
  }, [initialServiceParam, user?.email, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadCatalogue()
    })
    return () => {
      active = false
    }
  }, [loadCatalogue])

  const serviceMap = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services],
  )

  const filteredBrowsePlans = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matching = plans.filter((plan) => {
      if (!showDisabledPlans && !plan.isActive) return false
      if (regionFilter !== 'ALL' && plan.regionCode !== regionFilter) return false
      if (checkoutFilter === 'direct' && !plan.supportsDirectCheckout) return false
      if (checkoutFilter === 'external' && plan.supportsDirectCheckout) return false
      const svc = serviceMap.get(plan.serviceId)
      if (categoryFilter !== 'all' && svc?.category !== categoryFilter) return false
      if (!q) return true
      return `${svc?.name ?? ''} ${plan.planName} ${plan.planDescription ?? ''} ${plan.features.join(' ')} ${plan.sourceLabel}`
        .toLowerCase()
        .includes(q)
    })
    return sortPlansWithRegionPriority(matching, defaultRegion)
  }, [categoryFilter, checkoutFilter, defaultRegion, plans, query, regionFilter, serviceMap, showDisabledPlans])

  // Comparison calculations (Part C & Part D)
  const compareService = serviceMap.get(compareServiceId) ?? null
  const compareServicePlans = useMemo(() => {
    if (!compareService) return []
    const svcPlans = plans.filter((p) => p.serviceId === compareService.id && p.isActive)
    return sortPlansWithRegionPriority(svcPlans, defaultRegion)
  }, [compareService, defaultRegion, plans])

  const existingSubForCompare = useMemo(() => {
    if (!compareService) return null
    const lowerName = compareService.name.toLowerCase()
    return (
      subscriptions.find(
        (sub) =>
          !sub.archivedAt &&
          (sub.serviceId === compareService.id || sub.name.toLowerCase() === lowerName),
      ) ?? null
    )
  }, [compareService, subscriptions])

  const identifiedPlanResult = useMemo(() => {
    if (!existingSubForCompare) return null
    return identifyMatchingPlan(compareServicePlans, {
      planId: existingSubForCompare.planId,
      planName: existingSubForCompare.planName,
      amountCents: existingSubForCompare.amountCents,
      currency: existingSubForCompare.currency,
      billingCycle: existingSubForCompare.billingCycle,
    })
  }, [compareServicePlans, existingSubForCompare])

  const compareBaseline = useMemo(() => {
    if (customBaselinePlanId !== 'auto') {
      const explicitPlan = compareServicePlans.find((p) => p.id === customBaselinePlanId)
      if (explicitPlan) {
        return {
          id: explicitPlan.id,
          planName: `${explicitPlan.planName} (${explicitPlan.regionCode})`,
          amountCents: explicitPlan.priceCents,
          currency: explicitPlan.currency,
          billingCycle: explicitPlan.billingCycle,
          features: explicitPlan.features,
          tierRank: explicitPlan.tierRank,
          pricingUnavailable: explicitPlan.pricingUnavailable,
        }
      }
    }
    if (existingSubForCompare) {
      return buildBaselineFromSubscription(existingSubForCompare, compareServicePlans)
    }
    const firstPlan = compareServicePlans[0]
    if (!firstPlan) return null
    return {
      id: firstPlan.id,
      planName: `${firstPlan.planName} (${firstPlan.regionCode})`,
      amountCents: firstPlan.priceCents,
      currency: firstPlan.currency,
      billingCycle: firstPlan.billingCycle,
      features: firstPlan.features,
      tierRank: firstPlan.tierRank,
      pricingUnavailable: firstPlan.pricingUnavailable,
    }
  }, [compareServicePlans, customBaselinePlanId, existingSubForCompare])

  const comparisonRows = useMemo(() => {
    if (!compareBaseline) return []
    return compareServicePlans.map((plan) => comparePlanWithBaseline(compareBaseline, plan))
  }, [compareBaseline, compareServicePlans])

  const handleTrackOrSwitchPlan = async (plan: ServicePlanRecord) => {
    const svc = serviceMap.get(plan.serviceId)
    if (!svc) return
    setTrackingPlanId(plan.id)

    const existing = subscriptions.find(
      (s) =>
        !s.archivedAt &&
        (s.serviceId === svc.id || s.name.toLowerCase() === svc.name.toLowerCase()),
    )

    if (existing) {
      const updRes = await updateSubscription(existing.id, {
        serviceId: svc.id,
        planId: plan.id,
        planName: plan.planName,
        amountCents: plan.priceCents,
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        statusSource: 'user_confirmed',
      })
      setTrackingPlanId(null)
      if (updRes.error) {
        notify({ title: 'Update failed', description: updRes.error.message, variant: 'error' })
        return
      }
      await paymentService.appendActivityLog(
        user?.id ?? null,
        existing.id,
        'plan_switched',
        `Connected plan catalogue: ${plan.planName} (${plan.regionCode})`,
        'user',
      )
      notify({
        title: `${svc.name} connected to ${plan.planName}`,
        description: 'Updated subscription plan & regional pricing cleanly.',
        variant: 'success',
      })
      return
    }

    const nextDate = new Date()
    nextDate.setDate(nextDate.getDate() + 30)
    const createRes = await createSubscription({
      name: svc.name,
      vendor: svc.name,
      serviceId: svc.id,
      planId: plan.id,
      planName: plan.planName,
      category: svc.category,
      amountCents: plan.priceCents,
      currency: plan.currency,
      billingCycle: plan.billingCycle,
      status: 'active',
      statusSource: 'user_confirmed',
      nextBillingDate: nextDate.toISOString().slice(0, 10),
      source: 'directory',
      paymentIntegrationStatus: svc.supportsDirectPayment ? 'direct_razorpay' : 'external_only',
      evidenceStatus: 'external_unverified',
      logoUrl: svc.logoUrl,
      websiteUrl: plan.sourceUrl || svc.officialBillingUrl,
    })
    setTrackingPlanId(null)
    if (createRes.error || !createRes.data) {
      notify({
        title: 'Import failed',
        description: createRes.error?.message || 'Unable to track selected plan.',
        variant: 'error',
      })
      return
    }
    notify({
      title: `${svc.name} (${plan.planName}) added`,
      description: 'Imported with linked catalogue plan into your workspace.',
      variant: 'success',
    })
  }

  const startEditPlanInAdmin = (plan: ServicePlanRecord) => {
    const isUserOwned = Boolean(plan.userId && plan.userId === user?.id)
    setEditingPlanId(isUserOwned ? plan.id : null)
    setAdminServiceId(plan.serviceId)
    setAdminPlanName(isUserOwned ? plan.planName : `${plan.planName} (Custom)`)
    setAdminPlanDesc(plan.planDescription ?? '')
    setAdminRegion(plan.regionCode)
    setAdminCurrency(plan.currency)
    setAdminPriceInput((plan.priceCents / 100).toFixed(2).replace(/\.00$/, ''))
    setAdminCycle((plan.billingCycle as PlanBillingCycle) || 'monthly')
    setAdminTierRank(String(plan.tierRank || 2))
    setAdminFeaturesInput(plan.features.join(', '))
    setAdminSourceLabel(plan.sourceLabel)
    setAdminSourceUrl(plan.sourceUrl)
    setAdminPricingUnavailable(plan.pricingUnavailable)
    setAdminError(null)
    setActiveTab('admin')
  }

  const handleSaveAdminPlan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAdminError(null)
    if (!adminServiceId || !adminPlanName.trim()) {
      setAdminError('Service and Plan name are required.')
      return
    }
    const parsedPrice = adminPricingUnavailable
      ? 0
      : Number.parseFloat(adminPriceInput || '0')
    if (!adminPricingUnavailable && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
      setAdminError('Enter a valid non-negative price or mark pricing as unavailable.')
      return
    }
    const parsedFeatures = adminFeaturesInput
      .split(/[,\n]+/)
      .map((f) => f.trim())
      .filter(Boolean)

    setIsSavingAdmin(true)
    const svc = serviceMap.get(adminServiceId)
    const fallbackUrl = svc?.websiteUrl ?? svc?.officialBillingUrl ?? 'https://subpilot-navy.vercel.app'

    const res = editingPlanId
      ? await gmailService.updateCatalogPlan(editingPlanId, {
          planName: adminPlanName.trim(),
          planDescription: adminPlanDesc.trim() || null,
          billingCycle: adminCycle,
          regionCode: adminRegion,
          currency: adminCurrency,
          priceCents: Math.round(parsedPrice * 100),
          features: parsedFeatures,
          sourceLabel: adminSourceLabel.trim() || 'Verified Manual Catalogue',
          sourceUrl: adminSourceUrl.trim() || fallbackUrl,
          pricingUnavailable: adminPricingUnavailable,
          tierRank: Number.parseInt(adminTierRank, 10) || 2,
        })
      : await gmailService.createCatalogPlan(user?.id ?? null, {
          serviceId: adminServiceId,
          planName: adminPlanName.trim(),
          planDescription: adminPlanDesc.trim() || null,
          billingCycle: adminCycle,
          regionCode: adminRegion,
          currency: adminCurrency,
          priceCents: Math.round(parsedPrice * 100),
          features: parsedFeatures,
          sourceLabel: adminSourceLabel.trim() || 'Verified Manual Catalogue',
          sourceUrl: adminSourceUrl.trim() || fallbackUrl,
          pricingUnavailable: adminPricingUnavailable,
          tierRank: Number.parseInt(adminTierRank, 10) || 2,
        })

    setIsSavingAdmin(false)
    if (res.error) {
      setAdminError(res.error.message)
      return
    }

    notify({
      title: editingPlanId ? 'Catalogue plan updated' : 'Catalogue plan created',
      description: 'Saved directly to Supabase with timestamp & source attribution.',
      variant: 'success',
    })
    setEditingPlanId(null)
    setAdminPlanName('')
    setAdminPlanDesc('')
    setAdminPriceInput('')
    setAdminFeaturesInput('')
    setAdminPricingUnavailable(false)
    void loadCatalogue()
  }

  const handleTogglePlanActive = async (plan: ServicePlanRecord) => {
    const res = await gmailService.updateCatalogPlan(plan.id, { isActive: !plan.isActive })
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: plan.isActive ? `${plan.planName} disabled` : `${plan.planName} re-enabled`,
      variant: 'info',
    })
    void loadCatalogue()
  }

  const handleDeleteUserPlan = async (plan: ServicePlanRecord) => {
    const res = await gmailService.deleteCatalogPlan(plan.id)
    if (res.error) {
      notify({ title: 'Delete failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${plan.planName} deleted`, variant: 'info' })
    void loadCatalogue()
  }

  const userManagedPlans = useMemo(
    () => plans.filter((p) => Boolean(p.userId && p.userId === user?.id)),
    [plans, user?.id],
  )

  return (
    <AppLayout
      title="Subscription Plans"
      subtitle="Explore verified regional subscription plans (India/INR first), compare tiers & features, or administer your backend catalogue."
    >
      <div className="relative space-y-6">
        <SectionAmbientGlow tone="dual" />

        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Plan catalogue views"
          className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
        >
          {[
            { id: 'browse' as const, label: `Plan Directory (${plans.filter((p) => p.isActive).length})`, icon: Globe2 },
            { id: 'compare' as const, label: 'Compare Plans', icon: GitCompareArrows },
            {
              id: 'admin' as const,
              label: `Catalogue Admin (${userManagedPlans.length})`,
              icon: SlidersHorizontal,
            },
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

        {/* TAB 1: PLAN DIRECTORY & REGIONAL PRICING */}
        {activeTab === 'browse' && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="type-h4 flex items-center gap-2">
                    <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" />
                    Regional Plan Directory
                  </CardTitle>
                  <CardDescription>
                    Prioritizes your detected region ({REGION_LABELS[defaultRegion] ?? defaultRegion}). Every displayed price carries a traceable source and verification date.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={showDisabledPlans ? 'default' : 'outline'}
                    onClick={() => setShowDisabledPlans((v) => !v)}
                  >
                    {showDisabledPlans ? 'Hide Disabled' : 'Include Disabled'}
                  </Button>
                  <Button size="sm" onClick={() => setActiveTab('admin')}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Plan</span>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <FormField
                  label="Search plans & features"
                  placeholder="Search Netflix 4K, Student, ChatGPT INR, Copilot..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Region &amp; Currency</span>
                  <DropdownSelect
                    value={regionFilter}
                    onValueChange={setRegionFilter}
                    options={REGION_OPTIONS}
                    ariaLabel="Filter plans by region"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Category</span>
                  <DropdownSelect
                    value={categoryFilter}
                    onValueChange={setCategoryFilter}
                    options={[
                      { value: 'all', label: 'All categories' },
                      ...(Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [string, string][]).map(
                        ([value, label]) => ({ value, label }),
                      ),
                    ]}
                    ariaLabel="Filter plans by category"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Checkout Support</span>
                  <DropdownSelect
                    value={checkoutFilter}
                    onValueChange={setCheckoutFilter}
                    options={[
                      { value: 'all', label: 'All plans' },
                      { value: 'direct', label: 'Direct Sandbox Checkout' },
                      { value: 'external', label: 'External Website Only' },
                    ]}
                    ariaLabel="Filter plans by checkout availability"
                  />
                </div>
              </div>

              {isLoadingData ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Loading live plan catalogue from Supabase...
                </p>
              ) : filteredBrowsePlans.length === 0 ? (
                <EmptyState
                  icon={Globe2}
                  title="No plans matched this region filter"
                  description="Switch Region to All regions to see global plans, or add a custom regional plan in Catalogue Admin."
                  action={
                    <Button size="sm" onClick={() => setRegionFilter('ALL')}>
                      Show All Regions
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredBrowsePlans.map((plan) => {
                    const svc = serviceMap.get(plan.serviceId)
                    if (!svc) return null
                    const isTracked = subscriptions.some(
                      (s) =>
                        !s.archivedAt &&
                        (s.planId === plan.id ||
                          (s.serviceId === svc.id && s.planName?.toLowerCase() === plan.planName.toLowerCase())),
                    )
                    return (
                      <div
                        key={plan.id}
                        className={cn(
                          'flex flex-col justify-between gap-3 rounded-xl border bg-surface-elevated/60 p-4',
                          !plan.isActive ? 'opacity-65 border-dashed border-border' : 'border-border',
                        )}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <ServiceAvatar
                                name={svc.name}
                                category={svc.category}
                                websiteUrl={svc.websiteUrl ?? svc.officialBillingUrl}
                                logoUrl={svc.logoUrl}
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-muted-foreground">
                                    {svc.name}
                                  </span>
                                  {isTracked && <Badge variant="success">Your Plan</Badge>}
                                  {!plan.isActive && <Badge variant="outline">Disabled</Badge>}
                                </div>
                                <p className="text-sm font-semibold text-foreground">{plan.planName}</p>
                              </div>
                            </div>
                            {plan.pricingUnavailable ? (
                              <Badge variant="warning">Unavailable</Badge>
                            ) : (
                              <div className="text-right">
                                <p className="font-numeric text-base font-bold text-foreground">
                                  {formatCurrencyFromCents(plan.priceCents, plan.currency)}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  {BILLING_CYCLE_LABELS[plan.billingCycle]} · {plan.regionCode}
                                </p>
                              </div>
                            )}
                          </div>

                          {plan.planDescription && (
                            <p className="text-xs leading-relaxed text-muted-foreground">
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

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <Badge variant={plan.supportsDirectCheckout ? 'success' : 'secondary'}>
                              {plan.supportsDirectCheckout ? 'Direct Sandbox' : 'External Site'}
                            </Badge>
                            <Badge variant="outline" className="text-[10px]">
                              {REGION_LABELS[plan.regionCode] ?? plan.regionCode}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                            <a
                              href={plan.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <span>{plan.sourceLabel}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                            <span>Updated {formatShortDate(plan.lastVerifiedAt)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <Button
                            size="sm"
                            variant={plan.supportsDirectCheckout ? 'default' : 'outline'}
                            disabled={plan.pricingUnavailable}
                            onClick={() => {
                              setPurchaseTargetPlan(plan)
                              setPurchaseFlowOpen(true)
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{plan.supportsDirectCheckout ? 'Purchase' : 'Checkout'}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={trackingPlanId === plan.id}
                            onClick={() => void handleTrackOrSwitchPlan(plan)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isTracked ? 'Tracked' : 'Track'}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setCompareServiceId(svc.id)
                              setActiveTab('compare')
                            }}
                          >
                            Compare
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => startEditPlanInAdmin(plan)}
                            aria-label={`Customize ${plan.planName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 2: PLAN COMPARISON MATRIX (PART C & PART D) */}
        {activeTab === 'compare' && (
          <Card>
            <CardHeader>
              <CardTitle className="type-h4 flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-primary" aria-hidden="true" />
                Compare Service Plans Side-by-Side
              </CardTitle>
              <CardDescription>
                Inspect price differences per month, billing frequencies, feature differences, and upgrade or downgrade options against your current plan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Select Application</span>
                  <DropdownSelect
                    value={compareServiceId}
                    onValueChange={(id) => {
                      setCompareServiceId(id)
                      setCustomBaselinePlanId('auto')
                    }}
                    options={services.map((s) => ({ value: s.id, label: s.name }))}
                    ariaLabel="Select service to compare plans"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-foreground">Baseline / Current Plan</span>
                  <DropdownSelect
                    value={customBaselinePlanId}
                    onValueChange={setCustomBaselinePlanId}
                    options={[
                      {
                        value: 'auto',
                        label: existingSubForCompare
                          ? `Your Subscription: ${existingSubForCompare.planName || existingSubForCompare.name}`
                          : 'Default First Catalogue Plan',
                      },
                      ...compareServicePlans.map((p) => ({
                        value: p.id,
                        label: `${p.planName} (${p.regionCode}) — ${p.pricingUnavailable ? 'Unavailable' : formatCurrencyFromCents(p.priceCents, p.currency)}`,
                      })),
                    ]}
                    ariaLabel="Baseline plan selector"
                  />
                </div>
              </div>

              {/* Part D Connection Status Notice */}
              {existingSubForCompare && identifiedPlanResult && (
                <div
                  className={cn(
                    'flex items-start gap-2 rounded-xl border p-3.5 text-xs',
                    identifiedPlanResult.matchedPlan
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-foreground'
                      : 'border-amber-500/30 bg-amber-500/10 text-foreground',
                  )}
                >
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      {identifiedPlanResult.matchedPlan
                        ? `Connected Imported Subscription Plan: ${identifiedPlanResult.matchedPlan.planName}`
                        : `Unmatched Plan for ${existingSubForCompare.name}`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {identifiedPlanResult.reason}
                    </p>
                  </div>
                </div>
              )}

              {!compareBaseline || comparisonRows.length === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No plans available to compare for this service"
                  description="Add regional plans for this application in Catalogue Admin to enable side-by-side comparison."
                  action={
                    <Button size="sm" onClick={() => setActiveTab('admin')}>
                      Add Plan in Admin
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {comparisonRows.map(({ candidate, monthlyDiffCents, monthlyDiffPercent, currencyMismatch, addedFeatures, removedFeatures, changeDirection }) => (
                    <div
                      key={candidate.id}
                      className={cn(
                        'flex flex-col justify-between gap-3 rounded-xl border p-4',
                        changeDirection === 'current'
                          ? 'border-primary bg-primary/5'
                          : 'border-border bg-surface-elevated/55',
                      )}
                    >
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{candidate.planName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {REGION_LABELS[candidate.regionCode] ?? candidate.regionCode} ·{' '}
                              {BILLING_CYCLE_LABELS[candidate.billingCycle]}
                            </p>
                          </div>
                          <Badge
                            variant={
                              changeDirection === 'current'
                                ? 'default'
                                : changeDirection === 'upgrade'
                                  ? 'warning'
                                  : changeDirection === 'downgrade'
                                    ? 'success'
                                    : changeDirection === 'unavailable'
                                      ? 'outline'
                                      : 'secondary'
                            }
                          >
                            {changeDirection === 'current'
                              ? 'Current Baseline'
                              : changeDirection === 'upgrade'
                                ? 'Upgrade'
                                : changeDirection === 'downgrade'
                                  ? 'Downgrade'
                                  : changeDirection === 'unavailable'
                                    ? 'Pricing Unavailable'
                                    : 'Alternative'}
                          </Badge>
                        </div>

                        {!candidate.pricingUnavailable ? (
                          <div className="rounded-lg border border-border/70 bg-background/60 p-2.5">
                            <p className="font-numeric text-lg font-bold text-foreground">
                              {formatCurrencyFromCents(candidate.priceCents, candidate.currency)}
                              <span className="text-xs font-normal text-muted-foreground">
                                /{BILLING_CYCLE_LABELS[candidate.billingCycle].toLowerCase()}
                              </span>
                            </p>
                            {changeDirection !== 'current' && (
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {currencyMismatch
                                  ? `Different region currency (${candidate.currency} vs ${compareBaseline.currency})`
                                  : monthlyDiffCents !== null && monthlyDiffCents !== 0
                                    ? `${monthlyDiffCents > 0 ? '+' : '-'}${formatCurrencyFromCents(Math.abs(monthlyDiffCents), candidate.currency)}/mo (${monthlyDiffPercent !== null ? `${monthlyDiffPercent > 0 ? '+' : ''}${monthlyDiffPercent}%` : ''})`
                                    : 'Same monthly equivalent cost'}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-foreground">
                            Official regional pricing unavailable — verified {formatShortDate(candidate.lastVerifiedAt)}
                          </div>
                        )}

                        {addedFeatures.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                              + Additional / Included Features
                            </p>
                            {addedFeatures.map((f, idx) => (
                              <p key={idx} className="text-[11px] text-foreground">
                                + {f}
                              </p>
                            ))}
                          </div>
                        )}

                        {removedFeatures.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              − Not in this tier
                            </p>
                            {removedFeatures.map((f, idx) => (
                              <p key={idx} className="text-[11px] text-muted-foreground line-through">
                                {f}
                              </p>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                          <a
                            href={candidate.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <span>{candidate.sourceLabel}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <span>{formatShortDate(candidate.lastVerifiedAt)}</span>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant={changeDirection === 'current' ? 'outline' : 'default'}
                        isLoading={trackingPlanId === candidate.id}
                        disabled={changeDirection === 'current'}
                        onClick={() => void handleTrackOrSwitchPlan(candidate)}
                      >
                        {changeDirection === 'current'
                          ? 'Active Baseline'
                          : existingSubForCompare
                            ? 'Confirm & Switch Plan'
                            : 'Import This Plan'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 3: CATALOGUE ADMINISTRATION (PART E) */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="type-h4 flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                      {editingPlanId ? 'Edit Catalogue Plan' : 'Create or Customize Regional Plan'}
                    </CardTitle>
                    <CardDescription>
                      Maintainable Supabase catalogue backed by RLS: add regional pricing, update sources &amp; timestamps, or disable outdated plans.
                    </CardDescription>
                  </div>
                  {editingPlanId && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingPlanId(null)
                        setAdminPlanName('')
                        setAdminPlanDesc('')
                        setAdminPriceInput('')
                      }}
                    >
                      Cancel Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e) => void handleSaveAdminPlan(e)} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <span className="block text-sm font-medium text-foreground">Application</span>
                      <DropdownSelect
                        value={adminServiceId}
                        onValueChange={setAdminServiceId}
                        options={services.map((s) => ({ value: s.id, label: s.name }))}
                        ariaLabel="Target service"
                      />
                    </div>
                    <FormField
                      label="Plan Name"
                      required
                      placeholder="e.g. Premium 4K, Pro Annual"
                      value={adminPlanName}
                      onChange={(e) => setAdminPlanName(e.target.value)}
                    />
                    <div className="space-y-1.5">
                      <span className="block text-sm font-medium text-foreground">Tier Level</span>
                      <DropdownSelect
                        value={adminTierRank}
                        onValueChange={setAdminTierRank}
                        options={TIER_RANK_OPTIONS}
                        ariaLabel="Plan tier rank"
                      />
                    </div>
                  </div>

                  <FormField
                    label="Plan Description"
                    placeholder="Concise summary of screen quality, AI quotas, or included seats..."
                    value={adminPlanDesc}
                    onChange={(e) => setAdminPlanDesc(e.target.value)}
                  />

                  <div className="grid gap-4 sm:grid-cols-4">
                    <div className="space-y-1.5">
                      <span className="block text-sm font-medium text-foreground">Region</span>
                      <DropdownSelect
                        value={adminRegion}
                        onValueChange={(v) => setAdminRegion(v as RegionCode)}
                        options={ADMIN_REGION_OPTIONS}
                        ariaLabel="Regional availability"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <span className="block text-sm font-medium text-foreground">Currency</span>
                      <DropdownSelect
                        value={adminCurrency}
                        onValueChange={setAdminCurrency}
                        options={CURRENCY_OPTIONS}
                        ariaLabel="Plan currency"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <span className="block text-sm font-medium text-foreground">Billing Interval</span>
                      <DropdownSelect
                        value={adminCycle}
                        onValueChange={(v) => setAdminCycle(v as PlanBillingCycle)}
                        options={PLAN_CYCLE_OPTIONS}
                        ariaLabel="Billing interval"
                      />
                    </div>
                    <FormField
                      label="Price"
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={adminPricingUnavailable}
                      placeholder="649"
                      value={adminPricingUnavailable ? '0' : adminPriceInput}
                      onChange={(e) => setAdminPriceInput(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      label="Pricing Source Label"
                      placeholder="e.g. Official Netflix India Pricing Page"
                      value={adminSourceLabel}
                      onChange={(e) => setAdminSourceLabel(e.target.value)}
                    />
                    <FormField
                      label="Official Plan / Pricing URL"
                      type="url"
                      placeholder="https://help.netflix.com/en/node/24926"
                      value={adminSourceUrl}
                      onChange={(e) => setAdminSourceUrl(e.target.value)}
                    />
                  </div>

                  <FormField
                    label="Features (comma separated)"
                    placeholder="4K Ultra HD, 4 devices, Offline downloads"
                    value={adminFeaturesInput}
                    onChange={(e) => setAdminFeaturesInput(e.target.value)}
                  />

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={adminPricingUnavailable}
                      onChange={(e) => setAdminPricingUnavailable(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Mark pricing as temporarily unavailable / unverified for this region</span>
                  </label>

                  {adminError && (
                    <p className="text-xs font-medium text-destructive">{adminError}</p>
                  )}

                  <div className="flex justify-end">
                    <Button type="submit" isLoading={isSavingAdmin}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{editingPlanId ? 'Update Plan in Supabase' : 'Create Plan in Supabase'}</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="type-h4">Your Maintained Catalogue Entries ({userManagedPlans.length})</CardTitle>
                <CardDescription>
                  Plans you created or customized. Toggle active status to disable outdated plans without deleting history.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {userManagedPlans.length === 0 ? (
                  <p className="text-muted-foreground">
                    No custom catalogue plans yet. Click the edit pencil on any global plan above or use the form to add regional pricing.
                  </p>
                ) : (
                  userManagedPlans.map((plan) => {
                    const svc = serviceMap.get(plan.serviceId)
                    return (
                      <div
                        key={plan.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              {svc?.name ?? 'App'} — {plan.planName}
                            </span>
                            <Badge variant={plan.isActive ? 'success' : 'secondary'}>
                              {plan.isActive ? 'Active' : 'Disabled'}
                            </Badge>
                            {plan.pricingUnavailable && <Badge variant="warning">Unavailable</Badge>}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {plan.regionCode} ·{' '}
                            {plan.pricingUnavailable
                              ? 'Pricing Unavailable'
                              : formatCurrencyFromCents(plan.priceCents, plan.currency)}{' '}
                            · Source: {plan.sourceLabel} (Updated {formatShortDate(plan.lastVerifiedAt)})
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => startEditPlanInAdmin(plan)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleTogglePlanActive(plan)}
                          >
                            {plan.isActive ? 'Disable' : 'Enable'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDeleteUserPlan(plan)}
                            aria-label={`Delete ${plan.planName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    )
                  })
                )}

                <p className="mt-3 flex items-start gap-2 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-[11px] text-muted-foreground">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    Global catalogue tiers stay clean across workspaces. Your custom or modified entries are isolated via Supabase Row Level Security (`user_id = auth.uid()`).
                  </span>
                </p>
              </CardContent>
            </Card>
          </div>
        )}
        {/* Merchant-Direct Purchase Flow Modal */}
        {(() => {
          const svc = purchaseTargetPlan ? serviceMap.get(purchaseTargetPlan.serviceId) ?? null : null
          const matchedIntegration = purchaseTargetPlan
            ? merchantIntegrations.find((m) => m.serviceId === purchaseTargetPlan.serviceId) ?? null
            : null
          const matchedSub = svc
            ? subscriptions.find(
                (s) =>
                  !s.archivedAt &&
                  (s.serviceId === svc.id || s.name.toLowerCase() === svc.name.toLowerCase()),
              ) ?? null
            : null
          const svcPlans = svc
            ? plans.filter((p) => p.serviceId === svc.id && p.isActive)
            : purchaseTargetPlan
              ? [purchaseTargetPlan]
              : []
          return (
            <MerchantPurchaseFlowModal
              open={purchaseFlowOpen}
              onOpenChange={setPurchaseFlowOpen}
              userId={user?.id ?? null}
              subscription={matchedSub}
              initialPlan={purchaseTargetPlan}
              availablePlans={svcPlans}
              merchantName={svc?.name}
              merchantLogoUrl={svc?.logoUrl}
              merchantWebsiteUrl={svc?.officialBillingUrl ?? svc?.websiteUrl}
              merchantIntegration={matchedIntegration}
              paymentMethods={paymentMethods}
              userEmail={user?.email ?? undefined}
            />
          )
        })()}
      </div>
    </AppLayout>
  )
}
