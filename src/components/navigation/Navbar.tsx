import {
  Check,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react'
import { useState } from 'react'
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
import type { ThemeMode } from '@/contexts'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useTheme } from '@/hooks/useTheme'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { GlobalSearchModal } from './GlobalSearchModal'
import { NotificationDropdown } from './NotificationDropdown'

interface NavbarProps {
  title: string
  subtitle?: string
  onOpenMobileMenu: () => void
}

const THEME_CHOICES: readonly { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'system', label: 'System', icon: Monitor },
]

export function Navbar({ title, subtitle, onOpenMobileMenu }: NavbarProps) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { user, signOut } = useAuth()
  const { notify } = useNotifications()
  const [searchOpen, setSearchOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    notify({
      title: 'Signed out',
      description: 'Your Subpilot session has been closed.',
      variant: 'info',
    })
  }

  const displayEmail = user?.email ?? 'Workspace Guest'
  const initials = (user?.email?.slice(0, 2) ?? 'SP').toUpperCase()

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-xs sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </Button>

          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="font-heading truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
              {title}
            </h1>
            {subtitle && (
              <>
                <span className="hidden text-border sm:inline" aria-hidden="true">
                  /
                </span>
                <p className="hidden truncate text-xs text-muted-foreground md:block">
                  {subtitle}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Global search trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open global search"
            className="flex h-8.5 items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground sm:w-56 sm:justify-between"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Search Subpilot...</span>
            </span>
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </button>

          {/* Notification dropdown */}
          <NotificationDropdown />

          {/* Theme switcher dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Change color theme">
                {resolvedTheme === 'dark' ? (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {THEME_CHOICES.map((choice) => {
                const Icon = choice.icon
                return (
                  <DropdownMenuItem
                    key={choice.mode}
                    onClick={() => setTheme(choice.mode)}
                    className="justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{choice.label}</span>
                    </span>
                    {theme === choice.mode && (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    )}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User profile dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8.5 gap-2 pl-1.5 pr-2.5"
                aria-label="Open profile menu"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 font-mono text-[10px] font-semibold text-primary">
                  {initials}
                </span>
                <span className="hidden max-w-28 truncate text-xs sm:inline">
                  {displayEmail}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <div className="px-2.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {PRODUCT_IDENTITY.name}
                  </span>
                  <Badge variant={user ? 'success' : 'secondary'}>
                    {user ? 'Authenticated' : 'Guest'}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {displayEmail}
                </p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to={ROUTES.settings}>
                  <Settings className="h-3.5 w-3.5" />
                  <span>Workspace Settings</span>
                </Link>
              </DropdownMenuItem>
              {user ? (
                <DropdownMenuItem onClick={() => void handleSignOut()}>
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem asChild>
                  <Link to={ROUTES.auth}>
                    <UserIcon className="h-3.5 w-3.5" />
                    <span>Sign in / Register</span>
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <GlobalSearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}
