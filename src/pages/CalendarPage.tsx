import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Plus,
  ShieldAlert,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import {
  DataTable,
  DropdownSelect,
  EmptyState,
  SectionAmbientGlow,
  ServiceAvatar,
  StatCard,
  type DataTableColumn,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  addDaysIso,
  buildMonthCalendarCells,
  buildWeekCalendarCells,
  formatReminderLeadLabel,
  FreeTrialModal,
  getMonthRangeIso,
  getTodayIsoInTimezone,
  getTrialCountdownEntries,
  getUpcomingRenewalEntries,
  getWeekRangeIso,
  projectCalendarEvents,
  type CalendarEventItem,
  type UpcomingRenewalEntry,
} from '@/features/calendar'
import {
  SubscriptionDetailModal,
  SubscriptionFormModal,
  useSubscriptions,
} from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  getCategoryLabel,
  ROUTES,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type {
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  UpdateSubscriptionInput,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

type EventFilter = 'all' | 'renewal' | 'trial'

const CATEGORY_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All categories' },
  ...(Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

const EVENT_TYPE_OPTIONS: readonly SelectOption<EventFilter>[] = [
  { value: 'all', label: 'Renewals & Trials' },
  { value: 'renewal', label: 'Renewals only' },
  { value: 'trial', label: 'Trial expirations only' },
]

function parseMonthCursor(iso: string): { year: number; month: number } {
  const yyyy = Number.parseInt(iso.slice(0, 4), 10)
  const mm = Number.parseInt(iso.slice(5, 7), 10)
  return {
    year: Number.isNaN(yyyy) ? new Date().getFullYear() : yyyy,
    month: Number.isNaN(mm) ? new Date().getMonth() + 1 : mm,
  }
}

function formatMonthYearHeading(year: number, month1To12: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month1To12 - 1, 1)))
}

function formatDayShortHeading(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`))
}

export function CalendarPage() {
  const prefersReduced = useReducedMotion()
  const { user } = useAuth()
  const { notify } = useNotifications()
  const {
    subscriptions,
    monthlyBudgetCents,
    userTimezone,
    isLoading,
    error,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()

  const todayIso = useMemo(() => getTodayIsoInTimezone(userTimezone), [userTimezone])

  const [viewMode, setViewMode] = useState<'month' | 'week'>('month')
  const [cursorIso, setCursorIso] = useState<string>(() => getTodayIsoInTimezone('Asia/Kolkata'))
  const [selectedDayIso, setSelectedDayIso] = useState<string>(() =>
    getTodayIsoInTimezone('Asia/Kolkata'),
  )
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [eventFilter, setEventFilter] = useState<EventFilter>('all')
  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)

  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [trialModalOpen, setTrialModalOpen] = useState(false)

  useEffect(() => {
    let active = true
    const loadPrefs = () => {
      void intelligenceService.getPreferences(user?.id ?? null, user?.email ?? '').then((res) => {
        if (active && !res.error && res.data?.defaultCurrency) {
          setPreferredCurrency(res.data.defaultCurrency)
        }
      })
    }
    loadPrefs()
    window.addEventListener('subpilot:subscriptions-changed', loadPrefs)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', loadPrefs)
    }
  }, [user?.email, user?.id])

  const { year: cursorYear, month: cursorMonth } = useMemo(
    () => parseMonthCursor(cursorIso),
    [cursorIso],
  )

  const periodRange = useMemo(() => {
    return viewMode === 'month'
      ? getMonthRangeIso(cursorYear, cursorMonth)
      : getWeekRangeIso(cursorIso)
  }, [cursorIso, cursorMonth, cursorYear, viewMode])

  const calendarCells = useMemo(() => {
    return viewMode === 'month'
      ? buildMonthCalendarCells(cursorYear, cursorMonth)
      : buildWeekCalendarCells(cursorIso)
  }, [cursorIso, cursorMonth, cursorYear, viewMode])

  const categoryFilteredSubs = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (sub.archivedAt) return false
      return categoryFilter === 'all' || sub.category === categoryFilter
    })
  }, [categoryFilter, subscriptions])

  const projectedEvents = useMemo(() => {
    const all = projectCalendarEvents(
      categoryFilteredSubs,
      periodRange.startIso,
      periodRange.endIso,
      todayIso,
    )
    if (eventFilter === 'all') return all
    return all.filter((ev) => ev.eventType === eventFilter)
  }, [categoryFilteredSubs, eventFilter, periodRange.endIso, periodRange.startIso, todayIso])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>()
    for (const ev of projectedEvents) {
      const existing = map.get(ev.dateIso) ?? []
      existing.push(ev)
      map.set(ev.dateIso, existing)
    }
    return map
  }, [projectedEvents])

  const trialCountdowns = useMemo(
    () => getTrialCountdownEntries(categoryFilteredSubs, todayIso),
    [categoryFilteredSubs, todayIso],
  )

  const upcomingRenewals = useMemo(
    () => getUpcomingRenewalEntries(categoryFilteredSubs, todayIso),
    [categoryFilteredSubs, todayIso],
  )

  const periodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return formatMonthYearHeading(cursorYear, cursorMonth)
    }
    return `${formatDayShortHeading(periodRange.startIso)} – ${formatDayShortHeading(periodRange.endIso)}`
  }, [cursorMonth, cursorYear, periodRange.endIso, periodRange.startIso, viewMode])

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDayIso) ?? [],
    [eventsByDate, selectedDayIso],
  )

  const expiringSoonCount = useMemo(
    () => trialCountdowns.filter((t) => t.daysRemaining >= 0 && t.daysRemaining <= 7).length,
    [trialCountdowns],
  )

  const renewalsNext7DaysCount = useMemo(
    () => upcomingRenewals.filter((r) => r.daysRemaining >= 0 && r.daysRemaining <= 7).length,
    [upcomingRenewals],
  )

  const handleNavigate = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      let nextMonth = cursorMonth + direction
      let nextYear = cursorYear
      if (nextMonth < 1) {
        nextMonth = 12
        nextYear -= 1
      } else if (nextMonth > 12) {
        nextMonth = 1
        nextYear += 1
      }
      const nextIso = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-01`
      setCursorIso(nextIso)
      setSelectedDayIso(nextIso)
      return
    }

    const shifted = addDaysIso(cursorIso, direction * 7)
    if (shifted) {
      setCursorIso(shifted)
      setSelectedDayIso(shifted)
    }
  }

  const handleJumpToToday = () => {
    setCursorIso(todayIso)
    setSelectedDayIso(todayIso)
  }

  const handleCreateTrial = async (input: CreateSubscriptionInput): Promise<boolean> => {
    const res = await createSubscription(input)
    if (res.error) {
      notify({ title: 'Could not save trial', description: res.error.message, variant: 'error' })
      return false
    }
    notify({
      title: `Free trial protected: ${input.name}`,
      description: `Reminder set (${formatReminderLeadLabel(input.reminderDaysBefore ?? 3)}).`,
      variant: 'success',
    })
    return true
  }

  const handleConvertExistingToTrial = async (
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ): Promise<boolean> => {
    const res = await updateSubscription(subscriptionId, input)
    if (res.error) {
      notify({ title: 'Could not link trial', description: res.error.message, variant: 'error' })
      return false
    }
    notify({
      title: 'Trial protection attached',
      description: 'Updated subscription with explicit trial end date and reminder lead.',
      variant: 'success',
    })
    return true
  }

  const handleSaveEdit = async (input: CreateSubscriptionInput): Promise<boolean> => {
    if (!editingSub) return false
    const res = await updateSubscription(editingSub.id, input)
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return false
    }
    notify({ title: `${input.name} updated`, variant: 'success' })
    setEditingSub(null)
    return true
  }

  const upcomingColumns: readonly DataTableColumn<UpcomingRenewalEntry>[] = [
    {
      id: 'renewalIso',
      header: 'Renewal Date',
      sortAccessor: (row) => row.renewalIso,
      cell: (row) => (
        <div>
          <span className="font-numeric text-xs font-semibold text-foreground">
            {formatShortDate(row.renewalIso)}
          </span>
          <p className="font-ui text-[11px] text-muted-foreground">
            {row.daysRemaining === 0
              ? 'Today'
              : row.daysRemaining > 0
                ? `In ${row.daysRemaining} day${row.daysRemaining === 1 ? '' : 's'}`
                : `${Math.abs(row.daysRemaining)}d ago`}
          </p>
        </div>
      ),
    },
    {
      id: 'service',
      header: 'Subscription',
      sortAccessor: (row) => row.subscription.name,
      cell: (row) => (
        <button
          type="button"
          onClick={() => setSelectedSub(row.subscription)}
          className="flex items-center gap-2.5 text-left hover:underline"
        >
          <ServiceAvatar
            name={row.subscription.name}
            category={row.subscription.category}
            websiteUrl={row.subscription.websiteUrl}
            size="sm"
          />
          <div>
            <p className="font-heading text-xs font-semibold text-foreground">
              {row.subscription.name}
            </p>
            <p className="font-ui text-[11px] text-muted-foreground">
              {getCategoryLabel(row.subscription.category)} ·{' '}
              {BILLING_CYCLE_LABELS[row.subscription.billingCycle]}
            </p>
          </div>
        </button>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge variant={row.daysRemaining <= 3 && row.daysRemaining >= 0 ? 'warning' : 'success'}>
          {SUBSCRIPTION_STATUS_LABELS[row.subscription.status]}
        </Badge>
      ),
    },
    {
      id: 'amount',
      header: 'Expected Amount',
      align: 'right',
      sortAccessor: (row) => row.subscription.amountCents,
      cell: (row) => (
        <span className="font-numeric text-xs font-bold text-foreground">
          {formatCurrencyFromCents(row.subscription.amountCents, row.subscription.currency)}
        </span>
      ),
    },
  ]

  return (
    <AppLayout
      title="Calendar & Trial Protection"
      subtitle="Stay ahead of upcoming renewals and protect yourself from unintended free-trial conversions."
      backgroundVariant="calendar"
    >
      <div className="space-y-6">
        {/* Top Action Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Renewal Calendar &amp;{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Trial Shield.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              All calendar dates and countdowns follow your configured timezone ({userTimezone}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.settings}>Timezone: {userTimezone}</Link>
            </Button>
            <Button type="button" size="sm" onClick={() => setTrialModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Free Trial
            </Button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Today (Configured Timezone)"
            value={formatShortDate(todayIso)}
            description={userTimezone}
            icon={Clock}
            isLoading={isLoading}
          />
          <StatCard
            label="Events in Current View"
            value={String(projectedEvents.length)}
            numericValue={projectedEvents.length}
            formatNumericValue={(v) => String(v)}
            description={
              viewMode === 'month' ? `Projected across ${periodLabel}` : 'Selected 7-day window'
            }
            icon={CalendarDays}
            isLoading={isLoading}
          />
          <StatCard
            label="Renewals Due (7 Days)"
            value={String(renewalsNext7DaysCount)}
            numericValue={renewalsNext7DaysCount}
            formatNumericValue={(v) => String(v)}
            description="Active renewals scheduled in the next 7 days"
            icon={BellRing}
            isLoading={isLoading}
          />
          <StatCard
            label="Active Free Trials"
            value={String(trialCountdowns.length)}
            numericValue={trialCountdowns.length}
            formatNumericValue={(v) => String(v)}
            description={
              expiringSoonCount > 0
                ? `${expiringSoonCount} trial(s) expiring within 7 days`
                : 'No trials expiring within 7 days'
            }
            icon={ShieldAlert}
            trend={
              expiringSoonCount > 0
                ? { label: `${expiringSoonCount} due soon`, tone: 'negative' }
                : undefined
            }
            isLoading={isLoading}
          />
        </div>

        {/* Calendar Card (Month + Week + Filters) */}
        <div className="relative">
          <SectionAmbientGlow tone="orange" withDots />
          <Card>
            <CardHeader className="space-y-4">
              <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <span>{periodLabel}</span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {viewMode}ly view
                    </Badge>
                  </CardTitle>
                  <CardDescription className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-primary" /> Upcoming renewal
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-warning" /> Trial expiration
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-success" /> Past / completed window
                    </span>
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* View Switcher */}
                  <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('month')}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        viewMode === 'month'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('week')}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        viewMode === 'week'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      Week
                    </button>
                  </div>

                  {/* Period Navigation */}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Previous period"
                      onClick={() => handleNavigate(-1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleJumpToToday}>
                      Today
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Next period"
                      onClick={() => handleNavigate(1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Filters Row */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:max-w-lg">
                <DropdownSelect
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                  options={CATEGORY_FILTER_OPTIONS}
                  ariaLabel="Filter by category"
                />
                <DropdownSelect
                  value={eventFilter}
                  onValueChange={setEventFilter}
                  options={EVENT_TYPE_OPTIONS}
                  ariaLabel="Filter by renewal or trial event"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {viewMode === 'month' ? (
                <>
                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:gap-1.5">
                    {WEEKDAYS.map((day) => (
                      <div key={day} className="py-1.5">
                        {day}
                      </div>
                    ))}
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`month-${cursorYear}-${cursorMonth}`}
                      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeOut }}
                      className="grid grid-cols-7 gap-1 sm:gap-1.5"
                    >
                      {calendarCells.map((cell, index) => {
                        if (!cell.day || !cell.isoDate) {
                          return (
                            <div
                              key={`blank-${index}`}
                              className="min-h-14 rounded-lg bg-muted/25 sm:min-h-24"
                            />
                          )
                        }
                        const dayEvents = eventsByDate.get(cell.isoDate) ?? []
                        const isToday = cell.isoDate === todayIso
                        const isSelected = cell.isoDate === selectedDayIso
                        const isPast = cell.isoDate < todayIso
                        return (
                          <div
                            key={cell.isoDate}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedDayIso(cell.isoDate!)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setSelectedDayIso(cell.isoDate!)
                              }
                            }}
                            className={cn(
                              'flex min-h-14 cursor-pointer flex-col gap-1 rounded-lg border border-border bg-card p-1 text-left transition-all hover:border-border-strong sm:min-h-24 sm:p-1.5',
                              isToday && 'border-primary bg-primary/[0.06] ring-1 ring-primary/30',
                              isSelected && !isToday && 'border-primary/60',
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={cn(
                                  'font-numeric text-[11px] font-medium',
                                  isToday ? 'font-bold text-primary' : 'text-muted-foreground',
                                )}
                              >
                                {cell.day}
                              </span>
                              {isToday && (
                                <span className="hidden rounded bg-primary/15 px-1 text-[9px] font-semibold text-primary sm:inline">
                                  Today
                                </span>
                              )}
                            </div>

                            {/* Mobile compact dots */}
                            {dayEvents.length > 0 && (
                              <div className="flex flex-wrap gap-1 sm:hidden">
                                {dayEvents.slice(0, 3).map((ev) => (
                                  <span
                                    key={ev.id}
                                    className={cn(
                                      'h-1.5 w-1.5 rounded-full',
                                      ev.eventType === 'trial'
                                        ? 'bg-warning'
                                        : isPast
                                          ? 'bg-success'
                                          : 'bg-primary',
                                    )}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Desktop event pills */}
                            <div className="hidden space-y-1 sm:block">
                              {dayEvents.slice(0, 2).map((ev) => (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedSub(ev.subscription)
                                  }}
                                  className={cn(
                                    'flex w-full items-center justify-between gap-1 rounded px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-85',
                                    ev.eventType === 'trial'
                                      ? 'bg-warning/15 text-warning'
                                      : isPast
                                        ? 'bg-success/15 text-success'
                                        : 'bg-primary/15 text-primary',
                                  )}
                                  title={`${ev.subscription.name} · ${BILLING_CYCLE_LABELS[ev.subscription.billingCycle]}`}
                                >
                                  <span className="truncate">{ev.subscription.name}</span>
                                  <span className="font-numeric shrink-0 text-[9px]">
                                    {ev.expectedAmountCents !== null
                                      ? formatCurrencyFromCents(
                                          ev.expectedAmountCents,
                                          ev.subscription.currency,
                                        )
                                      : 'Trial'}
                                  </span>
                                </button>
                              ))}
                              {dayEvents.length > 2 && (
                                <span className="block text-[10px] text-muted-foreground">
                                  +{dayEvents.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </motion.div>
                  </AnimatePresence>

                  {/* Selected Day Event Details (Responsive mobile & desktop inspector) */}
                  <div className="rounded-xl border border-border bg-background/60 p-3.5">
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <p className="font-heading text-xs font-bold text-foreground">
                        Events on {formatShortDate(selectedDayIso)}
                        {selectedDayIso === todayIso && (
                          <Badge variant="default" className="ml-2 text-[10px]">
                            Today
                          </Badge>
                        )}
                      </p>
                      <span className="font-numeric text-[11px] text-muted-foreground">
                        {selectedDayEvents.length} item(s)
                      </span>
                    </div>
                    {selectedDayEvents.length === 0 ? (
                      <p className="font-ui text-xs text-muted-foreground">
                        No renewals or trial expirations scheduled for this date.
                      </p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {selectedDayEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedSub(ev.subscription)}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:border-primary/50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <ServiceAvatar
                                name={ev.subscription.name}
                                category={ev.subscription.category}
                                websiteUrl={ev.subscription.websiteUrl}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="font-heading truncate text-xs font-semibold text-foreground">
                                  {ev.subscription.name}
                                </p>
                                <p className="font-ui truncate text-[11px] text-muted-foreground">
                                  {ev.eventType === 'trial'
                                    ? 'Trial expiration'
                                    : ev.eventType === 'payment_failed'
                                      ? 'Payment failure'
                                      : 'Renewal'}{' '}
                                  ·{' '}
                                  {BILLING_CYCLE_LABELS[ev.subscription.billingCycle]} ·{' '}
                                  {SUBSCRIPTION_STATUS_LABELS[ev.subscription.status]}
                                </p>
                              </div>
                            </div>
                            <span className="font-numeric shrink-0 text-xs font-bold text-foreground">
                              {ev.expectedAmountCents !== null
                                ? formatCurrencyFromCents(
                                    ev.expectedAmountCents,
                                    ev.subscription.currency,
                                  )
                                : 'No charge'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Weekly View */
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                  {calendarCells.map((cell) => {
                    if (!cell.isoDate) return null
                    const dayEvents = eventsByDate.get(cell.isoDate) ?? []
                    const isToday = cell.isoDate === todayIso
                    return (
                      <div
                        key={cell.isoDate}
                        className={cn(
                          'flex min-h-40 flex-col gap-2 rounded-xl border border-border bg-card p-3',
                          isToday && 'border-primary bg-primary/[0.05] ring-1 ring-primary/30',
                        )}
                      >
                        <div className="flex items-center justify-between border-b border-border pb-2">
                          <span
                            className={cn(
                              'font-heading text-xs font-bold',
                              isToday ? 'text-primary' : 'text-foreground',
                            )}
                          >
                            {formatDayShortHeading(cell.isoDate)}
                          </span>
                          {isToday && (
                            <Badge variant="default" className="text-[10px]">
                              Today
                            </Badge>
                          )}
                        </div>
                        {dayEvents.length === 0 ? (
                          <p className="font-ui py-4 text-center text-[11px] text-muted-foreground">
                            Clear day
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {dayEvents.map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedSub(ev.subscription)}
                                className="w-full rounded-lg border border-border bg-background/80 p-2 text-left transition-colors hover:border-primary/50"
                              >
                                <div className="flex items-center gap-2">
                                  <ServiceAvatar
                                    name={ev.subscription.name}
                                    category={ev.subscription.category}
                                    websiteUrl={ev.subscription.websiteUrl}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-heading truncate text-xs font-semibold text-foreground">
                                      {ev.subscription.name}
                                    </p>
                                    <p className="font-numeric text-[10px] text-muted-foreground">
                                      {BILLING_CYCLE_LABELS[ev.subscription.billingCycle]}
                                    </p>
                                  </div>
                                </div>
                                <div className="mt-2 flex items-center justify-between gap-1">
                                  <Badge
                                    variant={ev.eventType === 'trial' ? 'warning' : 'secondary'}
                                    className="text-[9px]"
                                  >
                                    {SUBSCRIPTION_STATUS_LABELS[ev.subscription.status]}
                                  </Badge>
                                  <span className="font-numeric text-[11px] font-bold text-foreground">
                                    {ev.expectedAmountCents !== null
                                      ? formatCurrencyFromCents(
                                          ev.expectedAmountCents,
                                          ev.subscription.currency,
                                        )
                                      : 'No conversion'}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bottom Split: Trial Expiration Protection List + Chronological Upcoming Renewals */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Trial Expiration Countdown List */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
                    Trial Expiration List
                  </CardTitle>
                  <CardDescription>
                    Countdowns, expiration dates, and reminder windows for active trials.
                  </CardDescription>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setTrialModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Trial
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {trialCountdowns.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  scriptAccent="zero trial surprises"
                  title="No active free trials tracked"
                  description="Add a free trial separately or mark a subscription as Trial to get countdown alerts before it expires."
                  action={
                    <Button type="button" size="sm" onClick={() => setTrialModalOpen(true)}>
                      Add Free Trial
                    </Button>
                  }
                  className="border-border/70 py-8"
                />
              ) : (
                <div className="space-y-2.5">
                  {trialCountdowns.map((entry) => {
                    const sub = entry.subscription
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSub(sub)}
                        className="w-full rounded-xl border border-border bg-background/70 p-3.5 text-left transition-all hover:border-warning/50 hover:bg-card"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ServiceAvatar
                              name={sub.name}
                              category={sub.category}
                              websiteUrl={sub.websiteUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-heading truncate text-sm font-semibold text-foreground">
                                {sub.name}
                              </p>
                              <p className="font-ui text-[11px] text-muted-foreground">
                                Expires {formatShortDate(entry.expirationIso)} ·{' '}
                                {formatReminderLeadLabel(entry.reminderDaysBefore)}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant={
                              entry.daysRemaining <= 1
                                ? 'destructive'
                                : entry.daysRemaining <= 7
                                  ? 'warning'
                                  : 'secondary'
                            }
                            className="shrink-0 font-numeric"
                          >
                            {entry.daysRemaining === 0
                              ? 'Expires today'
                              : entry.daysRemaining > 0
                                ? `${entry.daysRemaining}d left`
                                : `Expired ${Math.abs(entry.daysRemaining)}d ago`}
                          </Badge>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[11px]">
                          <span className="text-muted-foreground">
                            Expected first payment:{' '}
                            <strong className="font-numeric text-foreground">
                              {entry.hasConfirmedPaidConversion &&
                              entry.expectedFirstPaymentCents !== null
                                ? `${formatCurrencyFromCents(entry.expectedFirstPaymentCents, sub.currency)} (${BILLING_CYCLE_LABELS[sub.billingCycle]})`
                                : 'None entered (no auto-conversion assumed)'}
                            </strong>
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              <p className="font-ui flex items-start gap-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  Subpilot never assumes a free trial will convert into a paid plan unless you enter
                  an expected payment amount.
                </span>
              </p>
            </CardContent>
          </Card>

          {/* Upcoming Renewals Table */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Upcoming Renewals List</CardTitle>
              <CardDescription>
                Chronological upcoming charges derived directly from your Supabase subscriptions.
                Click any row to open details.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {upcomingRenewals.length === 0 && !isLoading && !error ? (
                <EmptyState
                  icon={CalendarDays}
                  scriptAccent="nothing scheduled"
                  title="No active renewals scheduled"
                  description="Add recurring subscriptions to view your chronological upcoming renewals list."
                  action={
                    <Button asChild size="sm">
                      <Link to={ROUTES.subscriptions}>Add subscription</Link>
                    </Button>
                  }
                  className="border-border/70 py-10"
                />
              ) : (
                <DataTable
                  data={upcomingRenewals}
                  columns={upcomingColumns}
                  getRowKey={(row) => row.subscription.id}
                  isLoading={isLoading}
                  errorMessage={error?.message}
                  onRetry={() => void refresh()}
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Modals */}
        <SubscriptionDetailModal
          subscription={selectedSub}
          open={Boolean(selectedSub)}
          onOpenChange={(open) => {
            if (!open) setSelectedSub(null)
          }}
          onEdit={(sub) => {
            setSelectedSub(null)
            setEditingSub(sub)
          }}
          onDelete={(sub) => {
            void deleteSubscription(sub.id).then((res) => {
              if (res.error) {
                notify({ title: 'Delete failed', description: res.error.message, variant: 'error' })
                return
              }
              setSelectedSub(null)
              notify({ title: `${sub.name} deleted`, variant: 'info' })
            })
          }}
        />

        {editingSub && (
          <SubscriptionFormModal
            key={editingSub.id}
            open={Boolean(editingSub)}
            onOpenChange={(open) => {
              if (!open) setEditingSub(null)
            }}
            initialValue={editingSub}
            defaultCurrency={preferredCurrency}
            monthlyBudgetCents={monthlyBudgetCents}
            onSubmit={handleSaveEdit}
          />
        )}

        {trialModalOpen && (
          <FreeTrialModal
            open={trialModalOpen}
            onOpenChange={setTrialModalOpen}
            subscriptions={subscriptions}
            defaultCurrency={preferredCurrency}
            timeZone={userTimezone}
            onCreateTrial={handleCreateTrial}
            onConvertExistingToTrial={handleConvertExistingToTrial}
          />
        )}
      </div>
    </AppLayout>
  )
}
