import { useState, type FormEvent } from 'react'
import { DropdownSelect, FormField, Modal } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
} from '@/lib/constants'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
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

interface SubscriptionFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialValue?: Subscription | null
  onSubmit: (input: CreateSubscriptionInput) => Promise<void>
}

function getDefaultNextDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  return d.toISOString().slice(0, 10)
}

export function SubscriptionFormModal({
  open,
  onOpenChange,
  initialValue,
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
  const [currency, setCurrency] = useState(initialValue?.currency ?? DEFAULT_CURRENCY)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialValue?.billingCycle ?? 'monthly',
  )
  const [status, setStatus] = useState<SubscriptionStatus>(initialValue?.status ?? 'active')
  const [nextBillingDate, setNextBillingDate] = useState(
    initialValue?.nextBillingDate ?? getDefaultNextDate(),
  )
  const [reminderDays, setReminderDays] = useState(
    String(initialValue?.reminderDaysBefore ?? 3),
  )
  const [notes, setNotes] = useState(initialValue?.notes ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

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
        nextBillingDate,
        reminderDaysBefore: Math.max(0, Number.parseInt(reminderDays || '3', 10) || 0),
        notes: notes.trim() || null,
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
      description="Track recurring billing cadence, price, and upcoming renewal reminder."
      size="lg"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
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

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            label="Price"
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
            <span className="block text-sm font-medium text-foreground">Billing Cycle</span>
            <DropdownSelect
              value={billingCycle}
              onValueChange={setBillingCycle}
              options={CYCLE_OPTIONS}
              ariaLabel="Billing Cycle"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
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
          <FormField
            label="Next Billing Date"
            type="date"
            required
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Reminder Lead (days)"
            type="number"
            min="0"
            max="60"
            value={reminderDays}
            onChange={(e) => setReminderDays(e.target.value)}
          />
          <FormField
            label="Notes"
            placeholder="Seat count, renewal plan, or cancel note..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}

        <div className="flex justify-end gap-2 pt-2">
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
