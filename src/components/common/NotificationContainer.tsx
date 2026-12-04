import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import { useNotifications } from '@/hooks/useNotifications'
import { cn } from '@/lib/utils'
import type { NotificationVariant } from '@/types'

const variantStyles: Record<
  NotificationVariant,
  { container: string; icon: typeof Info; iconColor: string }
> = {
  info: {
    container: 'border-border-strong bg-popover',
    icon: Info,
    iconColor: 'text-primary',
  },
  success: {
    container: 'border-success/30 bg-popover',
    icon: CheckCircle2,
    iconColor: 'text-success',
  },
  warning: {
    container: 'border-warning/30 bg-popover',
    icon: TriangleAlert,
    iconColor: 'text-warning',
  },
  error: {
    container: 'border-destructive/40 bg-popover',
    icon: AlertCircle,
    iconColor: 'text-destructive',
  },
}

export function NotificationContainer() {
  const { notifications, dismiss } = useNotifications()
  const prefersReduced = useReducedMotion()

  return (
    <aside
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {notifications.map((item) => {
          const style = variantStyles[item.variant]
          const Icon = style.icon
          return (
            <motion.div
              key={item.id}
              layout
              role="status"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.96 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.95 }}
              transition={{ duration: ANIMATION_TIMING.pop, ease: ANIMATION_EASING.easeOut }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-xl',
                style.container,
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.iconColor)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </aside>
  )
}
