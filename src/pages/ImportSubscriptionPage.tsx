import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileUp,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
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
import { ImportWorkflowModal } from '@/features/import/ImportWorkflowModal'
import { PlanCatalogueModal } from '@/features/import/PlanCatalogueModal'
import {
  describeProviderAdapter,
  getEvidenceStatusBadge,
} from '@/features/import/providerAdapters'
import { TRIAL_REMINDER_OPTIONS } from '@/features/calendar/schedule'
import { SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  INTEGRATION_STATE_LABELS,
  PAYMENT_INTEGRATION_LABELS,
  PAYMENT_METHOD_SUGGESTIONS,
  PURCHASE_AVAILABILITY_LABELS,
  ROUTES,
  STATUS_SOURCE_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
  VERIFICATION_ERROR_LABELS,
  getCategoryLabel,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  gmailService,
  intelligenceService,
  paymentService,
  subscriptionService,
} from '@/services'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  DirectoryService,
  PaymentIntegrationStatus,
  SelectOption,
  ServiceEvidenceCheckResult,
  ServicePlanRecord,
  Subscription,
  SubscriptionCategory,
  SubscriptionImportRequest,
  SubscriptionSource,
  SubscriptionStatus,
  SubscriptionSyncJob,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'
import { isValidOptionalUrl, normalizeWebsiteUrl } from '@/utils/validation'

type ImportTab = 'directory' | 'workspace' | 'custom'

const CATEGORY_OPTIONS: readonly SelectOption<SubscriptionCategory>[] = (
  Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]
).map(([value, label]) => ({ value, label }))

const CYCLE_OPTIONS: readonly SelectOption<BillingCycle>[] = (
  Object.entries(BILLING_CYCLE_LABELS) as [BillingCycle, string][]
).map(([value, label]) => ({ value, label }))

const STATUS_OPTIONS: readonly SelectOption<SubscriptionStatus>[] = (
  Object.entries(SUBSCRIPTION_STATUS_LABELS) as [SubscriptionStatus, string][]
).map(([value, label]) => ({ value, label }))

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((c) => ({
  value: c,
  label: c,
}))

const REMINDER_OPTIONS: readonly SelectOption<string>[] = TRIAL_REMINDER_OPTIONS.map((opt) => ({
  value: String(opt.value),
  label: opt.label,
}))

const INTEGRATION_OPTIONS: readonly SelectOption<PaymentIntegrationStatus>[] = [
  { value: 'external_only', label: PAYMENT_INTEGRATION_LABELS.external_only },
  { value: 'direct_razorpay', label: PAYMENT_INTEGRATION_LABELS.direct_razorpay },
]

function defaultNextBillingDate(): string {
  const dt = new Date()
  dt.setDate(dt.getDate() + 30)
  return dt.toISOString().slice(0, 10)
}

export function ImportSubscriptionPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useNotifications()
  const {
    subscriptions,
    archivedSubscriptions,
    allSubscriptions,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()
  const [defaultCurrencyPref, setDefaultCurrencyPref] = useState<string>(DEFAULT_CURRENCY)
  const [defaultReminderPref, setDefaultReminderPref] = useState<number>(3)

  const initialTab = useMemo<ImportTab>(() => {
    const params = new URLSearchParams(location.search)
    const tab = params.get('tab')
    if (tab === 'custom' || tab === 'directory' || tab === 'workspace') {
      return tab
    }
    return 'directory'
  }, [location.search])

  const [activeTab, setActiveTab] = useState<ImportTab>(initialTab)
  const [directoryServices, setDirectoryServices] = useState<DirectoryService[]>([])
  const [servicePlans, setServicePlans] = useState<ServicePlanRecord[]>([])
  const [importRequests, setImportRequests] = useState<SubscriptionImportRequest[]>([])
  const [subSyncJobs, setSubSyncJobs] = useState<SubscriptionSyncJob[]>([])
  const [isRunningIntelligenceSync, setIsRunningIntelligenceSync] = useState(false)
  const [directoryLoading, setDirectoryLoading] = useState(true)
  const [directoryLoadError, setDirectoryLoadError] = useState<string | null>(null)
  const [directoryQuery, setDirectoryQuery] = useState('')
  const [directoryCategory, setDirectoryCategory] = useState<string>('all')
  const [directoryRegion, setDirectoryRegion] = useState<string>('all')
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([])
  const [isImportingSelected, setIsImportingSelected] = useState(false)
  const [isCheckingEvidence, setIsCheckingEvidence] = useState(false)
  const [evidenceResults, setEvidenceResults] = useState<ServiceEvidenceCheckResult[]>([])
  const [exploringService, setExploringService] = useState<DirectoryService | null>(null)
  const [importingService, setImportingService] = useState<DirectoryService | null>(null)

  // Workspace tab state (Part E)
  const [workspaceQuery, setWorkspaceQuery] = useState('')
  const [workspaceCategory, setWorkspaceCategory] = useState<string>('all')
  const [workspaceStatus, setWorkspaceStatus] = useState<string>('all')
  const [showArchivedWorkspace, setShowArchivedWorkspace] = useState(false)
  const [editingWorkspaceSub, setEditingWorkspaceSub] = useState<Subscription | null>(null)
  const [workspaceBusyId, setWorkspaceBusyId] = useState<string | null>(null)

  // Custom / Prefilled form state
  const [sourceTag, setSourceTag] = useState<SubscriptionSource>('manual')
  const [name, setName] = useState('')
  const [vendor, setVendor] = useState('')
  const [planName, setPlanName] = useState('')
  const [category, setCategory] = useState<SubscriptionCategory>('entertainment')
  const [amountInput, setAmountInput] = useState('')
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly')
  const [status, setStatus] = useState<SubscriptionStatus>('active')
  const [billingDay, setBillingDay] = useState('')
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [nextBillingDate, setNextBillingDate] = useState(defaultNextBillingDate)
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [paymentIntegrationStatus, setPaymentIntegrationStatus] =
    useState<PaymentIntegrationStatus>('external_only')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [saveToDirectory, setSaveToDirectory] = useState(false)
  const [autoRenew, setAutoRenew] = useState(true)
  const [reminderDays, setReminderDays] = useState('3')
  const [notes, setNotes] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [isSubmittingCustom, setIsSubmittingCustom] = useState(false)
  const [customError, setCustomError] = useState<string | null>(null)

  const loadDirectory = useCallback(async () => {
    const [dirRes, plansRes, reqsRes, subSyncRes, prefRes] = await Promise.all([
      gmailService.listDirectoryServices(),
      gmailService.listServicePlans(),
      gmailService.listImportRequests(user?.id ?? null),
      gmailService.listSubscriptionSyncJobs(user?.id ?? null),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
    ])
    setDirectoryServices(dirRes.data ?? [])
    setDirectoryLoadError(dirRes.error ? dirRes.error.message : null)
    setServicePlans(plansRes.data ?? [])
    setImportRequests(reqsRes.data ?? [])
    setSubSyncJobs(subSyncRes.data ?? [])
    setDirectoryLoading(false)
    if (prefRes.data?.defaultCurrency) {
      setDefaultCurrencyPref(prefRes.data.defaultCurrency)
      setCurrency((prev) => prev || prefRes.data!.defaultCurrency)
    }
    if (prefRes.data?.defaultReminderDays !== undefined) {
      setDefaultReminderPref(prefRes.data.defaultReminderDays)
      setReminderDays(String(prefRes.data.defaultReminderDays))
    }
  }, [user?.email, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadDirectory()
    })
    return () => {
      active = false
    }
  }, [loadDirectory])

  const filteredDirectory = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase()
    return directoryServices.filter((svc) => {
      if (directoryCategory !== 'all' && svc.category !== directoryCategory) return false
      if (
        directoryRegion !== 'all' &&
        !svc.supportedRegions.includes(directoryRegion)
      ) {
        return false
      }
      if (!q) return true
      return `${svc.name} ${svc.category} ${svc.slug} ${svc.description ?? ''}`.toLowerCase().includes(q)
    })
  }, [directoryCategory, directoryQuery, directoryRegion, directoryServices])

  const filteredWorkspaceSubs = useMemo(() => {
    const base = showArchivedWorkspace ? allSubscriptions : subscriptions
    const q = workspaceQuery.trim().toLowerCase()
    return base.filter((sub) => {
      if (workspaceCategory !== 'all' && sub.category !== workspaceCategory) return false
      if (workspaceStatus !== 'all' && sub.status !== workspaceStatus) return false
      if (!q) return true
      return `${sub.name} ${sub.vendor ?? ''} ${sub.planName ?? ''} ${sub.category}`
        .toLowerCase()
        .includes(q)
    })
  }, [allSubscriptions, showArchivedWorkspace, subscriptions, workspaceCategory, workspaceQuery, workspaceStatus])

  const prefillCustomFromDirectory = (svc: DirectoryService) => {
    setSourceTag('directory')
    setName(svc.name)
    setVendor(svc.name)
    setPlanName('')
    setCategory(svc.category)
    setBillingCycle(svc.defaultBillingCycle)
    setCurrency(svc.defaultCurrency || DEFAULT_CURRENCY)
    setAmountInput(
      typeof svc.typicalPriceCents === 'number'
        ? (svc.typicalPriceCents / 100).toFixed(2).replace(/\.00$/, '')
        : '',
    )
    setStatus('active')
    setPaymentIntegrationStatus(svc.supportsDirectPayment ? 'direct_razorpay' : 'external_only')
    setWebsiteUrl(svc.officialBillingUrl ?? '')
    setNotes('')
    setActiveTab('custom')
  }

  const quickImportDirectoryService = (svc: DirectoryService) => {
    setImportingService(svc)
  }

  const handleWorkspaceRemove = async (sub: Subscription) => {
    setWorkspaceBusyId(sub.id)
    const res = sub.archivedAt
      ? await deleteSubscription(sub.id)
      : await updateSubscription(sub.id, { archivedAt: new Date().toISOString() })
    setWorkspaceBusyId(null)
    if (res.error) {
      notify({
        title: 'Action failed',
        description: res.error.message,
        variant: 'error',
      })
      return
    }
    notify({
      title: sub.archivedAt ? `${sub.name} deleted` : `${sub.name} removed from active workspace`,
      description: sub.archivedAt
        ? 'Permanently removed from your Subpilot workspace.'
        : 'Moved to archived subscriptions — you can Reimport it anytime.',
      variant: 'info',
    })
  }

  const handleWorkspaceReimport = async (sub: Subscription) => {
    const matchedDir = directoryServices.find(
      (svc) => svc.id === sub.serviceId || svc.name.toLowerCase() === sub.name.toLowerCase(),
    )
    if (matchedDir) {
      setImportingService(matchedDir)
      return
    }
    setWorkspaceBusyId(sub.id)
    const res = await updateSubscription(sub.id, {
      archivedAt: null,
      status: sub.status === 'canceled' || sub.status === 'expired' ? 'active' : sub.status,
      statusSource: 'user_confirmed',
    })
    setWorkspaceBusyId(null)
    if (res.error) {
      notify({ title: 'Reimport failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: `${sub.name} reimported`,
      description: 'Restored into your active personal workspace.',
      variant: 'success',
    })
  }

  const handleWorkspaceEditSubmit = async (input: CreateSubscriptionInput) => {
    if (!editingWorkspaceSub) return
    const res = await updateSubscription(editingWorkspaceSub.id, {
      ...input,
      statusSource:
        input.status !== editingWorkspaceSub.status
          ? 'user_confirmed'
          : editingWorkspaceSub.statusSource,
    })
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${input.name} updated`, variant: 'success' })
    setEditingWorkspaceSub(null)
  }

  const handleRunIntelligenceSync = async () => {
    setIsRunningIntelligenceSync(true)
    const res = await gmailService.runIntelligenceSync()
    setIsRunningIntelligenceSync(false)
    if (res.error || !res.data) {
      notify({
        title:
          res.error?.code === 'RATE_LIMITED'
            ? 'Sync cooldown active'
            : 'Intelligence sync notice',
        description: res.error?.message || 'Unable to synchronize subscription status right now.',
        variant: res.error?.code === 'RATE_LIMITED' ? 'warning' : 'error',
      })
      void loadDirectory()
      return
    }
    notify({
      title: 'Intelligence Engine Sync Complete',
      description: `Checked ${res.data.servicesChecked} service(s), updated ${res.data.statusesUpdated} status(es), flagged ${res.data.conflictsDetected} conflict(s).`,
      variant: res.data.conflictsDetected > 0 || res.data.failuresCount > 0 ? 'warning' : 'success',
    })
    void loadDirectory()
  }

  const toggleServiceSelection = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    )
  }

  const handleImportSelectedAndCheck = async () => {
    if (selectedServiceIds.length === 0) return
    setIsImportingSelected(true)
    const selectedSvcs = directoryServices.filter((s) => selectedServiceIds.includes(s.id))
    let importedCount = 0

    for (const svc of selectedSvcs) {
      const existing = subscriptions.find(
        (sub) =>
          !sub.archivedAt &&
          (sub.serviceId === svc.id || sub.name.toLowerCase() === svc.name.toLowerCase()),
      )
      if (existing) continue

      const created = await createSubscription({
        name: svc.name,
        vendor: svc.name,
        serviceId: svc.id,
        category: svc.category,
        amountCents: svc.typicalPriceCents ?? 0,
        currency: svc.defaultCurrency || defaultCurrencyPref,
        billingCycle: svc.defaultBillingCycle,
        status: 'active',
        nextBillingDate: defaultNextBillingDate(),
        source: 'directory',
        paymentIntegrationStatus: svc.supportsDirectPayment ? 'direct_razorpay' : 'external_only',
        evidenceStatus: 'external_unverified',
        websiteUrl: svc.officialBillingUrl,
        reminderDaysBefore: defaultReminderPref,
        autoRenew: true,
      })
      if (created.data) {
        importedCount += 1
      }
    }

    const evRes = await gmailService.checkServiceEvidence({
      serviceIds: selectedServiceIds,
      runLiveGmailSearch: false,
    })
    setIsImportingSelected(false)

    if (evRes.data?.results) {
      setEvidenceResults(evRes.data.results)
    }
    setSelectedServiceIds([])
    notify({
      title: `Checked ${selectedSvcs.length} service(s)`,
      description:
        importedCount > 0
          ? `Imported ${importedCount} new subscription(s) and checked provider integration status.`
          : 'Updated provider integration status for selected services.',
      variant: 'success',
    })
  }

  const handleCheckEvidenceAll = async () => {
    setIsCheckingEvidence(true)
    const res = await gmailService.checkServiceEvidence({
      serviceIds: filteredDirectory.map((s) => s.id),
      runLiveGmailSearch: false,
    })
    setIsCheckingEvidence(false)
    if (res.error || !res.data) {
      notify({
        title: 'Evidence check error',
        description: res.error?.message || 'Unable to verify service evidence right now.',
        variant: 'error',
      })
      return
    }
    setEvidenceResults(res.data.results)
    notify({
      title: 'Service check complete',
      description: `Evaluated ${res.data.results.length} service(s) against directory & checkout records.`,
      variant: 'success',
    })
  }

  const handleTrackSpecificPlan = async (svc: DirectoryService, plan: ServicePlanRecord) => {
    const res = await createSubscription({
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
      nextBillingDate: defaultNextBillingDate(),
      source: 'directory',
      paymentIntegrationStatus: plan.supportsDirectCheckout ? 'direct_razorpay' : 'external_only',
      evidenceStatus: 'external_unverified',
      websiteUrl: plan.sourceUrl || svc.officialBillingUrl,
      reminderDaysBefore: defaultReminderPref,
      autoRenew: true,
    })
    if (res.error || !res.data) {
      notify({
        title: 'Unable to track plan',
        description: res.error?.message || 'Could not add selected plan.',
        variant: 'error',
      })
      return
    }
    const evRes = await gmailService.checkServiceEvidence({
      serviceIds: [svc.id],
      subscriptionId: res.data.id,
      runLiveGmailSearch: false,
    })
    if (evRes.data?.results) {
      setEvidenceResults(evRes.data.results)
    }
    notify({
      title: `${svc.name} (${plan.planName}) tracked`,
      description: 'Added with regional plan details to your workspace.',
      variant: 'success',
    })
  }

  const handleReceiptChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setReceiptFile(file)
  }

  const handleCustomSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setCustomError(null)
    if (!name.trim()) {
      setCustomError('Application name is required.')
      return
    }
    const existingDuplicate = subscriptions.find(
      (sub) =>
        !sub.archivedAt &&
        sub.name.trim().toLowerCase() === name.trim().toLowerCase(),
    )
    if (existingDuplicate) {
      setCustomError(
        `${existingDuplicate.name} is already active in your workspace. Manage or update it in My Workspace instead of creating a duplicate.`,
      )
      return
    }
    const parsedAmount = Number.parseFloat(amountInput)
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setCustomError('Enter a valid non-negative price.')
      return
    }
    if (websiteUrl.trim() && !isValidOptionalUrl(websiteUrl)) {
      setCustomError('Official website URL must be a valid http(s) address.')
      return
    }
    if (logoUrl.trim() && !isValidOptionalUrl(logoUrl)) {
      setCustomError('Logo URL must be a valid http(s) image link.')
      return
    }
    const parsedDay = billingDay.trim() ? Number.parseInt(billingDay, 10) : null
    if (parsedDay !== null && (Number.isNaN(parsedDay) || parsedDay < 1 || parsedDay > 31)) {
      setCustomError('Billing day must be between 1 and 31.')
      return
    }

    setIsSubmittingCustom(true)
    let uploadedReceiptPath: string | null = null
    if (receiptFile) {
      const uploadRes = await subscriptionService.uploadReceipt(user?.id ?? null, receiptFile)
      if (uploadRes.error) {
        setIsSubmittingCustom(false)
        setCustomError(uploadRes.error.message)
        return
      }
      uploadedReceiptPath = uploadRes.data
    }

    const normalizedSite = websiteUrl.trim() ? normalizeWebsiteUrl(websiteUrl) : null
    const normalizedLogo = logoUrl.trim() ? normalizeWebsiteUrl(logoUrl) : null
    let customServiceId: string | null = null

    if (saveToDirectory && normalizedSite && user?.id) {
      const dirCreated = await gmailService.createCustomDirectoryService(user.id, {
        name: name.trim(),
        websiteUrl: normalizedSite,
        category,
        logoUrl: normalizedLogo,
        defaultCurrency: currency,
        typicalPriceCents: Math.round(parsedAmount * 100),
        billingCycle,
        description: notes.trim() || null,
      })
      if (dirCreated.data) {
        customServiceId = dirCreated.data.id
      }
    }

    const res = await createSubscription({
      name: name.trim(),
      vendor: vendor.trim() || null,
      planName: planName.trim() || null,
      category,
      amountCents: Math.round(parsedAmount * 100),
      currency,
      billingCycle,
      status,
      statusSource: sourceTag === 'gmail_discovery' ? 'gmail_evidence' : 'manually_entered',
      startedAt: startedAt || new Date().toISOString().slice(0, 10),
      nextBillingDate,
      billingDay: parsedDay,
      paymentMethod: paymentMethod.trim() || null,
      paymentIntegrationStatus,
      serviceId: customServiceId,
      logoUrl: normalizedLogo,
      websiteUrl: normalizedSite,
      autoRenew,
      reminderDaysBefore: Number.parseInt(reminderDays, 10) || 3,
      source: sourceTag,
      receiptStoragePath: uploadedReceiptPath,
      notes: notes.trim() || null,
    })

    if (res.error || !res.data) {
      setIsSubmittingCustom(false)
      setCustomError(res.error?.message || 'Unable to save subscription.')
      return
    }

    await paymentService.appendActivityLog(
      user?.id ?? null,
      res.data.id,
      'created',
      `Added via ${sourceTag === 'directory' ? 'Directory' : 'Custom Application Import'}`,
      'user',
    )

    setIsSubmittingCustom(false)
    notify({
      title: `${res.data.name} saved`,
      description: customServiceId
        ? 'Added to both your personal directory and active Subpilot workspace.'
        : 'Your subscription is now tracked in your Subpilot workspace.',
      variant: 'success',
    })
    void loadDirectory()
    setActiveTab('workspace')
  }

  return (
    <AppLayout
      title="Discover Applications"
      subtitle="Search global & custom subscription apps, inspect provider integrations, and import into My Applications."
    >
      <div className="relative space-y-6">
        <SectionAmbientGlow tone="dual" />

        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Subscription import methods"
          className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
        >
          {[
            { id: 'directory' as const, label: `Application Directory (${directoryServices.length})`, icon: Search },
            { id: 'workspace' as const, label: `My Workspace (${subscriptions.length})`, icon: Layers },
            { id: 'custom' as const, label: 'Custom Application', icon: Plus },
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

        {/* TAB 1: SEARCH DIRECTORY */}
        {activeTab === 'directory' && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="type-h4">Service Explorer &amp; Regional Plans</CardTitle>
                    <CardDescription>
                      Select services to import and check Gmail/provider evidence, or explore verified regional pricing and checkout options.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={isCheckingEvidence}
                      onClick={() => void handleCheckEvidenceAll()}
                      disabled={directoryLoading || filteredDirectory.length === 0}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Check Evidence</span>
                    </Button>
                    {selectedServiceIds.length > 0 && (
                      <Button
                        size="sm"
                        isLoading={isImportingSelected}
                        onClick={() => void handleImportSelectedAndCheck()}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Import Selected ({selectedServiceIds.length}) &amp; Verify</span>
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {evidenceResults.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">
                        Latest Gmail &amp; Provider Evidence Check ({evidenceResults.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => setEvidenceResults([])}
                        className="text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Dismiss
                      </button>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      {evidenceResults.map((ev) => {
                        const evBadge = getEvidenceStatusBadge(ev.evidenceStatus)
                        return (
                          <div
                            key={ev.serviceId}
                            className="rounded-lg border border-border bg-background/70 p-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">{ev.serviceName}</span>
                              <div className="flex items-center gap-1.5">
                                <Badge variant={evBadge.variant}>{evBadge.label}</Badge>
                                <Badge variant="outline">
                                  {ev.providerIntegrationState === 'authorized_sandbox'
                                    ? 'Razorpay Sandbox'
                                    : 'Merchant Partnership Pending'}
                                </Badge>
                              </div>
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">{ev.summary}</p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-[1fr_200px_170px]">
                  <FormField
                    label="Search applications"
                    placeholder="Search Netflix, Spotify, ChatGPT, Claude, Notion, Coursera..."
                    value={directoryQuery}
                    onChange={(e) => setDirectoryQuery(e.target.value)}
                    leadingAddon={<Search className="h-4 w-4" />}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Category</span>
                    <DropdownSelect
                      value={directoryCategory}
                      onValueChange={setDirectoryCategory}
                      options={[
                        { value: 'all', label: 'All categories' },
                        ...CATEGORY_OPTIONS,
                      ]}
                      ariaLabel="Directory category filter"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Region</span>
                    <DropdownSelect
                      value={directoryRegion}
                      onValueChange={setDirectoryRegion}
                      options={[
                        { value: 'all', label: 'All regions' },
                        { value: 'IN', label: 'India (IN)' },
                        { value: 'US', label: 'United States (US)' },
                        { value: 'GB', label: 'United Kingdom (GB)' },
                        { value: 'EU', label: 'Europe (EU)' },
                        { value: 'CA', label: 'Canada (CA)' },
                        { value: 'AU', label: 'Australia (AU)' },
                      ]}
                      ariaLabel="Directory region filter"
                    />
                  </div>
                </div>

                {directoryLoading ? (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-44 animate-pulse rounded-xl border border-border bg-surface-elevated/40"
                      />
                    ))}
                  </div>
                ) : directoryLoadError ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-xs">
                    <span className="text-destructive">{directoryLoadError}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDirectoryLoading(true)
                        void loadDirectory()
                      }}
                    >
                      Retry Directory Load
                    </Button>
                  </div>
                ) : filteredDirectory.length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title="No matching directory services"
                    description="No built-in service matched your search. You can create a custom subscription anytime."
                    action={
                      <Button size="sm" onClick={() => setActiveTab('custom')}>
                        <Plus className="h-4 w-4" />
                        <span>Add Custom Subscription</span>
                      </Button>
                    }
                  />
                ) : (
                  <MotionStaggerGroup className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {filteredDirectory.map((svc) => {
                      const plansForSvc = servicePlans.filter((p) => p.serviceId === svc.id)
                      const isSelected = selectedServiceIds.includes(svc.id)
                      const alreadyTracked = subscriptions.some(
                        (s) =>
                          !s.archivedAt &&
                          (s.serviceId === svc.id ||
                            s.name.toLowerCase() === svc.name.toLowerCase()),
                      )
                      return (
                        <MotionStaggerItem key={svc.id}>
                        <div
                          className={cn(
                            'flex h-full flex-col justify-between gap-3 rounded-xl border bg-surface-elevated/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none',
                            isSelected
                              ? 'border-primary/70 ring-1 ring-primary/30'
                              : 'border-border hover:border-border-strong',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleServiceSelection(svc.id)}
                                aria-label={`Select ${svc.name} to import`}
                                className="mt-1 h-4 w-4 accent-primary"
                              />
                              <ServiceAvatar
                                name={svc.name}
                                category={svc.category}
                                websiteUrl={svc.websiteUrl ?? svc.officialBillingUrl}
                                logoUrl={svc.logoUrl}
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-sm font-semibold text-foreground">{svc.name}</p>
                                  {svc.isCustomService && <Badge variant="outline">Custom</Badge>}
                                  {alreadyTracked && <Badge variant="success">Imported</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {SUBSCRIPTION_CATEGORY_LABELS[svc.category]} ·{' '}
                                  {plansForSvc.length > 0
                                    ? `${plansForSvc.length} regional plan${plansForSvc.length === 1 ? '' : 's'}`
                                    : BILLING_CYCLE_LABELS[svc.defaultBillingCycle]}
                                </p>
                              </div>
                            </div>
                            {svc.typicalPriceCents !== null && (
                              <span className="font-mono text-xs font-semibold text-foreground">
                                {formatCurrencyFromCents(svc.typicalPriceCents, svc.defaultCurrency)}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                            <span>Regions: {svc.supportedRegions.join(', ')}</span>
                            <span>·</span>
                            <span>Pricing: {formatShortDate(svc.lastPricingUpdatedAt)}</span>
                            {(svc.websiteUrl || svc.officialBillingUrl) && (
                              <>
                                <span>·</span>
                                <a
                                  href={svc.websiteUrl ?? svc.officialBillingUrl ?? '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-primary hover:underline"
                                >
                                  <span>Website</span>
                                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                                </a>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap items-center gap-1">
                              <Badge
                                variant={svc.supportsDirectPayment ? 'success' : 'secondary'}
                              >
                                {describeProviderAdapter(svc, false).title}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                {PURCHASE_AVAILABILITY_LABELS[svc.purchaseAvailability]}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setExploringService(svc)}
                              >
                                Plans
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => prefillCustomFromDirectory(svc)}
                              >
                                Custom
                              </Button>
                              <Button size="sm" onClick={() => quickImportDirectoryService(svc)}>
                                {alreadyTracked ? 'Update / Reimport' : 'Import App'}
                              </Button>
                            </div>
                          </div>
                        </div>
                        </MotionStaggerItem>
                      )
                    })}
                  </MotionStaggerGroup>
                )}
              </CardContent>
            </Card>

            <PlanCatalogueModal
              open={Boolean(exploringService)}
              onOpenChange={(open) => !open && setExploringService(null)}
              service={exploringService}
              plans={
                exploringService
                  ? servicePlans.filter((p) => p.serviceId === exploringService.id)
                  : []
              }
              defaultCurrency={defaultCurrencyPref}
              onTrackPlan={handleTrackSpecificPlan}
              onCheckoutSuccess={(plan) => {
                notify({
                  title: `${plan.planName} Activated!`,
                  description: 'Verified Razorpay Sandbox payment and added subscription.',
                  variant: 'success',
                })
                navigate(ROUTES.subscriptions)
              }}
              onCheckoutError={(title, description, variant) =>
                notify({ title, description, variant })
              }
            />
          </div>
        )}

        {/* TAB 2: MY IMPORTED WORKSPACE */}
        {activeTab === 'workspace' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="type-h4 flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                      My Imported Applications ({subscriptions.length})
                    </CardTitle>
                    <CardDescription>
                      Your independent Supabase workspace. Search, filter, edit, inspect evidence sources, remove, or reimport without duplicate entries.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={isRunningIntelligenceSync}
                      onClick={() => void handleRunIntelligenceSync()}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Run Intelligence Sync</span>
                    </Button>
                    <Button
                      size="sm"
                      variant={showArchivedWorkspace ? 'default' : 'outline'}
                      onClick={() => setShowArchivedWorkspace((v) => !v)}
                    >
                      {showArchivedWorkspace
                        ? 'Hide Archived'
                        : `Archived (${archivedSubscriptions.length})`}
                    </Button>
                    <Button size="sm" onClick={() => setActiveTab('directory')}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Import Application</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_200px_180px]">
                  <FormField
                    label="Search workspace"
                    placeholder="Filter imported applications..."
                    value={workspaceQuery}
                    onChange={(e) => setWorkspaceQuery(e.target.value)}
                    leadingAddon={<Search className="h-4 w-4" />}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Category</span>
                    <DropdownSelect
                      value={workspaceCategory}
                      onValueChange={setWorkspaceCategory}
                      options={[
                        { value: 'all', label: 'All categories' },
                        ...CATEGORY_OPTIONS,
                      ]}
                      ariaLabel="Workspace category filter"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Status</span>
                    <DropdownSelect
                      value={workspaceStatus}
                      onValueChange={setWorkspaceStatus}
                      options={[
                        { value: 'all', label: 'All statuses' },
                        ...STATUS_OPTIONS,
                      ]}
                      ariaLabel="Workspace status filter"
                    />
                  </div>
                </div>

                {filteredWorkspaceSubs.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No imported applications match your filter"
                    description="Browse the Application Directory or add a custom application to populate your personal workspace."
                    action={
                      <Button size="sm" onClick={() => setActiveTab('directory')}>
                        Explore Directory
                      </Button>
                    }
                  />
                ) : (
                  <MotionStaggerGroup className="grid gap-3 md:grid-cols-2">
                    {filteredWorkspaceSubs.map((sub) => {
                      const busy = workspaceBusyId === sub.id
                      return (
                        <MotionStaggerItem key={sub.id}>
                        <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-surface-elevated/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md motion-reduce:transform-none">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                              <ServiceAvatar
                                name={sub.name}
                                category={sub.category}
                                websiteUrl={sub.websiteUrl}
                                logoUrl={sub.logoUrl}
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-sm font-semibold text-foreground">{sub.name}</p>
                                  {sub.archivedAt && <Badge variant="outline">Archived</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {getCategoryLabel(sub.category)}
                                  {sub.planName ? ` · ${sub.planName}` : ''}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-mono text-sm font-semibold text-foreground">
                                {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {BILLING_CYCLE_LABELS[sub.billingCycle]} · Next {formatShortDate(sub.nextBillingDate)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                sub.status === 'active'
                                  ? 'success'
                                  : sub.status === 'trial'
                                    ? 'warning'
                                    : sub.status === 'payment_failed'
                                      ? 'destructive'
                                      : 'secondary'
                              }
                            >
                              {SUBSCRIPTION_STATUS_LABELS[sub.status]}
                            </Badge>
                            {sub.statusSource && (
                              <Badge variant="outline">
                                {STATUS_SOURCE_LABELS[sub.statusSource]}
                                {sub.verificationConfidenceScore !== undefined
                                  ? ` · ${sub.verificationConfidenceScore}%`
                                  : ''}
                              </Badge>
                            )}
                            {sub.integrationState && (
                              <Badge variant="secondary" className="text-[10px]">
                                {INTEGRATION_STATE_LABELS[sub.integrationState]}
                              </Badge>
                            )}
                          </div>

                          {(sub.verificationErrorCode || sub.statusConflictSummary) && (
                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-foreground">
                              <span className="font-semibold">
                                {sub.verificationErrorCode
                                  ? VERIFICATION_ERROR_LABELS[sub.verificationErrorCode]
                                  : 'Conflict'}
                                :
                              </span>{' '}
                              <span className="text-muted-foreground">
                                {sub.statusConflictSummary || sub.verificationErrorMessage}
                              </span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => navigate(ROUTES.subscriptionDetail(sub.id))}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Details</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingWorkspaceSub(sub)}
                              disabled={busy}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleWorkspaceReimport(sub)}
                              isLoading={busy}
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reimport</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleWorkspaceRemove(sub)}
                              disabled={busy}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                              <span>{sub.archivedAt ? 'Delete' : 'Remove'}</span>
                            </Button>
                          </div>
                        </div>
                        </MotionStaggerItem>
                      )
                    })}
                  </MotionStaggerGroup>
                )}

                {subSyncJobs.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                      Intelligence Sync Background Jobs ({subSyncJobs.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {subSyncJobs.slice(0, 5).map((job) => (
                        <Badge
                          key={job.id}
                          variant={
                            job.status === 'failed'
                              ? 'destructive'
                              : job.status === 'partial' || job.status === 'rate_limited'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {job.status} · {formatShortDate(job.startedAt)}: {job.servicesChecked} checked,{' '}
                          {job.statusesUpdated} updated
                          {job.conflictsDetected > 0 ? `, ${job.conflictsDetected} conflicts` : ''}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {importRequests.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                      Recent Import Requests Audit Trail ({importRequests.length})
                    </p>
                    <div className="space-y-1.5">
                      {importRequests.slice(0, 5).map((reqItem) => (
                        <div
                          key={reqItem.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-foreground">{reqItem.serviceName}</span>{' '}
                            <span className="text-muted-foreground">
                              — {SUBSCRIPTION_STATUS_LABELS[reqItem.detectedStatus]} ({STATUS_SOURCE_LABELS[reqItem.statusSource]})
                            </span>
                          </div>
                          <Badge variant={reqItem.requestStatus === 'confirmed' || reqItem.requestStatus === 'merged_existing' ? 'success' : 'secondary'}>
                            {reqItem.requestStatus.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 3: CUSTOM SUBSCRIPTION */}
        {activeTab === 'custom' && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="type-h4 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    Add Custom Subscription
                  </CardTitle>
                  <CardDescription>
                    Enter complete billing details and optionally attach a private receipt or invoice.
                  </CardDescription>
                </div>
                {sourceTag !== 'manual' && (
                  <Badge variant="default">
                    Prefilled from {sourceTag === 'gmail_discovery' ? 'Gmail' : 'Directory'}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleCustomSubmit(e)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField
                    label="Service Name"
                    required
                    placeholder="e.g. Netflix, Figma, Custom Gym"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <FormField
                    label="Provider / Vendor"
                    placeholder="e.g. Netflix India"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                  />
                  <FormField
                    label="Plan Name"
                    placeholder="e.g. Premium 4K, Pro"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Category</span>
                    <DropdownSelect
                      value={category}
                      onValueChange={(v) => setCategory(v as SubscriptionCategory)}
                      options={CATEGORY_OPTIONS}
                      ariaLabel="Subscription category"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Status</span>
                    <DropdownSelect
                      value={status}
                      onValueChange={(v) => setStatus(v as SubscriptionStatus)}
                      options={STATUS_OPTIONS}
                      ariaLabel="Subscription status"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Billing Cycle</span>
                    <DropdownSelect
                      value={billingCycle}
                      onValueChange={(v) => setBillingCycle(v as BillingCycle)}
                      options={CYCLE_OPTIONS}
                      ariaLabel="Billing cycle"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField
                    label="Amount / Price"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="649"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">Currency</span>
                    <DropdownSelect
                      value={currency}
                      onValueChange={setCurrency}
                      options={CURRENCY_OPTIONS}
                      ariaLabel="Currency"
                    />
                  </div>
                  <FormField
                    label="Billing Day (1-31)"
                    type="number"
                    min="1"
                    max="31"
                    placeholder="15"
                    value={billingDay}
                    onChange={(e) => setBillingDay(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    label="Subscription Start Date"
                    type="date"
                    value={startedAt}
                    onChange={(e) => setStartedAt(e.target.value)}
                  />
                  <FormField
                    label="Renewal Date"
                    required
                    type="date"
                    value={nextBillingDate}
                    onChange={(e) => setNextBillingDate(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <FormField
                      label="Payment Method"
                      placeholder="e.g. UPI, Visa •••• 4242"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-1">
                      {PAYMENT_METHOD_SUGGESTIONS.slice(0, 4).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPaymentMethod(pm)}
                          className="rounded-md border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">
                      Payment Integration
                    </span>
                    <DropdownSelect
                      value={paymentIntegrationStatus}
                      onValueChange={(v) =>
                        setPaymentIntegrationStatus(v as PaymentIntegrationStatus)
                      }
                      options={INTEGRATION_OPTIONS}
                      ariaLabel="Payment integration mode"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">
                      Reminder Lead Window
                    </span>
                    <DropdownSelect
                      value={reminderDays}
                      onValueChange={setReminderDays}
                      options={REMINDER_OPTIONS}
                      ariaLabel="Reminder lead days"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField
                    label="Official Website URL"
                    type="url"
                    placeholder="https://www.provider.com"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                  />
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <FormField
                        label="Custom Logo URL (optional)"
                        type="url"
                        placeholder="https://cdn.example.com/logo.png"
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                      />
                    </div>
                    <ServiceAvatar
                      name={name || 'App'}
                      category={category}
                      websiteUrl={websiteUrl}
                      logoUrl={logoUrl}
                      size="md"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-foreground">
                      Receipt / Invoice Upload (Private Bucket, max 5 MB)
                    </span>
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground">
                      <span className="flex items-center gap-2 truncate">
                        <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
                        {receiptFile ? receiptFile.name : 'Choose PDF, PNG, JPEG, or WebP...'}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        onChange={handleReceiptChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <FormField
                  label="Notes"
                  placeholder="Account email, seat allocation, or cancellation terms..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={autoRenew}
                      onChange={(e) => setAutoRenew(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Subscription auto-renews on renewal date</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={saveToDirectory}
                      onChange={(e) => setSaveToDirectory(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Also add this custom app to my searchable Application Directory</span>
                  </label>
                </div>

                {customError && (
                  <p className="text-xs font-medium text-destructive">{customError}</p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  {websiteUrl && isValidOptionalUrl(websiteUrl) && (
                    <a
                      href={normalizeWebsiteUrl(websiteUrl) ?? '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <span>Test URL</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  <Button type="submit" isLoading={isSubmittingCustom}>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Save Subscription</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <ImportWorkflowModal
        open={Boolean(importingService)}
        onOpenChange={(open) => !open && setImportingService(null)}
        service={importingService}
        plans={servicePlans}
        gmailConnected={false}
        userId={user?.id ?? null}
        defaultCurrency={defaultCurrencyPref}
        defaultReminderDays={defaultReminderPref}
        existingSubscriptions={allSubscriptions}
        onConfirmCreate={createSubscription}
        onConfirmUpdate={updateSubscription}
        onSuccess={(sub, mode) => {
          notify({
            title:
              mode === 'reimported'
                ? `${sub.name} reimported`
                : mode === 'updated'
                  ? `${sub.name} updated`
                  : `${sub.name} added to workspace`,
            description: 'Import request confirmed with evidence provenance.',
            variant: 'success',
          })
          void loadDirectory()
          setActiveTab('workspace')
        }}
        onError={(title, description) => notify({ title, description, variant: 'error' })}
      />

      <SubscriptionFormModal
        open={Boolean(editingWorkspaceSub)}
        onOpenChange={(open) => !open && setEditingWorkspaceSub(null)}
        initialValue={editingWorkspaceSub}
        existingSubscriptions={subscriptions}
        onSubmit={handleWorkspaceEditSubmit}
      />
    </AppLayout>
  )
}
