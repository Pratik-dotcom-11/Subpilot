import { Bell, CalendarDays, CheckCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNotifications } from '@/hooks/useNotifications'
import { ROUTES } from '@/lib/constants'

export function NotificationDropdown() {
  const { notifications, clearAll } = useNotifications()
  const [hasUnread, setHasUnread] = useState(false)

  const unreadCount = notifications.length + (hasUnread ? 1 : 0)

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
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <DropdownMenuLabel className="p-0">Activity & Alerts</DropdownMenuLabel>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAll()
                setHasUnread(false)
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <CheckCheck className="h-3 w-3" aria-hidden="true" />
              Clear all
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />

        <div className="max-h-64 overflow-y-auto p-1.5">
          {notifications.length === 0 ? (
            <div className="px-3 py-6 text-center">
              <p className="text-xs font-medium text-foreground">All caught up</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Renewal alerts and AI advisor notices will appear here.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className="rounded-lg px-2.5 py-2 transition-colors hover:bg-secondary/60"
              >
                <p className="text-xs font-medium text-foreground">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{item.description}</p>
                )}
              </div>
            ))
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
            <Link to={ROUTES.advisor}>
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>AI Advisor</span>
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
