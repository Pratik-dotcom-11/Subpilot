import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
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

  if (notifications.length === 0) {
    return null
  }

  return (
    <aside
      aria-label="Notifications"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {notifications.map((item) => {
        const style = variantStyles[item.variant]
        const Icon = style.icon
        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              'flex items-start gap-3 rounded-xl border p-3.5 shadow-xl animate-toast-in',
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
          </div>
        )
      })}
    </aside>
  )
}
