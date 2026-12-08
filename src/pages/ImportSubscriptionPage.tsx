import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileUp,
  Inbox,
  Layers,
  Link2Off,
  MailCheck,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  DropdownSelect,
  EmptyState,
  FormField,
  Modal,
  SectionAmbientGlow,
  ServiceAvatar,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { findDuplicateSubscription } from '@/features/import/gmailParser'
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
  DETECTION_STATUS_CATEGORY_LABELS,
  EMAIL_CATEGORY_LABELS,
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
import { env } from '@/lib/env'
import {
  gmailService,
  intelligenceService,
  paymentService,
  subscriptionService,
} from '@/services'
import { authService } from '@/services/authService'
import type {
  BillingCycle,
  ConnectedEmailAccount,
  CreateSubscriptionInput,
  DetectedSubscription,
  DirectoryService,
  EmailSyncJob,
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

type ImportTab = 'directory' | 'workspace' | 'gmail' | 'custom'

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
    if (tab === 'gmail' || tab === 'custom' || tab === 'directory' || tab === 'workspace') {
      return tab
    }
    if (params.get('code') && params.get('state')) return 'gmail'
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

  const [oauthConfigured, setOauthConfigured] = useState(false)
  const [supabaseGoogleEnabled, setSupabaseGoogleEnabled] = useState(false)
  const [missingOauthSecrets, setMissingOauthSecrets] = useState<string[]>([])
  const [oauthSetupError, setOauthSetupError] = useState<string | null>(null)
  const [copiedRedirectUri, setCopiedRedirectUri] = useState(false)
  const [gmailAccount, setGmailAccount] = useState<ConnectedEmailAccount | null>(null)
  const [detections, setDetections] = useState<DetectedSubscription[]>([])
  const [syncJobs, setSyncJobs] = useState<EmailSyncJob[]>([])
  const [gmailLoading, setGmailLoading] = useState(true)
  const [consentModalOpen, setConsentModalOpen] = useState(false)
  const [isConnectingGmail, setIsConnectingGmail] = useState(false)
  const [isSyncingGmail, setIsSyncingGmail] = useState(false)
  const [isLoadingMoreEmails, setIsLoadingMoreEmails] = useState(false)
  const [showReviewedDetections, setShowReviewedDetections] = useState(false)
  const [processingDetectionId, setProcessingDetectionId] = useState<string | null>(null)

  // Custom / Prefilled form state
  const [sourceTag, setSourceTag] = useState<SubscriptionSource>('manual')
  const [pendingDetectionId, setPendingDetectionId] = useState<string | null>(null)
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

  const loadDirectoryAndGmail = useCallback(async () => {
    const [dirRes, plansRes, reqsRes, subSyncRes, oauthRes, googleEnabled, detRes, jobsRes, prefRes] = await Promise.all([
      gmailService.listDirectoryServices(),
      gmailService.listServicePlans(),
      gmailService.listImportRequests(user?.id ?? null),
      gmailService.listSubscriptionSyncJobs(user?.id ?? null),
      gmailService.getOAuthStatus(),
      authService.isGoogleProviderEnabled(),
      gmailService.listDetections(user?.id ?? null),
      gmailService.listSyncJobs(user?.id ?? null),
      intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
    ])
    setDirectoryServices(dirRes.data ?? [])
    setDirectoryLoadError(dirRes.error ? dirRes.error.message : null)
    setServicePlans(plansRes.data ?? [])
    setImportRequests(reqsRes.data ?? [])
    setSubSyncJobs(subSyncRes.data ?? [])
    setDirectoryLoading(false)
    setSupabaseGoogleEnabled(googleEnabled)
    if (oauthRes.data) {
      setOauthConfigured(oauthRes.data.oauthConfigured)
      setMissingOauthSecrets(oauthRes.data.missingSecrets ?? [])
      if (oauthRes.data.oauthConfigured || googleEnabled) {
        setOauthSetupError(null)
      }
      setGmailAccount(oauthRes.data.account)
    }
    if (prefRes.data?.defaultCurrency) {
      setDefaultCurrencyPref(prefRes.data.defaultCurrency)
      setCurrency((prev) => prev || prefRes.data!.defaultCurrency)
    }
    if (prefRes.data?.defaultReminderDays !== undefined) {
      setDefaultReminderPref(prefRes.data.defaultReminderDays)
      setReminderDays(String(prefRes.data.defaultReminderDays))
    }
    setDetections(detRes.data ?? [])
    setSyncJobs(jobsRes.data ?? [])
    setGmailLoading(false)
  }, [user?.email, user?.id])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadDirectoryAndGmail()
    })
    return () => {
      active = false
    }
  }, [loadDirectoryAndGmail])

  // Complete Google OAuth code exchange when redirected back to /import
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const code = params.get('code')
    const state = params.get('state')
    if (!code || !state || !user?.id) return

    let active = true
    const redirectUri = `${window.location.origin}${ROUTES.import}`
    void gmailService.exchangeOAuthCode(code, state, redirectUri).then((res) => {
      if (!active) return
      window.history.replaceState({}, document.title, `${ROUTES.import}?tab=gmail`)
      setActiveTab('gmail')
      if (res.error || !res.data) {
        notify({
          title: 'Gmail connection failed',
          description: res.error?.message || 'Unable to verify Google OAuth response.',
          variant: 'error',
        })
        return
      }
      setGmailAccount(res.data)
      notify({
        title: 'Gmail connected (Read-Only)',
        description: `Connected ${res.data.email}. Run Sync Inbox to discover subscriptions.`,
        variant: 'success',
      })
      void loadDirectoryAndGmail()
    })
    return () => {
      active = false
    }
  }, [loadDirectoryAndGmail, location.search, notify, user?.id])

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

  const pendingDetections = useMemo(
    () => detections.filter((d) => d.reviewStatus === 'pending'),
    [detections],
  )

  const reviewedDetections = useMemo(
    () => detections.filter((d) => d.reviewStatus !== 'pending'),
    [detections],
  )

  const latestNextPageToken = useMemo(
    () => syncJobs.find((job) => job.status === 'completed' && job.nextPageToken)?.nextPageToken ?? null,
    [syncJobs],
  )

  const prefillCustomFromDirectory = (svc: DirectoryService) => {
    setSourceTag('directory')
    setPendingDetectionId(null)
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
      void loadDirectoryAndGmail()
      return
    }
    notify({
      title: 'Intelligence Engine Sync Complete',
      description: `Checked ${res.data.servicesChecked} service(s), updated ${res.data.statusesUpdated} status(es), flagged ${res.data.conflictsDetected} conflict(s).`,
      variant: res.data.conflictsDetected > 0 || res.data.failuresCount > 0 ? 'warning' : 'success',
    })
    void loadDirectoryAndGmail()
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
      runLiveGmailSearch: gmailAccount?.status === 'connected',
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
          ? `Imported ${importedCount} new subscription(s) and verified Gmail/provider evidence.`
          : 'Updated Gmail and provider evidence status for selected services.',
      variant: 'success',
    })
  }

  const handleCheckEvidenceAll = async () => {
    setIsCheckingEvidence(true)
    const res = await gmailService.checkServiceEvidence({
      serviceIds: filteredDirectory.map((s) => s.id),
      runLiveGmailSearch: gmailAccount?.status === 'connected',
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
      title: 'Service evidence check complete',
      description: `Evaluated ${res.data.results.length} service(s) against ${res.data.gmailConnected ? 'connected Gmail & provider adapters' : 'directory & checkout records'}.`,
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
      runLiveGmailSearch: gmailAccount?.status === 'connected',
    })
    if (evRes.data?.results) {
      setEvidenceResults(evRes.data.results)
    }
    notify({
      title: `${svc.name} (${plan.planName}) tracked`,
      description: 'Added with regional plan details and checked for Gmail evidence.',
      variant: 'success',
    })
  }

  const handleConnectGmail = () => {
    setOauthSetupError(null)
    setConsentModalOpen(true)
  }

  const confirmAndRedirectGmailOAuth = async () => {
    setIsConnectingGmail(true)
    setOauthSetupError(null)
    if (oauthConfigured) {
      const redirectUri = `${window.location.origin}${ROUTES.import}`
      const res = await gmailService.getAuthorizeUrl(redirectUri)
      if (!res.error && res.data?.authorizeUrl) {
        window.location.href = res.data.authorizeUrl
        return
      }
      if (res.error?.code !== 'GMAIL_OAUTH_NOT_CONFIGURED') {
        setIsConnectingGmail(false)
        setOauthSetupError(
          res.error?.message || 'Unable to start direct Google OAuth flow.',
        )
        return
      }
      setOauthConfigured(false)
    }

    const providers = Array.isArray(user?.app_metadata?.providers)
      ? user.app_metadata.providers.map(String)
      : []
    const hasGoogleIdentity =
      providers.includes('google') || user?.app_metadata?.provider === 'google'

    const sbOAuthRes = await authService.connectGmailWithSupabaseOAuth(
      `${ROUTES.import}?tab=gmail`,
      !hasGoogleIdentity,
    )
    setIsConnectingGmail(false)
    if (sbOAuthRes.error) {
      setOauthSetupError(sbOAuthRes.error.message)
      notify({
        title: 'Gmail OAuth issue',
        description: sbOAuthRes.error.message,
        variant: 'warning',
      })
    }
  }

  const expectedRedirectUri =
    typeof window !== 'undefined' ? `${window.location.origin}${ROUTES.import}` : `${ROUTES.import}`

  const handleCopyRedirectUri = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    await navigator.clipboard.writeText(expectedRedirectUri)
    setCopiedRedirectUri(true)
    setTimeout(() => setCopiedRedirectUri(false), 2000)
  }

  const handleDisconnectGmail = async () => {
    const res = await gmailService.disconnect()
    if (res.error) {
      notify({ title: 'Disconnect failed', description: res.error.message, variant: 'error' })
      return
    }
    setGmailAccount(null)
    notify({ title: 'Gmail disconnected', description: 'Read-only access revoked with Google and tokens removed.', variant: 'success' })
    void loadDirectoryAndGmail()
  }

  const handleSyncGmail = async (pageToken?: string) => {
    if (pageToken) {
      setIsLoadingMoreEmails(true)
    } else {
      setIsSyncingGmail(true)
    }
    const res = await gmailService.syncNow(pageToken)
    setIsSyncingGmail(false)
    setIsLoadingMoreEmails(false)
    if (res.error || !res.data) {
      notify({
        title: 'Gmail sync issue',
        description: res.error?.message || 'Unable to sync Gmail right now.',
        variant: 'error',
      })
      return
    }
    notify({
      title: pageToken ? 'Loaded older Gmail batch' : 'Gmail scan complete',
      description: `Scanned ${res.data.messagesScanned} emails and queued ${res.data.detectionsCreated} possible detections for review.`,
      variant: 'success',
    })
    void loadDirectoryAndGmail()
  }

  const prefillCustomFromDetection = (det: DetectedSubscription) => {
    setSourceTag('gmail_discovery')
    setPendingDetectionId(det.id)
    setName(det.serviceName)
    setVendor(det.serviceName)
    setPlanName(det.planName ?? '')
    setCategory(det.category)
    setBillingCycle(det.billingCycle ?? 'monthly')
    setCurrency(det.currency || defaultCurrencyPref)
    setAmountInput(
      typeof det.amountCents === 'number'
        ? (det.amountCents / 100).toFixed(2).replace(/\.00$/, '')
        : '',
    )
    setStatus(det.detectedStatus)
    setNextBillingDate(det.nextBillingDate || defaultNextBillingDate())
    setPaymentMethod(det.paymentMethod ?? 'UPI')
    setPaymentIntegrationStatus('external_only')
    setNotes(
      `Discovered from Gmail (${EMAIL_CATEGORY_LABELS[det.emailCategory]}): "${det.subject}"`,
    )
    setActiveTab('custom')
  }

  const handleConfirmDetection = async (det: DetectedSubscription) => {
    if (det.amountCents === null || !det.nextBillingDate) {
      notify({
        title: 'Review details before confirming',
        description: 'Some billing details were not found in the email. Fill them in and save.',
        variant: 'info',
      })
      prefillCustomFromDetection(det)
      return
    }

    setProcessingDetectionId(det.id)
    const duplicate = findDuplicateSubscription(det, subscriptions)

    if (duplicate) {
      const updRes = await updateSubscription(duplicate.id, {
        amountCents: det.amountCents,
        status: det.detectedStatus,
        nextBillingDate: det.nextBillingDate,
        planName: det.planName ?? duplicate.planName,
        paymentMethod: det.paymentMethod ?? duplicate.paymentMethod,
      })
      setProcessingDetectionId(null)
      if (updRes.error) {
        notify({ title: 'Update failed', description: updRes.error.message, variant: 'error' })
        return
      }
      await gmailService.updateDetectionReview(det.id, 'confirmed', duplicate.id)
      await paymentService.appendActivityLog(
        user?.id ?? null,
        duplicate.id,
        'gmail_detection_confirmed',
        `Updated from Gmail (${EMAIL_CATEGORY_LABELS[det.emailCategory]})`,
        'gmail_discovery',
      )
      notify({
        title: `Updated ${duplicate.name}`,
        description: 'Matched existing subscription and applied verified email details.',
        variant: 'success',
      })
      void loadDirectoryAndGmail()
      return
    }

    const createRes = await createSubscription({
      name: det.serviceName,
      vendor: det.serviceName,
      planName: det.planName,
      category: det.category,
      amountCents: det.amountCents,
      currency: det.currency || defaultCurrencyPref,
      billingCycle: det.billingCycle ?? 'monthly',
      status: det.detectedStatus,
      nextBillingDate: det.nextBillingDate,
      paymentMethod: det.paymentMethod,
      source: 'gmail_discovery',
      paymentIntegrationStatus: 'external_only',
      reminderDaysBefore: defaultReminderPref,
      notes: `Discovered from Gmail (${EMAIL_CATEGORY_LABELS[det.emailCategory]}): ${det.subject}`,
    })
    setProcessingDetectionId(null)
    if (createRes.error || !createRes.data) {
      notify({
        title: 'Import failed',
        description: createRes.error?.message || 'Could not confirm subscription.',
        variant: 'error',
      })
      return
    }

    await gmailService.updateDetectionReview(det.id, 'confirmed', createRes.data.id)
    await paymentService.appendActivityLog(
      user?.id ?? null,
      createRes.data.id,
      'gmail_detection_confirmed',
      `Confirmed from Gmail (${EMAIL_CATEGORY_LABELS[det.emailCategory]})`,
      'gmail_discovery',
    )
    notify({
      title: `${det.serviceName} confirmed`,
      description: 'Added to your active Subpilot subscriptions.',
      variant: 'success',
    })
    void loadDirectoryAndGmail()
  }

  const handleDismissDetection = async (
    det: DetectedSubscription,
    action: 'ignored' | 'not_subscription',
  ) => {
    setProcessingDetectionId(det.id)
    const res = await gmailService.updateDetectionReview(det.id, action)
    setProcessingDetectionId(null)
    if (res.error) {
      notify({ title: 'Action failed', description: res.error.message, variant: 'error' })
      return
    }
    setDetections((prev) =>
      prev.map((item) => (item.id === det.id ? { ...item, reviewStatus: action } : item)),
    )
    notify({
      title: action === 'not_subscription' ? 'Marked as not a subscription' : 'Detection ignored',
      variant: 'info',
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

    if (pendingDetectionId) {
      await gmailService.updateDetectionReview(pendingDetectionId, 'confirmed', res.data.id)
    }
    await paymentService.appendActivityLog(
      user?.id ?? null,
      res.data.id,
      'created',
      `Added via ${sourceTag === 'gmail_discovery' ? 'Gmail Discovery' : sourceTag === 'directory' ? 'Directory' : 'Custom Application Import'}`,
      sourceTag === 'gmail_discovery' ? 'gmail_discovery' : 'user',
    )

    setIsSubmittingCustom(false)
    notify({
      title: `${res.data.name} saved`,
      description: customServiceId
        ? 'Added to both your personal directory and active Subpilot workspace.'
        : 'Your subscription is now tracked in your Subpilot workspace.',
      variant: 'success',
    })
    void loadDirectoryAndGmail()
    setActiveTab('workspace')
  }

  return (
    <AppLayout
      title="Discover Applications"
      subtitle="Search global & custom subscription apps, check Gmail discovery & provider integrations, and import into My Applications."
    >
      <div className="relative space-y-6">
        <SectionAmbientGlow tone="dual" />

        {/* Quick Gmail Connection Banner across Discovery Hub */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs">
            <MailCheck
              className={cn(
                'h-4 w-4 shrink-0',
                gmailAccount?.status === 'connected' ? 'text-emerald-400' : 'text-primary',
              )}
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-foreground">
                {gmailAccount?.status === 'connected'
                  ? `Gmail Connected (Read-Only): ${gmailAccount.email}`
                  : 'Connect Gmail (Read-Only) for Automatic Status Evidence'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {gmailAccount?.status === 'connected'
                  ? 'Imported services automatically check Gmail billing emails alongside provider adapters.'
                  : 'Subpilot requests gmail.readonly consent to check receipts & trial emails — never modifies mail.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {gmailAccount?.status === 'connected' ? (
              <Button size="sm" variant="outline" onClick={() => void handleSyncGmail()} isLoading={isSyncingGmail}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sync Inbox</span>
              </Button>
            ) : (
              <Button size="sm" onClick={() => void handleConnectGmail()} isLoading={isConnectingGmail} disabled={gmailLoading}>
                <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connect Gmail</span>
              </Button>
            )}
          </div>
        </div>

        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Subscription import methods"
          className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface-elevated/70 p-1.5"
        >
          {[
            { id: 'directory' as const, label: `Application Directory (${directoryServices.length})`, icon: Search },
            { id: 'workspace' as const, label: `My Workspace (${subscriptions.length})`, icon: Layers },
            {
              id: 'gmail' as const,
              label: `Gmail Discovery${pendingDetections.length > 0 ? ` (${pendingDetections.length})` : ''}`,
              icon: MailCheck,
            },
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
                        void loadDirectoryAndGmail()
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
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {filteredDirectory.map((svc) => {
                      const plansForSvc = servicePlans.filter((p) => p.serviceId === svc.id)
                      const isSelected = selectedServiceIds.includes(svc.id)
                      const alreadyTracked = subscriptions.some(
                        (s) =>
                          !s.archivedAt &&
                          (s.serviceId === svc.id ||
                            s.name.toLowerCase() === svc.name.toLowerCase()),
                      )
                      const matchedDetection = detections.find((d) => {
                        const haystack = `${d.serviceName} ${d.senderEmail} ${d.subject}`.toLowerCase()
                        return (
                          haystack.includes(svc.name.toLowerCase()) ||
                          haystack.includes(svc.slug.toLowerCase())
                        )
                      })
                      return (
                        <div
                          key={svc.id}
                          className={cn(
                            'flex flex-col justify-between gap-3 rounded-xl border bg-surface-elevated/60 p-4 transition-colors',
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
                                  {matchedDetection && (
                                    <Badge variant="warning" className="text-[10px]">
                                      Gmail Match
                                    </Badge>
                                  )}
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
                                variant={
                                  svc.supportsDirectPayment
                                    ? 'success'
                                    : gmailAccount?.status === 'connected'
                                      ? 'default'
                                      : 'secondary'
                                }
                              >
                                {describeProviderAdapter(svc, gmailAccount?.status === 'connected').title}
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
                      )
                    })}
                  </div>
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
                  <div className="grid gap-3 md:grid-cols-2">
                    {filteredWorkspaceSubs.map((sub) => {
                      const busy = workspaceBusyId === sub.id
                      return (
                        <div
                          key={sub.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-elevated/60 p-4"
                        >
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
                      )
                    })}
                  </div>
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

        {/* TAB 3: GMAIL DISCOVERY */}
        {activeTab === 'gmail' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="type-h4 flex items-center gap-2">
                      <MailCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                      Gmail Read-Only Discovery
                    </CardTitle>
                    <CardDescription>
                      Automatically spot billing receipts, renewals, trial notices, and failed payments in your inbox.
                    </CardDescription>
                  </div>
                  {gmailAccount?.status === 'connected' ? (
                    <Badge variant="success">Connected: {gmailAccount.email}</Badge>
                  ) : (
                    <Badge variant="secondary">Not connected</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-xs leading-relaxed text-muted-foreground">
                  <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    Read-Only Privacy Guarantee (`gmail.readonly`)
                  </p>
                  <ul className="list-disc space-y-1 pl-4">
                    <li>
                      Subpilot requests only Google&apos;s <code className="text-foreground">gmail.readonly</code> scope to detect receipts, invoices, trial endings, cancellations, and billing failures.
                    </li>
                    <li>
                      It can <strong>never send, edit, or delete</strong> emails, and never stores your Gmail password.
                    </li>
                    <li>
                      OAuth tokens are encrypted server-side with AES-256-GCM and every candidate requires your confirmation before becoming a subscription.
                    </li>
                  </ul>
                </div>

                {!oauthConfigured && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                    <p className="font-semibold text-foreground">
                      Google OAuth Server Credentials Pending
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      To enable live Gmail inbox authorization, configure{' '}
                      <code className="text-foreground">GOOGLE_OAUTH_CLIENT_ID</code> and{' '}
                      <code className="text-foreground">GOOGLE_OAUTH_CLIENT_SECRET</code> in Supabase Edge Function Secrets and add{' '}
                      <code className="text-foreground">{`${window.location.origin}${ROUTES.import}`}</code> as an authorized redirect URI.
                    </p>
                  </div>
                )}

                    <div className="flex flex-wrap items-center gap-2">
                      {gmailAccount?.status === 'connected' ? (
                        <>
                          <Button onClick={() => void handleSyncGmail()} isLoading={isSyncingGmail}>
                            <RefreshCw className="h-4 w-4" aria-hidden="true" />
                            <span>Sync Gmail Inbox Now</span>
                          </Button>
                          {latestNextPageToken && (
                            <Button
                              variant="outline"
                              onClick={() => void handleSyncGmail(latestNextPageToken)}
                              isLoading={isLoadingMoreEmails}
                            >
                              <RefreshCw className="h-4 w-4" aria-hidden="true" />
                              <span>Scan Older Emails</span>
                            </Button>
                          )}
                          <Button variant="outline" onClick={() => void handleDisconnectGmail()}>
                            <Link2Off className="h-4 w-4" aria-hidden="true" />
                            <span>Disconnect Gmail</span>
                          </Button>
                          {gmailAccount.lastSyncedAt && (
                            <span className="text-xs text-muted-foreground">
                              Last synced: {formatShortDate(gmailAccount.lastSyncedAt)}
                            </span>
                          )}
                        </>
                      ) : (
                        <Button
                          onClick={handleConnectGmail}
                          isLoading={isConnectingGmail}
                          disabled={gmailLoading}
                        >
                          <MailCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Connect Gmail (Read-Only)</span>
                        </Button>
                      )}
                    </div>
              </CardContent>
            </Card>

            {/* Pending Review Queue */}
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="type-h4">
                      Discovery Review Queue ({pendingDetections.length})
                    </CardTitle>
                    <CardDescription>
                      Unconfirmed detections never create subscriptions automatically. Confirm, edit, ignore, or dismiss below.
                    </CardDescription>
                  </div>
                  {reviewedDetections.length > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowReviewedDetections((v) => !v)}
                    >
                      {showReviewedDetections
                        ? 'Hide reviewed'
                        : `Show ${reviewedDetections.length} reviewed`}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingDetections.length === 0 ? (
                  <EmptyState
                    icon={Inbox}
                    title="No pending Gmail detections"
                    description={
                      gmailAccount?.status === 'connected'
                        ? 'Click Sync Gmail Inbox Now above to scan recent billing, trial, and receipt messages.'
                        : 'Connect your Gmail account in read-only mode to discover subscriptions automatically.'
                    }
                  />
                ) : (
                  pendingDetections.map((det) => {
                    const duplicate = findDuplicateSubscription(det, subscriptions)
                    const busy = processingDetectionId === det.id
                    return (
                      <div
                        key={det.id}
                        className="rounded-xl border border-border bg-surface-elevated/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <ServiceAvatar
                              name={det.serviceName}
                              category={det.category}
                              websiteUrl={det.logoUrl ? undefined : undefined}
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-medium uppercase tracking-wider text-primary">
                                  Possible subscription detected
                                </span>
                                <Badge
                                  variant={
                                    det.detectionCategoryStatus === 'verified_active'
                                      ? 'success'
                                      : det.detectionCategoryStatus === 'likely_active'
                                        ? 'default'
                                        : det.detectionCategoryStatus === 'possibly_expired'
                                          ? 'warning'
                                          : det.detectionCategoryStatus === 'cancelled'
                                            ? 'destructive'
                                            : 'secondary'
                                  }
                                >
                                  {DETECTION_STATUS_CATEGORY_LABELS[det.detectionCategoryStatus]}
                                </Badge>
                                <Badge
                                  variant={
                                    det.confidence === 'high'
                                      ? 'success'
                                      : det.confidence === 'medium'
                                        ? 'warning'
                                        : 'secondary'
                                  }
                                >
                                  {det.confidence} confidence ({det.confidenceScore}%)
                                </Badge>
                                <Badge variant="secondary">
                                  {EMAIL_CATEGORY_LABELS[det.emailCategory]}
                                </Badge>
                              </div>
                              <p className="text-sm font-semibold text-foreground">
                                {det.serviceName}
                                {det.planName ? ` · ${det.planName}` : ''}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                From {det.senderEmail} · Subject: {det.subject}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Evidence: {formatShortDate(det.evidenceDate)}
                                {det.lastPaymentDate ? ` · Last paid: ${formatShortDate(det.lastPaymentDate)}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <p className="font-mono text-sm font-semibold text-foreground">
                              {det.amountCents !== null
                                ? formatCurrencyFromCents(
                                    det.amountCents,
                                    det.currency || DEFAULT_CURRENCY,
                                  )
                                : 'Amount not detected'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {det.billingCycle
                                ? BILLING_CYCLE_LABELS[det.billingCycle]
                                : 'Cycle unknown'}{' '}
                              ·{' '}
                              {det.nextBillingDate
                                ? `Next: ${formatShortDate(det.nextBillingDate)}`
                                : 'Date not found'}
                            </p>
                          </div>
                        </div>

                        {duplicate && (
                          <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                            <span>
                              Possible duplicate of existing <strong>{duplicate.name}</strong> — confirming will update the existing subscription instead of duplicating it.
                            </span>
                          </div>
                        )}

                        {det.rawExcerpt && (
                          <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                            &ldquo;{det.rawExcerpt}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            onClick={() => void handleConfirmDetection(det)}
                            isLoading={busy}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{duplicate ? 'Update Existing' : 'Confirm & Import'}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => prefillCustomFromDetection(det)}
                            disabled={busy}
                          >
                            Edit &amp; Import
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDismissDetection(det, 'ignored')}
                            disabled={busy}
                          >
                            Ignore
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDismissDetection(det, 'not_subscription')}
                            disabled={busy}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Mark as incorrect</span>
                          </Button>
                        </div>
                      </div>
                    )
                  })
                )}

                {showReviewedDetections && reviewedDetections.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-4">
                    <p className="text-xs font-semibold text-muted-foreground">Reviewed History</p>
                    {reviewedDetections.map((det) => (
                      <div
                        key={det.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {det.serviceName} — {det.subject}
                        </span>
                        <Badge variant="secondary">{det.reviewStatus}</Badge>
                      </div>
                    ))}
                  </div>
                )}

                {syncJobs.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Gmail Sync History</p>
                    <div className="flex flex-wrap gap-2">
                      {syncJobs.slice(0, 5).map((job) => (
                        <Badge key={job.id} variant={job.status === 'failed' ? 'destructive' : 'secondary'}>
                          {job.status} · {formatShortDate(job.startedAt)}: {job.messagesScanned} scanned,{' '}
                          {job.detectionsCreated} queued
                          {job.nextPageToken ? ' (more history)' : ''}
                        </Badge>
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
        gmailConnected={gmailAccount?.status === 'connected'}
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
          void loadDirectoryAndGmail()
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

      <Modal
        open={consentModalOpen}
        onOpenChange={setConsentModalOpen}
        title="Review Gmail Read-Only Permissions"
        description="Google Sign-In and Gmail mailbox access are strictly separate permissions. Review what Subpilot requests before continuing to Google."
      >
        <div className="space-y-4 text-xs leading-relaxed text-muted-foreground">
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 space-y-2">
            <p className="font-semibold text-foreground">
              Requested Scope: <code className="text-primary">gmail.readonly</code>
            </p>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                Read-only search filtered to subscription receipts, renewals, trial reminders, invoices, cancellations, and billing alerts.
              </li>
              <li>
                <strong>Zero write privileges:</strong> Subpilot can never send, alter, delete, or archive emails in your inbox.
              </li>
              <li>
                <strong>Minimal retention:</strong> Only structured billing metadata and short plain-text excerpts are stored — full HTML bodies are never retained.
              </li>
              <li>
                <strong>Encrypted server-side storage:</strong> OAuth refresh tokens stay inside AES-256-GCM encrypted server storage and can be revoked anytime from Import or Settings.
              </li>
            </ul>
          </div>

          {(oauthSetupError || (!oauthConfigured && !supabaseGoogleEnabled && !gmailLoading)) ? (
            <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Google Cloud OAuth Credentials Required</span>
                </p>
                <Badge variant="warning">One-Time Setup Needed</Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {oauthSetupError ||
                  'Google OAuth credentials are not configured in Supabase Edge Function Secrets or Supabase Auth Providers yet. Add your Google Cloud Web Client credentials in Supabase to connect Gmail:'}
              </p>
              <div className="space-y-1.5 rounded-lg border border-border bg-background/75 p-2.5 font-mono text-[11px]">
                <p>
                  Edge Secrets:{' '}
                  <span className="text-amber-300">
                    {(missingOauthSecrets.length > 0
                      ? missingOauthSecrets
                      : ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET']
                    ).join(', ')}
                  </span>
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="truncate text-muted-foreground">
                    Redirect URI: <strong className="text-foreground">{expectedRedirectUri}</strong>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => void handleCopyRedirectUri()}
                  >
                    {copiedRedirectUri ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy URI</span>
                      </>
                    )}
                  </Button>
                </div>
                {env.supabaseUrl && (
                  <p className="truncate text-[10px] text-muted-foreground">
                    Supabase Auth Callback:{' '}
                    <strong className="text-foreground">{env.supabaseUrl}/auth/v1/callback</strong>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button asChild type="button" size="sm" variant="outline">
                  <a
                    href="https://supabase.com/dashboard/project/lytuedqkvzfaeqqaqnch/settings/functions"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Supabase Edge Secrets</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </Button>
                <Button asChild type="button" size="sm" variant="outline">
                  <a
                    href="https://supabase.com/dashboard/project/lytuedqkvzfaeqqaqnch/auth/providers"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Supabase Auth Providers</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </Button>
                <Button asChild type="button" size="sm" variant="outline">
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Google Cloud Console</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void loadDirectoryAndGmail()}
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Recheck Setup</span>
                </Button>
              </div>
            </div>
          ) : !oauthConfigured && supabaseGoogleEnabled ? (
            <p className="rounded-xl border border-border bg-surface-elevated/60 px-3.5 py-2.5 text-[11px] text-muted-foreground">
              Continuing opens Google&apos;s explicit <code className="text-foreground">gmail.readonly</code>{' '}
              consent screen via your active Supabase Google OAuth integration. Adding{' '}
              <code className="text-foreground">GOOGLE_OAUTH_CLIENT_ID</code> &amp;{' '}
              <code className="text-foreground">GOOGLE_OAUTH_CLIENT_SECRET</code> in Supabase Edge
              Secrets additionally enables unattended background refresh.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConsentModalOpen(false)}
              disabled={isConnectingGmail}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void confirmAndRedirectGmailOAuth()}
              isLoading={isConnectingGmail}
              disabled={isConnectingGmail || (!oauthConfigured && !supabaseGoogleEnabled && !gmailLoading)}
            >
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {!oauthConfigured && !supabaseGoogleEnabled && !gmailLoading
                  ? 'Google OAuth Setup Required'
                  : 'Continue to Google OAuth'}
              </span>
            </Button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  )
}
