import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import { DataTable, type DataTableColumn, EmptyState } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSubscriptions } from '@/features/subscriptions'
import { AppLayout } from '@/layouts/AppLayout'
import { BILLING_CYCLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Subscription } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function CalendarPage() {
  const prefersReduced = useReducedMotion()
  const { subscriptions, isLoading, error, refresh } = useSubscriptions()
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  const activeSubs = useMemo(() => {
    return subscriptions
      .filter((sub) => sub.status === 'active' || sub.status === 'trial')
      .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate))
  }, [subscriptions])

  const year = cursorDate.getFullYear()
  const month = cursorDate.getMonth()
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(cursorDate)

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<{ day: number | null; isoDate: string | null }> = []

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, isoDate: null })
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const mm = String(month + 1).padStart(2, '0')
      const dd = String(day).padStart(2, '0')
      cells.push({ day, isoDate: `${year}-${mm}-${dd}` })
    }
    return cells
  }, [year, month])

  const subsByDate = useMemo(() => {
    const map = new Map<string, Subscription[]>()
    for (const sub of activeSubs) {
      const list = map.get(sub.nextBillingDate) ?? []
      list.push(sub)
      map.set(sub.nextBillingDate, list)
    }
    return map
  }, [activeSubs])

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10))

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'nextBillingDate',
      header: 'Billing Date',
      sortAccessor: (row) => row.nextBillingDate,
      cell: (row) => (
        <span className="font-mono text-xs text-foreground">
          {formatShortDate(row.nextBillingDate)}
        </span>
      ),
    },
    {
      id: 'service',
      header: 'Subscription',
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">{BILLING_CYCLE_LABELS[row.billingCycle]}</p>
        </div>
      ),
    },
    {
      id: 'countdown',
      header: 'Window',
      cell: (row) => {
        const days = daysUntilDate(row.nextBillingDate)
        if (days === null) return <Badge variant="outline">Scheduled</Badge>
        if (days < 0) return <Badge variant="outline">Past</Badge>
        if (days <= 3) return <Badge variant="warning">In {days}d</Badge>
        return <Badge variant="secondary">In {days}d</Badge>
      },
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortAccessor: (row) => row.amountCents,
      cell: (row) => (
        <span className="font-mono font-medium tabular-nums">
          {formatCurrencyFromCents(row.amountCents, row.currency)}
        </span>
      ),
    },
  ]

  return (
    <AppLayout title="Calendar" subtitle="Upcoming renewal schedule and charge windows">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>{monthLabel}</CardTitle>
              <CardDescription>Visual renewal dates across active and trial plans</CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous month"
                onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const now = new Date()
                  setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1))
                }}
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next month"
                onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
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
                key={monthLabel}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeOut }}
                className="mt-1 grid grid-cols-7 gap-1.5"
              >
                {calendarCells.map((cell, index) => {
                  if (!cell.day || !cell.isoDate) {
                    return <div key={`blank-${index}`} className="min-h-20 rounded-lg bg-muted/20" />
                  }
                  const daySubs = subsByDate.get(cell.isoDate) ?? []
                  const isToday = cell.isoDate === todayIso
                  return (
                    <div
                      key={cell.isoDate}
                      className={cn(
                        'flex min-h-20 flex-col gap-1 rounded-lg border border-border bg-card p-1.5 text-left transition-all duration-150 hover:border-border-strong',
                        isToday && 'border-primary bg-primary/5',
                      )}
                    >
                      <span
                        className={cn(
                          'font-mono text-[11px] font-medium',
                          isToday ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {cell.day}
                      </span>
                      <div className="space-y-1">
                        {daySubs.slice(0, 2).map((sub) => (
                          <div
                            key={sub.id}
                            className="truncate rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                            title={`${sub.name} — ${formatCurrencyFromCents(sub.amountCents, sub.currency)}`}
                          >
                            {sub.name}
                          </div>
                        ))}
                        {daySubs.length > 2 && (
                          <span className="block text-[10px] text-muted-foreground">
                            +{daySubs.length - 2} more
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
              All upcoming billing events sorted by next renewal date.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeSubs.length === 0 && !isLoading && !error ? (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming renewals scheduled"
                description="Add subscriptions to populate your monthly and annual charge calendar."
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
      </div>
    </AppLayout>
  )
}
