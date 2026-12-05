import { Bell, CalendarDays, CheckCheck, Clock, Sparkles, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSubscriptions } from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type { UserNotificationRecord } from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { daysUntilDate, formatShortDate } from '@/utils/date'

export function NotificationDropdown() {
  const { user } = useAuth()
  const { subscriptions } = useSubscriptions()
  const { notifications: sessionToasts, notify, clearAll } = useNotifications()
  const [storedRecords, setStoredRecords] = useState<UserNotificationRecord[]>([])
  const [inAppEnabled, setInAppEnabled] = useState(true)
  const [renewalEnabled, setRenewalEnabled] = useState(true)
  const [trialEnabled, setTrialEnabled] = useState(true)
  const [dismissedDerivedTimestamps, setDismissedDerivedTimestamps] = useState<
    Record<string, string>
  >({})

  useEffect(() => {
    let active = true
    const loadNotifications = () => {
      void Promise.all([
        intelligenceService.listNotifications(user?.id ?? null),
        intelligenceService.getPreferences(user?.id ?? null, user?.email ?? ''),
      ]).then(([notifRes, prefRes]) => {
        if (!active) return
        if (!notifRes.error && notifRes.data) {
          setStoredRecords(notifRes.data)
        }
        if (!prefRes.error && prefRes.data) {
          setInAppEnabled(prefRes.data.inAppNotificationsEnabled)
          setRenewalEnabled(prefRes.data.renewalRemindersEnabled)
          setTrialEnabled(prefRes.data.trialRemindersEnabled)
        }
      })
    }
    loadNotifications()
    window.addEventListener('subpilot:subscriptions-changed', loadNotifications)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', loadNotifications)
    }
  }, [user?.email, user?.id])

  const derivedAlerts = useMemo<UserNotificationRecord[]>(() => {
    if (!inAppEnabled) return []
    const alerts: UserNotificationRecord[] = []
    for (const sub of subscriptions) {
      if (sub.archivedAt || (sub.status !== 'active' && sub.status !== 'trial')) continue
      const days = daysUntilDate(sub.nextBillingDate)
      if (days === null || days < 0) continue

      const lead = Math.max(sub.reminderDaysBefore, 5)
      if (sub.status === 'trial' && trialEnabled && days <= Math.max(lead, 7)) {
        const id = `derived-trial-${sub.id}`
        alerts.push({
          id,
          title: `Trial expiring: ${sub.name}`,
          body:
            days === 0
              ? `Trial ends today (${formatCurrencyFromCents(sub.amountCents, sub.currency)}).`
              : `Trial ends in ${days}d on ${formatShortDate(sub.nextBillingDate)}.`,
          category: 'renewal',
          readAt: dismissedDerivedTimestamps[id] ?? null,
          createdAt: sub.updatedAt,
          source: 'derived',
        })
      } else if (sub.status === 'active' && renewalEnabled && days <= lead) {
        const id = `derived-renewal-${sub.id}`
        alerts.push({
          id,
          title: `Upcoming renewal: ${sub.name}`,
          body:
            days === 0
              ? `Due today · ${formatCurrencyFromCents(sub.amountCents, sub.currency)}`
              : `Due in ${days}d on ${formatShortDate(sub.nextBillingDate)} · ${formatCurrencyFromCents(sub.amountCents, sub.currency)}`,
          category: 'renewal',
          readAt: dismissedDerivedTimestamps[id] ?? null,
          createdAt: sub.updatedAt,
          source: 'derived',
        })
      }
    }
    return alerts
  }, [dismissedDerivedTimestamps, inAppEnabled, renewalEnabled, subscriptions, trialEnabled])

  const dedupedDerived = useMemo(() => {
    if (!inAppEnabled) return []
    const storedTitles = new Set(storedRecords.map((rec) => rec.title.toLowerCase()))
    return derivedAlerts.filter((alert) => {
      const normalized = alert.title.toLowerCase()
      if (storedTitles.has(normalized)) return false
      const subName = normalized.replace(/^(upcoming renewal|trial expiring):\s*/i, '')
      return !storedRecords.some(
        (rec) =>
          rec.category === 'renewal' &&
          rec.title.toLowerCase().includes(subName) &&
          daysUntilDate(rec.createdAt.slice(0, 10)) === 0,
      )
    })
  }, [derivedAlerts, inAppEnabled, storedRecords])

  const allItems = useMemo<UserNotificationRecord[]>(() => {
    const toastRecords: UserNotificationRecord[] = sessionToasts.map((item) => ({
      id: `toast-${item.id}`,
      title: item.title,
      body: item.description ?? null,
      category: 'system',
      readAt: null,
      createdAt: new Date(item.createdAt).toISOString(),
      source: 'derived',
    }))
    return [...toastRecords, ...dedupedDerived, ...(inAppEnabled ? storedRecords : [])]
  }, [dedupedDerived, inAppEnabled, sessionToasts, storedRecords])

  const unreadCount = allItems.filter((item) => !item.readAt).length

  const handleMarkItemRead = async (item: UserNotificationRecord) => {
    if (item.source === 'database') {
      const res = await intelligenceService.markNotificationRead(user?.id ?? null, item.id)
      if (res.error) {
        notify({
          title: 'Could not update notification',
          description: res.error.message,
          variant: 'error',
        })
        return
      }
      setStoredRecords((prev) =>
        prev.map((rec) => (rec.id === item.id ? { ...rec, readAt: new Date().toISOString() } : rec)),
      )
    } else {
      const readAt = new Date().toISOString()
      setDismissedDerivedTimestamps((prev) => ({ ...prev, [item.id]: readAt }))
    }
  }

  const handleMarkAllRead = async () => {
    const res = await intelligenceService.markAllNotificationsRead(user?.id ?? null)
    if (res.error) {
      notify({
        title: 'Could not mark notifications read',
        description: res.error.message,
        variant: 'error',
      })
      return
    }
    const now = new Date().toISOString()
    setStoredRecords((prev) => prev.map((rec) => ({ ...rec, readAt: rec.readAt ?? now })))
    setDismissedDerivedTimestamps((prev) => {
      const next = { ...prev }
      for (const item of derivedAlerts) next[item.id] = now
      return next
    })
    clearAll()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open notifications"
          className="relative"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute right-1.5 top-1.5 flex h-2 w-2"
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-88 max-w-[92vw] p-0">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
            {unreadCount > 0 && <Badge variant="default">{unreadCount} new</Badge>}
          </div>
          {allItems.length > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <CheckCheck className="h-3 w-3" aria-hidden="true" />
              Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />

        <div className="max-h-72 overflow-y-auto p-1.5">
          {allItems.length === 0 ? (
            <div className="px-3 py-6 text-center">
              <p className="font-script text-lg leading-none text-primary">quiet &amp; clear</p>
              <p className="mt-1 text-xs font-medium text-foreground">All caught up</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Upcoming renewals, trial reminders, and ledger updates appear here.
              </p>
            </div>
          ) : (
            allItems.map((item) => {
              const isUnread = !item.readAt
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleMarkItemRead(item)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-secondary/60',
                    isUnread && 'bg-primary/[0.04]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1 h-2 w-2 shrink-0 rounded-full',
                      isUnread ? 'bg-primary' : 'bg-border',
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-heading truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                      <span className="font-numeric inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                        {item.category === 'price_change' ? (
                          <TrendingUp className="h-2.5 w-2.5 text-warning" />
                        ) : (
                          <Clock className="h-2.5 w-2.5" />
                        )}
                        {formatShortDate(item.createdAt)}
                      </span>
                    </div>
                    {item.body && (
                      <p className="font-ui mt-0.5 text-[11px] text-muted-foreground">{item.body}</p>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        <DropdownMenuSeparator className="my-0" />
        <div className="grid grid-cols-2 gap-1 p-1.5">
          <DropdownMenuItem asChild className="justify-center">
            <Link to={ROUTES.calendar}>
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              <span>Renewal Calendar</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="justify-center">
            <Link to={ROUTES.settings}>
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>Reminder Prefs</span>
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
