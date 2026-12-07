import { Info } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DropdownSelect, FormField, Modal } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TRIAL_REMINDER_OPTIONS } from '@/features/calendar/schedule'
import { computeValueEvaluation } from '@/features/value-engine'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  IMPORTANCE_LEVEL_LABELS,
  PAYMENT_METHOD_SUGGESTIONS,
  SATISFACTION_LEVEL_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
  USAGE_FREQUENCY_LABELS,
} from '@/lib/constants'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  ImportanceLevel,
  SatisfactionLevel,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
  UsageFrequency,
} from '@/types'
import { formatCurrencyFromCents, normalizeToMonthlyCents } from '@/utils/currency'
import { isValidOptionalUrl, normalizeWebsiteUrl } from '@/utils/validation'

const CATEGORY_OPTIONS: readonly SelectOption<SubscriptionCategory>[] = (
  Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]
).map(([value, label]) => ({ value, label }))

const RECURRING_CYCLE_OPTIONS: readonly SelectOption<BillingCycle>[] = [
  { value: 'weekly', label: BILLING_CYCLE_LABELS.weekly },
  { value: 'monthly', label: BILLING_CYCLE_LABELS.monthly },
  { value: 'quarterly', label: BILLING_CYCLE_LABELS.quarterly },
  { value: 'half_yearly', label: BILLING_CYCLE_LABELS.half_yearly },
  { value: 'annual', label: BILLING_CYCLE_LABELS.annual },
]

const STATUS_OPTIONS: readonly SelectOption<SubscriptionStatus>[] = [
  { value: 'active', label: SUBSCRIPTION_STATUS_LABELS.active },
  { value: 'trial', label: SUBSCRIPTION_STATUS_LABELS.trial },
  { value: 'paused', label: SUBSCRIPTION_STATUS_LABELS.paused },
  { value: 'canceled', label: SUBSCRIPTION_STATUS_LABELS.canceled },
  { value: 'expired', label: SUBSCRIPTION_STATUS_LABELS.expired },
  { value: 'payment_failed', label: SUBSCRIPTION_STATUS_LABELS.payment_failed },
  { value: 'unknown', label: SUBSCRIPTION_STATUS_LABELS.unknown },
]

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  value: code,
  label: code,
}))

const USAGE_OPTIONS: readonly SelectOption<UsageFrequency>[] = [
  { value: 'daily', label: USAGE_FREQUENCY_LABELS.daily },
  { value: 'several_times_a_week', label: USAGE_FREQUENCY_LABELS.several_times_a_week },
  { value: 'weekly', label: USAGE_FREQUENCY_LABELS.weekly },
  { value: 'monthly', label: USAGE_FREQUENCY_LABELS.monthly },
  { value: 'rarely', label: USAGE_FREQUENCY_LABELS.rarely },
  { value: 'never', label: USAGE_FREQUENCY_LABELS.never },
]

const IMPORTANCE_OPTIONS: readonly SelectOption<ImportanceLevel>[] = [
  { value: 'essential', label: IMPORTANCE_LEVEL_LABELS.essential },
  { value: 'important', label: IMPORTANCE_LEVEL_LABELS.important },
  { value: 'optional', label: IMPORTANCE_LEVEL_LABELS.optional },
  { value: 'not_important', label: IMPORTANCE_LEVEL_LABELS.not_important },
]

const SATISFACTION_OPTIONS: readonly SelectOption<SatisfactionLevel>[] = [
  { value: 'very_satisfied', label: SATISFACTION_LEVEL_LABELS.very_satisfied },
  { value: 'satisfied', label: SATISFACTION_LEVEL_LABELS.satisfied },
  { value: 'neutral', label: SATISFACTION_LEVEL_LABELS.neutral },
  { value: 'unsatisfied', label: SATISFACTION_LEVEL_LABELS.unsatisfied },
]

const TRIAL_REMINDER_SELECT_OPTIONS: readonly SelectOption<string>[] =
  TRIAL_REMINDER_OPTIONS.map((opt) => ({
    value: String(opt.value),
    label: opt.label,
  }))

interface FieldErrors {
  name?: string
  amount?: string
  nextBillingDate?: string
  startedAt?: string
  websiteUrl?: string
  paymentMethod?: string
}

interface SubscriptionFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialValue?: Subscription | null
  existingSubscriptions?: readonly Subscription[]
  defaultCurrency?: string
  monthlyBudgetCents?: number | null
  onSubmit: (input: CreateSubscriptionInput) => Promise<boolean | void>
}

function getDefaultNextDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  return d.toISOString().slice(0, 10)
}

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function SubscriptionFormModal({
  open,
  onOpenChange,
  initialValue,
  existingSubscriptions = [],
  defaultCurrency = DEFAULT_CURRENCY,
  monthlyBudgetCents = null,
  onSubmit,
}: SubscriptionFormModalProps) {
  const [name, setName] = useState(initialValue?.name ?? '')
  const [vendor, setVendor] = useState(initialValue?.vendor ?? '')
  const [planName, setPlanName] = useState(initialValue?.planName ?? '')
  const [category, setCategory] = useState<SubscriptionCategory>(
    initialValue?.category && initialValue.category in SUBSCRIPTION_CATEGORY_LABELS
      ? initialValue.category
      : 'productivity',
  )
  const [priceInput, setPriceInput] = useState(
    initialValue ? (initialValue.amountCents / 100).toFixed(2) : '',
  )
  const [currency, setCurrency] = useState(initialValue?.currency ?? defaultCurrency)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialValue?.billingCycle ?? 'monthly',
  )
  const [status, setStatus] = useState<SubscriptionStatus>(initialValue?.status ?? 'active')
  const [trialConvertsToPaid, setTrialConvertsToPaid] = useState<boolean>(
    initialValue?.trialConvertsToPaid ??
      Boolean(initialValue && initialValue.status === 'trial' && initialValue.amountCents > 0),
  )
  const [startedAt, setStartedAt] = useState(initialValue?.startedAt ?? getTodayDate())
  const [nextBillingDate, setNextBillingDate] = useState(
    initialValue?.trialEndsAt ?? initialValue?.nextBillingDate ?? getDefaultNextDate(),
  )
  const [paymentMethod, setPaymentMethod] = useState(initialValue?.paymentMethod ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(initialValue?.websiteUrl ?? '')
  const [reminderDays, setReminderDays] = useState(
    String(initialValue?.reminderDaysBefore ?? 3),
  )
  const [notes, setNotes] = useState(initialValue?.notes ?? '')

  // Value Engine factors
  const [usageFrequency, setUsageFrequency] = useState<UsageFrequency>(
    initialValue?.evaluation?.usageFrequency ?? 'weekly',
  )
  const [importance, setImportance] = useState<ImportanceLevel>(
    initialValue?.evaluation?.importance ?? 'important',
  )
  const [satisfaction, setSatisfaction] = useState<SatisfactionLevel>(
    initialValue?.evaluation?.satisfaction ?? 'satisfied',
  )

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const matchingDuplicate = useMemo(() => {
    if (initialValue) return null
    const cleanName = name.trim().toLowerCase()
    if (!cleanName) return null
    const parsed = priceInput.trim() ? Number.parseFloat(priceInput) : 0
    const candidateCents = Number.isNaN(parsed) ? -1 : Math.round(parsed * 100)
    return (
      existingSubscriptions.find(
        (sub) =>
          !sub.archivedAt &&
          sub.status !== 'canceled' &&
          sub.name.trim().toLowerCase() === cleanName &&
          sub.billingCycle === billingCycle &&
          sub.amountCents === candidateCents &&
          sub.currency === currency,
      ) ?? null
    )
  }, [billingCycle, currency, existingSubscriptions, initialValue, name, priceInput])

  const cycleOptions = useMemo(() => {
    if (initialValue?.billingCycle === 'one_time') {
      return [...RECURRING_CYCLE_OPTIONS, { value: 'one_time' as const, label: 'One-time' }]
    }
    return RECURRING_CYCLE_OPTIONS
  }, [initialValue?.billingCycle])

  const monthlyEquivalentPreviewCents = useMemo(() => {
    const parsed = Number.parseFloat(priceInput)
    if (Number.isNaN(parsed) || parsed < 0) return null
    return normalizeToMonthlyCents(Math.round(parsed * 100), billingCycle)
  }, [billingCycle, priceInput])

  const livePreview = useMemo(
    () =>
      computeValueEvaluation({
        usageFrequency,
        importance,
        satisfaction,
        monthlyCostCents: monthlyEquivalentPreviewCents ?? 0,
        monthlyBudgetCents,
      }),
    [importance, monthlyBudgetCents, monthlyEquivalentPreviewCents, satisfaction, usageFrequency],
  )

  const validate = (): boolean => {
    const errs: FieldErrors = {}
    const trimmedName = name.trim()

    if (!trimmedName) {
      errs.name = 'Subscription name is required.'
    } else if (trimmedName.length > 100) {
      errs.name = 'Keep the subscription name under 100 characters.'
    }

    const parsedAmount = Number.parseFloat(priceInput)
    if (!priceInput.trim()) {
      if (status !== 'trial') {
        errs.amount = 'Subscription amount is required.'
      }
    } else if (Number.isNaN(parsedAmount) || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      errs.amount = 'Enter a valid amount of 0 or greater.'
    }

    if (!nextBillingDate) {
      errs.nextBillingDate = 'Next renewal date is required.'
    } else if (
      !/^\d{4}-\d{2}-\d{2}$/.test(nextBillingDate) ||
      Number.isNaN(new Date(nextBillingDate).getTime()) ||
      nextBillingDate < '1970-01-01' ||
      nextBillingDate > '2100-12-31'
    ) {
      errs.nextBillingDate = 'Enter a valid renewal date between 1970 and 2100.'
    }

    if (
      startedAt &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(startedAt) ||
        Number.isNaN(new Date(startedAt).getTime()) ||
        startedAt < '1970-01-01' ||
        startedAt > '2100-12-31')
    ) {
      errs.startedAt = 'Enter a valid start date between 1970 and 2100.'
    } else if (startedAt && nextBillingDate && startedAt > nextBillingDate) {
      errs.nextBillingDate = 'Next renewal date cannot be earlier than the start date.'
    }

    if (websiteUrl.trim() && !isValidOptionalUrl(websiteUrl)) {
      errs.websiteUrl = 'Enter a valid website URL (e.g. https://spotify.com).'
    }

    if (paymentMethod.trim().length > 80) {
      errs.paymentMethod = 'Keep payment method under 80 characters.'
    }

    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)
    if (!validate()) return

    if (matchingDuplicate && !duplicateAcknowledged) {
      setDuplicateAcknowledged(true)
      setSubmitError(
        `A matching active subscription "${matchingDuplicate.name}" (${matchingDuplicate.billingCycle}) already exists. Click again to confirm adding a separate duplicate.`,
      )
      return
    }

    const parsedAmount = priceInput.trim() ? Number.parseFloat(priceInput) : 0
    const normalizedUrl = websiteUrl.trim() ? normalizeWebsiteUrl(websiteUrl) : null
    const resolvedAmountCents =
      status === 'trial' && !trialConvertsToPaid ? 0 : Math.round(parsedAmount * 100)

    setIsSubmitting(true)
    try {
      const result = await onSubmit({
        name: name.trim(),
        vendor: vendor.trim() || null,
        planName: planName.trim() || null,
        category,
        amountCents: resolvedAmountCents,
        currency,
        billingCycle,
        status,
        startedAt: startedAt || null,
        nextBillingDate,
        trialEndsAt: status === 'trial' ? nextBillingDate : null,
        trialConvertsToPaid: status === 'trial' ? Boolean(trialConvertsToPaid && parsedAmount > 0) : false,
        paymentMethod: paymentMethod.trim() || null,
        websiteUrl: normalizedUrl,
        reminderDaysBefore: Math.min(60, Math.max(0, Number.parseInt(reminderDays || '3', 10) || 0)),
        notes: notes.trim() || null,
        evaluation: {
          usageFrequency,
          importance,
          satisfaction,
        },
      })
      if (result !== false) {
        onOpenChange(false)
      } else {
        setSubmitError('Unable to save subscription. Please review the alert and retry.')
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save subscription.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={initialValue ? `Edit ${initialValue.name}` : 'Add Subscription'}
      description="Track recurring costs, renewal dates, payment method, and perceived value."
      size="lg"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        {/* 1 & 2: Name, Provider & Plan */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label="Subscription Name"
            required
            placeholder="e.g. Spotify Premium, Figma, Netflix"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
          />
          <FormField
            label="Provider / Brand"
            placeholder="e.g. Spotify AB, Figma Inc."
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
          />
          <FormField
            label="Plan Name (optional)"
            placeholder="e.g. Premium Duo, Pro"
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
          />
        </div>

        {/* 4, 5 & 6: Amount, Currency, Billing Frequency */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <div className="space-y-1">
            <FormField
              label={status === 'trial' ? 'Expected First Payment' : 'Subscription Amount'}
              type="number"
              step="0.01"
              min="0"
              required={status !== 'trial'}
              placeholder={
                status === 'trial'
                  ? 'Optional (leave 0 if free)'
                  : currency === 'INR'
                    ? '199.00'
                    : '15.00'
              }
              value={priceInput}
              onChange={(e) => {
                setPriceInput(e.target.value)
                const v = Number.parseFloat(e.target.value)
                if (status === 'trial' && !Number.isNaN(v) && v > 0) {
                  setTrialConvertsToPaid(true)
                }
              }}
              error={fieldErrors.amount}
            />
            {monthlyEquivalentPreviewCents !== null && billingCycle !== 'monthly' && (
              <p className="font-numeric text-[11px] text-muted-foreground">
                ≈ {formatCurrencyFromCents(monthlyEquivalentPreviewCents, currency)}/mo equivalent
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Currency</span>
            <DropdownSelect
              value={currency}
              onValueChange={setCurrency}
              options={CURRENCY_OPTIONS}
              ariaLabel="Currency"
            />
          </div>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Billing Frequency</span>
            <DropdownSelect
              value={billingCycle}
              onValueChange={setBillingCycle}
              options={cycleOptions}
              ariaLabel="Billing Frequency"
            />
          </div>
        </div>

        {/* 3 & 12: Category & Status */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Category</span>
            <DropdownSelect
              value={category}
              onValueChange={setCategory}
              options={CATEGORY_OPTIONS}
              ariaLabel="Category"
            />
          </div>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Subscription Status</span>
            <DropdownSelect
              value={status}
              onValueChange={setStatus}
              options={STATUS_OPTIONS}
              ariaLabel="Subscription Status"
            />
          </div>
        </div>

        {/* 8, 7 & 9: Start Date, Next Renewal / Trial End Date, Reminder */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label={status === 'trial' ? 'Trial Start Date' : 'Start Date'}
            type="date"
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
            error={fieldErrors.startedAt}
          />
          <FormField
            label={status === 'trial' ? 'Trial End Date' : 'Next Renewal Date'}
            type="date"
            required
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
            error={fieldErrors.nextBillingDate}
          />
          {status === 'trial' ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Trial Reminder</span>
              <DropdownSelect
                value={['0', '1', '3', '7'].includes(reminderDays) ? reminderDays : '3'}
                onValueChange={setReminderDays}
                options={TRIAL_REMINDER_SELECT_OPTIONS}
                ariaLabel="Trial Reminder"
              />
            </div>
          ) : (
            <FormField
              label="Reminder Lead (days)"
              type="number"
              min="0"
              max="60"
              value={reminderDays}
              onChange={(e) => setReminderDays(e.target.value)}
            />
          )}
        </div>

        {status === 'trial' && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-elevated/50 px-3 py-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={trialConvertsToPaid}
              onChange={(e) => setTrialConvertsToPaid(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            <span>
              Expected to convert into a paid subscription at the amount above after the trial ends
              (leave unchecked if not entered).
            </span>
          </label>
        )}

        {/* Payment Method + Quick Chips */}
        <div className="space-y-2">
          <FormField
            label="Payment Method"
            placeholder="e.g. HDFC Credit Card •••• 4242, UPI"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            error={fieldErrors.paymentMethod}
          />
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_METHOD_SUGGESTIONS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className="font-ui rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        {/* 10 & 11: Website (optional) & Notes (optional) */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField
            label="Subscription Website (optional)"
            type="url"
            placeholder="https://spotify.com"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            error={fieldErrors.websiteUrl}
          />
          <FormField
            label="Notes (optional)"
            placeholder="Plan tier, shared seats, or cancel reminder..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Value Engine Self-Evaluation */}
        <div className="rounded-xl border border-border bg-surface-elevated/55 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <p className="font-heading text-xs font-bold text-foreground">
                Subscription Value Evaluation
              </p>
              <p className="font-ui text-[11px] text-muted-foreground">
                Self-reported evaluation used for your Health Score.
              </p>
            </div>
            <Badge
              variant={
                livePreview.classification === 'High Value' ||
                livePreview.classification === 'Good Value'
                  ? 'success'
                  : livePreview.classification === 'Review'
                    ? 'warning'
                    : 'destructive'
              }
            >
              <span className="font-numeric font-semibold">{livePreview.score}/100</span>
              <span>· {livePreview.classification}</span>
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Usage Frequency
              </span>
              <DropdownSelect
                value={usageFrequency}
                onValueChange={setUsageFrequency}
                options={USAGE_OPTIONS}
                ariaLabel="Usage Frequency"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Perceived Importance
              </span>
              <DropdownSelect
                value={importance}
                onValueChange={setImportance}
                options={IMPORTANCE_OPTIONS}
                ariaLabel="Perceived Importance"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Satisfaction
              </span>
              <DropdownSelect
                value={satisfaction}
                onValueChange={setSatisfaction}
                options={SATISFACTION_OPTIONS}
                ariaLabel="Satisfaction"
              />
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-muted-foreground">
            {livePreview.rationale} Affordability (15%) updates automatically from your monthly
            cost{monthlyBudgetCents ? ' relative to your budget' : ' (neutral without a budget)'}.
          </p>
        </div>

        <p className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          Subpilot is a subscription tracking platform — it does not process payments or
          automatically cancel external accounts.
        </p>

        {submitError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {submitError}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {initialValue ? 'Save changes' : 'Add subscription'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
