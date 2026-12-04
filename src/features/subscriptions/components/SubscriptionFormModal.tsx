import { Info } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DropdownSelect, FormField, Modal } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { computeHealthEvaluation } from '@/features/analytics'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import type {
  AffordabilityLevel,
  BillingCycle,
  CreateSubscriptionInput,
  ImportanceLevel,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
  UsageFrequency,
} from '@/types'

const CATEGORY_OPTIONS: readonly SelectOption<SubscriptionCategory>[] = (
  Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]
).map(([value, label]) => ({ value, label }))

const CYCLE_OPTIONS: readonly SelectOption<BillingCycle>[] = (
  Object.entries(BILLING_CYCLE_LABELS) as [BillingCycle, string][]
).map(([value, label]) => ({ value, label }))

const STATUS_OPTIONS: readonly SelectOption<SubscriptionStatus>[] = (
  Object.entries(SUBSCRIPTION_STATUS_LABELS) as [SubscriptionStatus, string][]
).map(([value, label]) => ({ value, label }))

const CURRENCY_OPTIONS: readonly SelectOption<string>[] = SUPPORTED_CURRENCIES.map((code) => ({
  value: code,
  label: code,
}))

const USAGE_OPTIONS: readonly SelectOption<UsageFrequency>[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'rarely', label: 'Rarely' },
  { value: 'unused', label: 'Unused' },
]

const IMPORTANCE_OPTIONS: readonly SelectOption<ImportanceLevel>[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

const AFFORDABILITY_OPTIONS: readonly SelectOption<AffordabilityLevel>[] = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'tight', label: 'Tight' },
]

const SATISFACTION_OPTIONS: readonly SelectOption<string>[] = [
  { value: '5', label: '5 / 5 — Essential' },
  { value: '4', label: '4 / 5 — Satisfied' },
  { value: '3', label: '3 / 5 — Neutral' },
  { value: '2', label: '2 / 5 — Underwhelming' },
  { value: '1', label: '1 / 5 — Poor' },
]

interface SubscriptionFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialValue?: Subscription | null
  defaultCurrency?: string
  onSubmit: (input: CreateSubscriptionInput) => Promise<void>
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
  defaultCurrency = DEFAULT_CURRENCY,
  onSubmit,
}: SubscriptionFormModalProps) {
  const [name, setName] = useState(initialValue?.name ?? '')
  const [vendor, setVendor] = useState(initialValue?.vendor ?? '')
  const [category, setCategory] = useState<SubscriptionCategory>(
    initialValue?.category ?? 'productivity',
  )
  const [priceInput, setPriceInput] = useState(
    initialValue ? (initialValue.amountCents / 100).toFixed(2) : '',
  )
  const [currency, setCurrency] = useState(initialValue?.currency ?? defaultCurrency)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialValue?.billingCycle ?? 'monthly',
  )
  const [status, setStatus] = useState<SubscriptionStatus>(initialValue?.status ?? 'active')
  const [startedAt, setStartedAt] = useState(initialValue?.startedAt ?? getTodayDate())
  const [nextBillingDate, setNextBillingDate] = useState(
    initialValue?.nextBillingDate ?? getDefaultNextDate(),
  )
  const [paymentMethod, setPaymentMethod] = useState(initialValue?.paymentMethod ?? '')
  const [reminderDays, setReminderDays] = useState(
    String(initialValue?.reminderDaysBefore ?? 3),
  )
  const [notes, setNotes] = useState(initialValue?.notes ?? '')

  // Value Engine user-evaluated factors
  const [usageFrequency, setUsageFrequency] = useState<UsageFrequency>(
    initialValue?.evaluation?.usageFrequency ?? 'weekly',
  )
  const [importance, setImportance] = useState<ImportanceLevel>(
    initialValue?.evaluation?.importance ?? 'medium',
  )
  const [satisfaction, setSatisfaction] = useState<string>(
    String(initialValue?.evaluation?.satisfaction ?? 4),
  )
  const [affordability, setAffordability] = useState<AffordabilityLevel>(
    initialValue?.evaluation?.affordability ?? 'comfortable',
  )

  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const livePreview = useMemo(
    () =>
      computeHealthEvaluation({
        usageFrequency,
        importance,
        satisfaction: Number.parseInt(satisfaction, 10) || 4,
        affordability,
      }),
    [affordability, importance, satisfaction, usageFrequency],
  )

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('Subscription name is required.')
      return
    }

    const parsedAmount = Number.parseFloat(priceInput)
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setFormError('Enter a valid non-negative price.')
      return
    }
    if (!nextBillingDate) {
      setFormError('Next billing date is required.')
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit({
        name: trimmedName,
        vendor: vendor.trim() || null,
        category,
        amountCents: Math.round(parsedAmount * 100),
        currency,
        billingCycle,
        status,
        startedAt: startedAt || null,
        nextBillingDate,
        paymentMethod: paymentMethod.trim() || null,
        reminderDaysBefore: Math.max(0, Number.parseInt(reminderDays || '3', 10) || 0),
        notes: notes.trim() || null,
        evaluation: {
          usageFrequency,
          importance,
          satisfaction: Number.parseInt(satisfaction, 10) || 4,
          affordability,
        },
      })
      onOpenChange(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={initialValue ? `Edit ${initialValue.name}` : 'Add Subscription'}
      description="Enter recurring billing details manually to track renewals and value."
      size="lg"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField
            label="Service Name"
            required
            placeholder="e.g. Figma, Linear, Spotify"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <FormField
            label="Vendor / Provider"
            placeholder="e.g. Figma Inc."
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label="Amount"
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="15.00"
            value={priceInput}
            onChange={(e) => setPriceInput(e.target.value)}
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
            <span className="block text-sm font-medium text-foreground">Billing Frequency</span>
            <DropdownSelect
              value={billingCycle}
              onValueChange={setBillingCycle}
              options={CYCLE_OPTIONS}
              ariaLabel="Billing Frequency"
            />
          </div>
        </div>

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
            <span className="block text-sm font-medium text-foreground">Status</span>
            <DropdownSelect
              value={status}
              onValueChange={setStatus}
              options={STATUS_OPTIONS}
              ariaLabel="Status"
            />
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label="Start Date"
            type="date"
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
          />
          <FormField
            label="Next Renewal Date"
            type="date"
            required
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
          />
          <FormField
            label="Payment Method"
            placeholder="e.g. Visa •••• 4242, UPI"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          <FormField
            label="Reminder Lead (days)"
            type="number"
            min="0"
            max="60"
            value={reminderDays}
            onChange={(e) => setReminderDays(e.target.value)}
          />
          <div className="sm:col-span-2">
            <FormField
              label="Optional Notes"
              placeholder="Seat count, renewal terms, or cancel instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Subscription Value Engine Self-Evaluation */}
        <div className="rounded-xl border border-border bg-surface-elevated/55 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <p className="font-heading text-xs font-bold text-foreground">
                Subscription Value Evaluation
              </p>
              <p className="font-ui text-[11px] text-muted-foreground">
                Self-reported metrics power your transparent Health Score.
              </p>
            </div>
            <Badge
              variant={
                livePreview.classification === 'High Value' ||
                livePreview.classification === 'Good Value'
                  ? 'success'
                  : livePreview.classification === 'Review Recommended'
                    ? 'warning'
                    : 'destructive'
              }
            >
              <span className="font-numeric font-semibold">{livePreview.score}/100</span>
              <span>· {livePreview.classification}</span>
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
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
                Importance
              </span>
              <DropdownSelect
                value={importance}
                onValueChange={setImportance}
                options={IMPORTANCE_OPTIONS}
                ariaLabel="Importance"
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
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Affordability
              </span>
              <DropdownSelect
                value={affordability}
                onValueChange={setAffordability}
                options={AFFORDABILITY_OPTIONS}
                ariaLabel="Affordability"
              />
            </div>
          </div>
        </div>

        <p className="font-ui flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          Subpilot records manual workspace entries and never connects to bank accounts.
        </p>

        {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}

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
