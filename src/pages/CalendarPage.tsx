import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import { DataTable, EmptyState, ServiceAvatar, type DataTableColumn } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SubscriptionDetailModal, SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { CreateSubscriptionInput, Subscription } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

interface CalendarDayCell {
  isoDate: string | null
  day: number | null
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function buildMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstDayOfMonth = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: CalendarDayCell[] = []

  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push({ isoDate: null, day: null })
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(month + 1).padStart(2, '0')
    const dd = String(day).padStart(2, '0')
    cells.push({ isoDate: `${year}-${mm}-${dd}`, day })
  }
  return cells
}

function buildWeekGrid(anchorDate: Date): CalendarDayCell[] {
  const start = new Date(anchorDate)
  start.setDate(anchorDate.getDate() - anchorDate.getDay())
  const cells: CalendarDayCell[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    cells.push({ isoDate: `${yyyy}-${mm}-${dd}`, day: d.getDate() })
  }
  return cells
}

export function CalendarPage() {
  const prefersReduced = useReducedMotion()
  const { notify } = useNotifications()
  const { subscriptions, isLoading, error, refresh, updateSubscription, deleteSubscription } =
    useSubscriptions()
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month')
  const [cursorDate, setCursorDate] = useState(() => new Date())
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)

  const year = cursorDate.getFullYear()
  const month = cursorDate.getMonth()
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    cursorDate,
  )

  const activeSubs = useMemo(
    () => subscriptions.filter((sub) => sub.status === 'active' || sub.status === 'trial'),
    [subscriptions],
  )

  const subsByDate = useMemo(() => {
    const map = new Map<string, Subscription[]>()
    for (const sub of activeSubs) {
      const key = sub.nextBillingDate.slice(0, 10)
      const list = map.get(key) ?? []
      list.push(sub)
      map.set(key, list)
    }
    return map
  }, [activeSubs])

  const calendarCells = useMemo(
    () => (viewMode === 'month' ? buildMonthGrid(year, month) : buildWeekGrid(cursorDate)),
    [cursorDate, month, viewMode, year],
  )

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10))

  const handleNavigate = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      setCursorDate(new Date(year, month + direction, 1))
    } else {
      const next = new Date(cursorDate)
      next.setDate(cursorDate.getDate() + direction * 7)
      setCursorDate(next)
    }
  }

  const handleSaveEdit = async (input: CreateSubscriptionInput) => {
    if (!editingSub) return
    const res = await updateSubscription(editingSub.id, input)
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${input.name} updated`, variant: 'success' })
    setEditingSub(null)
  }

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'nextBillingDate',
      header: 'Billing Date',
      sortAccessor: (row) => row.nextBillingDate,
      cell: (row) => (
        <span className="font-numeric text-xs text-foreground">
          {formatShortDate(row.nextBillingDate)}
        </span>
      ),
    },
    {
      id: 'service',
      header: 'Subscription',
      cell: (row) => (
        <button
          type="button"
          onClick={() => setSelectedSub(row)}
          className="flex items-center gap-2.5 text-left hover:underline"
        >
          <ServiceAvatar name={row.name} category={row.category} size="sm" />
          <div>
            <p className="font-heading font-semibold text-foreground">{row.name}</p>
            <p className="font-ui text-xs text-muted-foreground">
              {BILLING_CYCLE_LABELS[row.billingCycle]}
            </p>
          </div>
        </button>
      ),
    },
    {
      id: 'countdown',
      header: 'Status Window',
      cell: (row) => {
        const days = daysUntilDate(row.nextBillingDate)
        if (days === null) return <Badge variant="outline">Scheduled</Badge>
        if (days < 0) return <Badge variant="success">Recently Paid</Badge>
        if (row.status === 'trial') return <Badge variant="warning">Trial ends in {days}d</Badge>
        if (days <= 3) return <Badge variant="default">Due in {days}d</Badge>
        return <Badge variant="secondary">In {days}d</Badge>
      },
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortAccessor: (row) => row.amountCents,
      cell: (row) => (
        <span className="font-numeric font-semibold text-foreground">
          {formatCurrencyFromCents(row.amountCents, row.currency)}
        </span>
      ),
    },
  ]

  return (
    <AppLayout
      title="Calendar"
      subtitle="Upcoming renewal schedule and charge windows"
      backgroundVariant="calendar"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                {monthLabel}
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
                  <span className="h-2 w-2 rounded-full bg-success" /> Past / paid window
                </span>
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous period"
                  onClick={() => handleNavigate(-1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCursorDate(new Date())}>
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
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1.5">
                  {day}
                </div>
              ))}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${viewMode}-${monthLabel}-${cursorDate.getDate()}`}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeOut }}
                className="mt-1 grid grid-cols-7 gap-1.5"
              >
                {calendarCells.map((cell, index) => {
                  if (!cell.day || !cell.isoDate) {
                    return <div key={`blank-${index}`} className="min-h-20 rounded-lg bg-muted/25" />
                  }
                  const daySubs = subsByDate.get(cell.isoDate) ?? []
                  const isToday = cell.isoDate === todayIso
                  const isPast = cell.isoDate < todayIso
                  return (
                    <div
                      key={cell.isoDate}
                      className={cn(
                        'flex flex-col gap-1 rounded-lg border border-border bg-card p-1.5 text-left transition-all duration-150 hover:border-border-strong',
                        viewMode === 'week' ? 'min-h-32' : 'min-h-20',
                        isToday && 'border-primary bg-primary/[0.04]',
                      )}
                    >
                      <span
                        className={cn(
                          'font-numeric text-[11px] font-medium',
                          isToday ? 'font-bold text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {cell.day}
                      </span>
                      <div className="space-y-1">
                        {daySubs.slice(0, viewMode === 'week' ? 4 : 2).map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSelectedSub(sub)}
                            className={cn(
                              'block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-85',
                              sub.status === 'trial'
                                ? 'bg-warning/15 text-warning'
                                : isPast
                                  ? 'bg-success/15 text-success'
                                  : 'bg-primary/15 text-primary',
                            )}
                            title={`${sub.name} — ${formatCurrencyFromCents(sub.amountCents, sub.currency)}`}
                          >
                            {sub.name}
                          </button>
                        ))}
                        {daySubs.length > (viewMode === 'week' ? 4 : 2) && (
                          <span className="block text-[10px] text-muted-foreground">
                            +{daySubs.length - (viewMode === 'week' ? 4 : 2)} more
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </motion.div>
            </AnimatePresence>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Chronological Renewals</CardTitle>
            <CardDescription>
              Select any subscription to inspect payment method, schedule, or Health Score.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeSubs.length === 0 && !isLoading && !error ? (
              <EmptyState
                icon={CalendarDays}
                scriptAccent="nothing scheduled"
                title="No upcoming renewals scheduled"
                description="Add subscriptions to populate your monthly and weekly charge calendar."
                action={
                  <Button asChild size="sm">
                    <Link to={ROUTES.subscriptions}>Add subscription</Link>
                  </Button>
                }
                className="border-border/70 py-10"
              />
            ) : (
              <DataTable
                data={activeSubs}
                columns={columns}
                getRowKey={(row) => row.id}
                isLoading={isLoading}
                errorMessage={error?.message}
                onRetry={() => void refresh()}
              />
            )}
          </CardContent>
        </Card>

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
              if (!res.error) notify({ title: `${sub.name} deleted`, variant: 'info' })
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
            onSubmit={handleSaveEdit}
          />
        )}
      </div>
    </AppLayout>
  )
}
