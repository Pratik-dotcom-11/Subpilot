import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DropdownSelect, FormField, Modal, ServiceAvatar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  detectDefaultUserRegion,
  identifyMatchingPlan,
  sortPlansWithRegionPriority,
} from '@/features/import/planComparison'
import { describeProviderAdapter } from '@/features/import/providerAdapters'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  PURCHASE_AVAILABILITY_LABELS,
  STATUS_SOURCE_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  getCategoryLabel,
} from '@/lib/constants'
import { gmailService, paymentService } from '@/services'
import type {
  CreateSubscriptionInput,
  DirectoryService,
  SelectOption,
  ServiceEvidenceCheckResult,
  ServicePlanRecord,
  Subscription,
  SubscriptionImportRequest,
  SubscriptionStatus,
  SubscriptionStatusSource,
  UpdateSubscriptionInput,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

interface ImportWorkflowModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: DirectoryService | null
  plans: ServicePlanRecord[]
  gmailConnected: boolean
  userId: string | null
  defaultCurrency: string
  defaultReminderDays: number
  existingSubscriptions: Subscription[]
  onConfirmCreate: (input: CreateSubscriptionInput) => Promise<{ data: Subscription | null; error: { message: string } | null }>
  onConfirmUpdate: (
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ) => Promise<{ data: Subscription | null; error: { message: string } | null }>
  onSuccess: (subscription: Subscription, mode: 'created' | 'updated' | 'reimported') => void
  onError: (title: string, message: string) => void
}

const IMPORT_STATUS_OPTIONS: readonly SelectOption<SubscriptionStatus>[] = [
  { value: 'active', label: SUBSCRIPTION_STATUS_LABELS.active },
  { value: 'trial', label: SUBSCRIPTION_STATUS_LABELS.trial },
  { value: 'canceled', label: SUBSCRIPTION_STATUS_LABELS.canceled },
  { value: 'expired', label: SUBSCRIPTION_STATUS_LABELS.expired },
  { value: 'payment_failed', label: SUBSCRIPTION_STATUS_LABELS.payment_failed },
  { value: 'unknown', label: SUBSCRIPTION_STATUS_LABELS.unknown },
  { value: 'paused', label: SUBSCRIPTION_STATUS_LABELS.paused },
]

function defaultNextBillingDate(): string {
  const dt = new Date()
  dt.setDate(dt.getDate() + 30)
  return dt.toISOString().slice(0, 10)
}

export function ImportWorkflowModal({
  open,
  onOpenChange,
  service,
  plans,
  gmailConnected,
  userId,
  defaultCurrency,
  defaultReminderDays,
  existingSubscriptions,
  onConfirmCreate,
  onConfirmUpdate,
  onSuccess,
  onError,
}: ImportWorkflowModalProps) {
  const [isChecking, setIsChecking] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  const [importRequest, setImportRequest] = useState<SubscriptionImportRequest | null>(null)
  const [checkResult, setCheckResult] = useState<ServiceEvidenceCheckResult | null>(null)
  const [selectedPlanId, setSelectedPlanId] = useState<string>('custom')
  const [status, setStatus] = useState<SubscriptionStatus>('active')
  const [statusSource, setStatusSource] = useState<SubscriptionStatusSource>('user_confirmed')
  const [startedAt, setStartedAt] = useState<string>(() => new Date().toISOString().slice(0, 10))
  const [nextBillingDate, setNextBillingDate] = useState<string>(defaultNextBillingDate)
  const [notes, setNotes] = useState<string>('')

  const preferredRegion = useMemo(
    () => detectDefaultUserRegion(defaultCurrency),
    [defaultCurrency],
  )

  const servicePlans = useMemo(() => {
    if (!service) return []
    return sortPlansWithRegionPriority(
      plans.filter((p) => p.serviceId === service.id && p.isActive),
      preferredRegion,
    )
  }, [plans, preferredRegion, service])

  const duplicateSub = useMemo(() => {
    if (!service) return null
    const lowerName = service.name.trim().toLowerCase()
    return (
      existingSubscriptions.find(
        (sub) =>
          !sub.archivedAt &&
          (sub.serviceId === service.id || sub.name.trim().toLowerCase() === lowerName),
      ) ??
      existingSubscriptions.find(
        (sub) => sub.serviceId === service.id || sub.name.trim().toLowerCase() === lowerName,
      ) ??
      null
    )
  }, [existingSubscriptions, service])

  const identifiedPlanMatch = useMemo(
    () =>
      identifyMatchingPlan(servicePlans, {
        planId: duplicateSub?.planId,
        planName: duplicateSub?.planName,
        amountCents: duplicateSub?.amountCents,
        currency: duplicateSub?.currency,
        billingCycle: duplicateSub?.billingCycle,
      }),
    [duplicateSub, servicePlans],
  )

  const selectedPlan = useMemo(
    () => servicePlans.find((p) => p.id === selectedPlanId) ?? null,
    [selectedPlanId, servicePlans],
  )

  useEffect(() => {
    if (!open || !service) return
    let active = true

    void Promise.resolve().then(async () => {
      if (!active) return
      setIsChecking(true)
      setCheckResult(null)
      setImportRequest(null)
      const initialPlan = identifiedPlanMatch.matchedPlan ?? servicePlans[0] ?? null
      setSelectedPlanId(initialPlan?.id ?? 'custom')
      setStatus('unknown')
      setStatusSource('user_confirmed')
      setStartedAt(new Date().toISOString().slice(0, 10))
      setNextBillingDate(defaultNextBillingDate())
      setNotes('')

      const res = await gmailService.initiateImportRequest({
        serviceId: service.id,
        planId: initialPlan?.id ?? null,
        runLiveGmailSearch: gmailConnected,
      })

      if (!active) return
      setIsChecking(false)
      if (res.data?.result) {
        const result = res.data.result
        setCheckResult(result)
        setImportRequest(res.data.importRequest)
        const mappedStatus = (result.detectedStatus as SubscriptionStatus) || 'unknown'
        setStatus(
          mappedStatus === 'active' ||
            mappedStatus === 'trial' ||
            mappedStatus === 'canceled' ||
            mappedStatus === 'expired' ||
            mappedStatus === 'payment_failed' ||
            mappedStatus === 'paused' ||
            mappedStatus === 'unknown'
            ? mappedStatus
            : 'unknown',
        )
        setStatusSource(result.statusSource ?? 'user_confirmed')
      }
    })

    return () => {
      active = false
    }
  }, [gmailConnected, identifiedPlanMatch.matchedPlan, open, service, servicePlans])

  if (!service) return null

  const effectiveAmountCents = selectedPlan?.priceCents ?? service.typicalPriceCents ?? 0
  const effectiveCurrency = selectedPlan?.currency ?? service.defaultCurrency ?? defaultCurrency ?? DEFAULT_CURRENCY
  const effectiveCycle = selectedPlan?.billingCycle ?? service.defaultBillingCycle

  const handleConfirm = async () => {
    setIsConfirming(true)

    const evidenceStatus =
      checkResult?.evidenceStatus ?? 'external_unverified'
    const finalStatusSource: SubscriptionStatusSource =
      statusSource === 'provider_verified' || statusSource === 'gmail_evidence'
        ? statusSource
        : 'user_confirmed'

    const isArchivedReimport = Boolean(duplicateSub?.archivedAt)
    const isActiveDuplicate = Boolean(duplicateSub && !duplicateSub.archivedAt)

    if (duplicateSub) {
      const updRes = await onConfirmUpdate(duplicateSub.id, {
        serviceId: service.id,
        planId: selectedPlan?.id ?? null,
        planName: selectedPlan?.planName ?? duplicateSub.planName,
        amountCents: effectiveAmountCents,
        currency: effectiveCurrency,
        billingCycle: effectiveCycle,
        status,
        statusSource: finalStatusSource,
        evidenceStatus,
        startedAt,
        nextBillingDate,
        archivedAt: null,
        logoUrl: service.logoUrl,
        websiteUrl: service.websiteUrl ?? service.officialBillingUrl,
        notes: notes.trim() || duplicateSub.notes,
      })
      setIsConfirming(false)
      if (updRes.error || !updRes.data) {
        onError('Import update failed', updRes.error?.message || 'Unable to update existing subscription.')
        return
      }
      if (importRequest) {
        await gmailService.updateImportRequest(importRequest.id, {
          requestStatus: 'merged_existing',
          detectedStatus: status,
          statusSource: finalStatusSource,
          resultSubscriptionId: updRes.data.id,
          selectedPlanId: selectedPlan?.id ?? null,
        })
      }
      await paymentService.appendActivityLog(
        userId,
        updRes.data.id,
        isArchivedReimport ? 'reimported_directory' : 'updated_from_import',
        `${isArchivedReimport ? 'Reimported' : 'Updated'} ${service.name} (${STATUS_SOURCE_LABELS[finalStatusSource]})`,
        'service_discovery',
      )
      onSuccess(updRes.data, isArchivedReimport ? 'reimported' : 'updated')
      onOpenChange(false)
      return
    }

    if (isActiveDuplicate) {
      setIsConfirming(false)
      return
    }

    const createRes = await onConfirmCreate({
      name: service.name,
      vendor: service.name,
      serviceId: service.id,
      planId: selectedPlan?.id ?? null,
      planName: selectedPlan?.planName ?? null,
      category: service.category,
      amountCents: effectiveAmountCents,
      currency: effectiveCurrency,
      billingCycle: effectiveCycle,
      status,
      statusSource: finalStatusSource,
      evidenceStatus,
      startedAt,
      nextBillingDate,
      source: 'directory',
      paymentIntegrationStatus: service.supportsDirectPayment ? 'direct_razorpay' : 'external_only',
      logoUrl: service.logoUrl,
      websiteUrl: service.websiteUrl ?? service.officialBillingUrl,
      reminderDaysBefore: defaultReminderDays,
      autoRenew: status === 'active' || status === 'trial',
      notes: notes.trim() || null,
    })

    setIsConfirming(false)
    if (createRes.error || !createRes.data) {
      onError('Import failed', createRes.error?.message || 'Unable to confirm application import.')
      return
    }

    if (importRequest) {
      await gmailService.updateImportRequest(importRequest.id, {
        requestStatus: 'confirmed',
        detectedStatus: status,
        statusSource: finalStatusSource,
        resultSubscriptionId: createRes.data.id,
        selectedPlanId: selectedPlan?.id ?? null,
      })
    }

    await paymentService.appendActivityLog(
      userId,
      createRes.data.id,
      'imported_directory',
      `Imported ${service.name} (${STATUS_SOURCE_LABELS[finalStatusSource]})`,
      'service_discovery',
    )
    onSuccess(createRes.data, 'created')
    onOpenChange(false)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Import ${service.name}`}
      description="Inspect Gmail & provider evidence, verify status provenance, and confirm before saving to your workspace."
      size="lg"
    >
      <div className="space-y-4 text-xs">
        {/* Service Summary */}
        {(() => {
          const adapterCap = describeProviderAdapter(service, gmailConnected)
          return (
            <div className="space-y-2.5 rounded-xl border border-border bg-surface-elevated/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ServiceAvatar
                    name={service.name}
                    category={service.category}
                    websiteUrl={service.websiteUrl ?? service.officialBillingUrl}
                    logoUrl={service.logoUrl}
                    size="lg"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-foreground">{service.name}</span>
                      <Badge variant="secondary">{getCategoryLabel(service.category)}</Badge>
                      <Badge variant={service.supportsDirectPayment ? 'success' : 'outline'}>
                        {PURCHASE_AVAILABILITY_LABELS[service.purchaseAvailability]}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Pricing updated: {formatShortDate(service.lastPricingUpdatedAt)} · Regions:{' '}
                      {service.supportedRegions.join(', ')}
                    </p>
                  </div>
                </div>
                {(service.websiteUrl || service.officialBillingUrl) && (
                  <a
                    href={service.websiteUrl ?? service.officialBillingUrl ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <span>Official Site</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
              <div className="border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">{adapterCap.title}:</span>{' '}
                {adapterCap.limitations[0]}
              </div>
            </div>
          )
        })()}

        {/* Step 1-5 Live Evidence & Provider Check Result */}
        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              {isChecking ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
              ) : (
                <MailCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              )}
              {isChecking
                ? 'Creating import request & checking Gmail / provider evidence...'
                : 'Evidence & Provider Check Result'}
            </p>
            {importRequest && (
              <Badge variant="outline" className="text-[10px]">
                Request #{importRequest.id.slice(0, 8)}
              </Badge>
            )}
          </div>

          {!isChecking && checkResult && (
            <div className="space-y-1.5 text-muted-foreground">
              <p>{checkResult.summary}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={checkResult.evidenceStatus === 'external_unverified' ? 'warning' : 'success'}>
                  Status Source: {STATUS_SOURCE_LABELS[statusSource]}
                </Badge>
                <Badge variant="secondary">
                  Integration:{' '}
                  {checkResult.providerIntegrationState === 'authorized_sandbox'
                    ? 'Authorized Sandbox'
                    : 'Merchant Partnership Pending'}
                </Badge>
              </div>
            </div>
          )}
        </div>

        {/* Duplicate Warning & Prevention */}
        {duplicateSub && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {duplicateSub.archivedAt
                  ? `Previously imported (${duplicateSub.name} is archived)`
                  : `Duplicate prevented: ${duplicateSub.name} is already in your workspace`}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {duplicateSub.archivedAt
                  ? 'Confirming will restore and reimport your existing subscription record with the selected plan and fresh evidence.'
                  : 'Confirming will update your existing subscription record instead of creating a duplicate entry.'}
              </p>
            </div>
          </div>
        )}

        {/* Part D: Plan Catalogue Connection & Prompt */}
        <div
          className={
            identifiedPlanMatch.matchedPlan
              ? 'flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-foreground'
              : 'flex items-start gap-2 rounded-xl border border-border bg-surface-elevated/60 p-3 text-foreground'
          }
        >
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {identifiedPlanMatch.matchedPlan
                ? `Identified Plan: ${identifiedPlanMatch.matchedPlan.planName} (${identifiedPlanMatch.matchedPlan.regionCode})`
                : 'Plan Confirmation Required'}
            </p>
            <p className="text-[11px] text-muted-foreground">{identifiedPlanMatch.reason}</p>
          </div>
        </div>

        {/* Plan, Status & Dates Confirmation */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Select Plan</span>
            <DropdownSelect
              value={selectedPlanId}
              onValueChange={setSelectedPlanId}
              options={[
                ...(servicePlans.length > 0
                  ? servicePlans.map((p) => ({
                      value: p.id,
                      label: `${p.planName} (${p.regionCode}) — ${p.pricingUnavailable ? 'Pricing Unavailable' : `${formatCurrencyFromCents(p.priceCents, p.currency)}/${BILLING_CYCLE_LABELS[p.billingCycle]}`}`,
                    }))
                  : []),
                {
                  value: 'custom',
                  label: `Standard Estimate — ${formatCurrencyFromCents(service.typicalPriceCents ?? 0, service.defaultCurrency)}`,
                },
              ]}
              ariaLabel="Select subscription plan"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Subscription Status</span>
            <DropdownSelect
              value={status}
              onValueChange={(v) => {
                setStatus(v as SubscriptionStatus)
                setStatusSource('user_confirmed')
              }}
              options={IMPORT_STATUS_OPTIONS}
              ariaLabel="Confirm subscription status"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Subscription Start Date"
            type="date"
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
          />
          <FormField
            label="Next Renewal Date"
            type="date"
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
          />
        </div>

        <FormField
          label="Notes (optional)"
          placeholder="Account email, shared seat note, or cancellation reminder..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        {/* Part C Required Honesty Disclosure */}
        <div className="flex items-start gap-2 rounded-xl border border-border bg-background/60 p-3 text-[11px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Importing an application adds structured tracking and verified email/payment evidence to your Subpilot workspace. It does <strong>not</strong> log in to or grant direct access to your private merchant account.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleConfirm()}
            isLoading={isConfirming || isChecking}
          >
            {duplicateSub?.archivedAt ? (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore &amp; Reimport</span>
              </>
            ) : duplicateSub ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Update Existing Subscription</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm &amp; Add to Workspace</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
