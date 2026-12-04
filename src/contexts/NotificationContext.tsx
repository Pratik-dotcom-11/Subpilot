import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { CreateNotificationInput, NotificationItem } from '@/types'
import { NotificationContext, type NotificationContextValue } from './context-instances'

const DEFAULT_DURATION_MS = 4500

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const timersRef = useRef<Map<string, number>>(new Map())

  const dismiss = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id)
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer)
      timersRef.current.delete(id)
    }
    setNotifications((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback(
    (input: CreateNotificationInput): string => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`

      const item: NotificationItem = {
        ...input,
        id,
        createdAt: Date.now(),
      }

      setNotifications((prev) => [item, ...prev].slice(0, 5))

      const duration = input.durationMs ?? DEFAULT_DURATION_MS
      if (duration > 0) {
        const timeoutId = window.setTimeout(() => {
          dismiss(id)
        }, duration)
        timersRef.current.set(id, timeoutId)
      }

      return id
    },
    [dismiss],
  )

  const clearAll = useCallback(() => {
    timersRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId))
    timersRef.current.clear()
    setNotifications([])
  }, [])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timeoutId) => window.clearTimeout(timeoutId))
      timers.clear()
    }
  }, [])

  const value = useMemo<NotificationContextValue>(
    () => ({ notifications, notify, dismiss, clearAll }),
    [notifications, notify, dismiss, clearAll],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}
