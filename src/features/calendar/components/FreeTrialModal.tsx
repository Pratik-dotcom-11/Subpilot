import { Check, Info, ShieldAlert } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DropdownSelect, FormField, Modal } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  UpdateSubscriptionInput,
} from '@/types'
import { addDaysIso, getTodayIsoInTimezone, TRIAL_REMINDER_OPTIONS } from '../schedule'

interface FreeTrialModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  subscriptions: readonly Subscription[]
  defaultCurrency?: string
  timeZone?: string
  onCreateTrial: (input: CreateSubscriptionInput) => Promise<boolean | void>
  onConvertExistingToTrial: (
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ) => Promise<boolean | void>
}

interface TrialFieldErrors {
  associatedName?: string
  trialStartDate?: string
  trialEndDate?: string
  expectedAmount?: string
}

const CATEGORY_OPTIONS: readonly SelectOption<SubscriptionCategory>[] = (
  Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]
).map(([value, label]) => ({ value, label }))

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  value: code,
  label: code,
}))

const CYCLE_OPTIONS: readonly SelectOption<BillingCycle>[] = [
  { value: 'weekly', label: BILLING_CYCLE_LABELS.weekly },
  { value: 'monthly', label: BILLING_CYCLE_LABELS.monthly },
  { value: 'quarterly', label: BILLING_CYCLE_LABELS.quarterly },
  { value: 'half_yearly', label: BILLING_CYCLE_LABELS.half_yearly },
  { value: 'annual', label: BILLING_CYCLE_LABELS.annual },
]

const REMINDER_OPTIONS: readonly SelectOption<string>[] = TRIAL_REMINDER_OPTIONS.map((opt) => ({
  value: String(opt.value),
  label: opt.label,
}))

export function FreeTrialModal({
  open,
  onOpenChange,
  subscriptions,
  defaultCurrency = DEFAULT_CURRENCY,
  timeZone = 'Asia/Kolkata',
  onCreateTrial,
  onConvertExistingToTrial,
}: FreeTrialModalProps) {
  const todayIso = useMemo(() => getTodayIsoInTimezone(timeZone), [timeZone])
  const defaultEndIso = useMemo(() => addDaysIso(todayIso, 7) ?? todayIso, [todayIso])

  const convertibleSubs = useMemo(
    () => subscriptions.filter((sub) => !sub.archivedAt && sub.status !== 'canceled'),
    [subscriptions],
  )

  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [selectedExistingId, setSelectedExistingId] = useState<string>(
    convertibleSubs[0]?.id ?? '',
  )
  const [associatedName, setAssociatedName] = useState('')
  const [vendor, setVendor] = useState('')
  const [category, setCategory] = useState<SubscriptionCategory>('software')
  const [trialStartDate, setTrialStartDate] = useState(todayIso)
  const [trialEndDate, setTrialEndDate] = useState(defaultEndIso)
  const [expectedFirstPayment, setExpectedFirstPayment] = useState('')
  const [currency, setCurrency] = useState(defaultCurrency)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly')
  const [confirmedPaidConversion, setConfirmedPaidConversion] = useState(false)
  const [reminderDays, setReminderDays] = useState('3')
  const [errors, setErrors] = useState<TrialFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const existingOptions = useMemo<SelectOption<string>[]>(
    () =>
      convertibleSubs.map((sub) => ({
        value: sub.id,
        label: `${sub.name} (${sub.currency} ${(sub.amountCents / 100).toFixed(2)})`,
      })),
    [convertibleSubs],
  )

  const handleSelectExisting = (id: string) => {
    setSelectedExistingId(id)
    const found = convertibleSubs.find((s) => s.id === id)
    if (found) {
      setCurrency(found.currency)
      setBillingCycle(found.billingCycle)
      if (found.amountCents > 0) {
        setExpectedFirstPayment((found.amountCents / 100).toFixed(2))
      }
    }
  }

  const validate = (): boolean => {
    const nextErrors: TrialFieldErrors = {}

    if (mode === 'new' && !associatedName.trim()) {
      nextErrors.associatedName = 'Enter the subscription or service name for this free trial.'
    }
    if (mode === 'existing' && !selectedExistingId) {
      nextErrors.associatedName = 'Select an existing subscription to mark as Trial.'
    }
    if (!trialStartDate) {
      nextErrors.trialStartDate = 'Trial start date is required.'
    }
    if (!trialEndDate) {
      nextErrors.trialEndDate = 'Trial end date is required.'
    } else if (trialStartDate && trialEndDate < trialStartDate) {
      nextErrors.trialEndDate = 'Trial end date cannot be before trial start date.'
    }

    if (expectedFirstPayment.trim()) {
      const parsed = Number.parseFloat(expectedFirstPayment)
      if (Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0) {
        nextErrors.expectedAmount = 'Enter a valid non-negative payment amount.'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)
    if (!validate()) return

    const parsedAmount = expectedFirstPayment.trim()
      ? Number.parseFloat(expectedFirstPayment)
      : 0
    const amountCents = confirmedPaidConversion && parsedAmount > 0 ? Math.round(parsedAmount * 100) : 0
    const reminderDaysBefore = Number.parseInt(reminderDays, 10)

    setIsSubmitting(true)
    try {
      const result =
        mode === 'existing' && selectedExistingId
          ? await onConvertExistingToTrial(selectedExistingId, {
              status: 'trial',
              startedAt: trialStartDate,
              nextBillingDate: trialEndDate,
              trialEndsAt: trialEndDate,
              trialConvertsToPaid: Boolean(confirmedPaidConversion && parsedAmount > 0),
              amountCents: confirmedPaidConversion ? Math.round(parsedAmount * 100) : 0,
              currency,
              billingCycle,
              reminderDaysBefore: Number.isNaN(reminderDaysBefore) ? 3 : reminderDaysBefore,
            })
          : await onCreateTrial({
              name: associatedName.trim(),
              vendor: vendor.trim() || null,
              category,
              amountCents,
              currency,
              billingCycle,
              status: 'trial',
              startedAt: trialStartDate,
              nextBillingDate: trialEndDate,
              trialEndsAt: trialEndDate,
              trialConvertsToPaid: Boolean(confirmedPaidConversion && parsedAmount > 0),
              reminderDaysBefore: Number.isNaN(reminderDaysBefore) ? 3 : reminderDaysBefore,
            })
      if (result !== false) {
        onOpenChange(false)
      } else {
        setSubmitError('Unable to save trial details. Please review the alert and retry.')
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save free trial.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Free Trial Protection"
      description="Track a standalone free trial or link one to an existing subscription without assuming automatic conversion."
      size="lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        {convertibleSubs.length > 0 && (
          <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setMode('new')}
              className={cn(
                'font-ui rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'new'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Add separate free trial
            </button>
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={cn(
                'font-ui rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'existing'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Link existing subscription
            </button>
          </div>
        )}

        {mode === 'existing' ? (
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">
              Associated Subscription
            </span>
            <DropdownSelect
              value={selectedExistingId}
              onValueChange={handleSelectExisting}
              options={existingOptions}
              ariaLabel="Associated Subscription"
            />
            {errors.associatedName && (
              <p className="text-xs text-destructive">{errors.associatedName}</p>
            )}
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-3">
            <FormField
              label="Associated Subscription"
              required
              placeholder="e.g. Adobe Acrobat Pro, ChatGPT Plus"
              value={associatedName}
              onChange={(e) => setAssociatedName(e.target.value)}
              error={errors.associatedName}
            />
            <FormField
              label="Provider / Brand (optional)"
              placeholder="e.g. Adobe Inc."
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Category</span>
              <DropdownSelect
                value={category}
                onValueChange={setCategory}
                options={CATEGORY_OPTIONS}
                ariaLabel="Category"
              />
            </div>
          </div>
        )}

        {/* Trial Dates & Reminder Timing */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label="Trial Start Date"
            type="date"
            required
            value={trialStartDate}
            onChange={(e) => setTrialStartDate(e.target.value)}
            error={errors.trialStartDate}
          />
          <FormField
            label="Trial End Date"
            type="date"
            required
            value={trialEndDate}
            onChange={(e) => setTrialEndDate(e.target.value)}
            error={errors.trialEndDate}
          />
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Trial Reminder</span>
            <DropdownSelect
              value={reminderDays}
              onValueChange={setReminderDays}
              options={REMINDER_OPTIONS}
              ariaLabel="Trial Reminder"
            />
          </div>
        </div>

        {/* Expected First Payment & Currency */}
        <div className="rounded-xl border border-border bg-surface-elevated/50 p-3.5 space-y-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div>
              <p className="font-heading text-xs font-bold text-foreground">
                Post-Trial Conversion (Optional)
              </p>
              <p className="font-ui text-[11px] text-muted-foreground">
                Subpilot never assumes a trial automatically becomes paid unless you explicitly
                enter conversion details below.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
            <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                checked={confirmedPaidConversion}
                onChange={(e) => setConfirmedPaidConversion(e.target.checked)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded border transition-colors',
                  confirmedPaidConversion
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border-strong bg-background text-transparent',
                )}
              >
                <Check className="h-3 w-3" />
              </span>
            </span>
            <span>I entered an expected first payment if this trial continues after expiration</span>
          </label>

          <div className="grid gap-3.5 sm:grid-cols-3">
            <FormField
              label="Expected First Payment"
              type="number"
              step="0.01"
              min="0"
              disabled={!confirmedPaidConversion}
              placeholder={confirmedPaidConversion ? '499.00' : 'Not assuming conversion'}
              value={confirmedPaidConversion ? expectedFirstPayment : ''}
              onChange={(e) => setExpectedFirstPayment(e.target.value)}
              error={errors.expectedAmount}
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
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Post-Trial Cycle</span>
              <DropdownSelect
                value={billingCycle}
                onValueChange={setBillingCycle}
                options={CYCLE_OPTIONS}
                ariaLabel="Post-Trial Billing Frequency"
              />
            </div>
          </div>
        </div>

        <p className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
          Trial events are derived from your Supabase subscriptions ledger. Cancel trials directly
          with the vendor before expiration.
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
            Save free trial
          </Button>
        </div>
      </form>
    </Modal>
  )
}
