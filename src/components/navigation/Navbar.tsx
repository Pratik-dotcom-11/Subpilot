import {
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Modal } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useTheme } from '@/hooks/useTheme'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { NAV_SECTION_LABELS, SIDEBAR_NAV_ITEMS } from './navigation-config'
import { GlobalSearchModal } from './GlobalSearchModal'
import { NotificationDropdown } from './NotificationDropdown'

interface NavbarProps {
  title: string
  subtitle?: string
  onOpenMobileMenu: () => void
}

export function Navbar({ title, subtitle, onOpenMobileMenu }: NavbarProps) {
  const prefersReducedMotion = useReducedMotion()
  const { resolvedTheme, toggleTheme } = useTheme()
  const { user, signOut, isConfigured } = useAuth()
  const { notify } = useNotifications()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const activeNavItem = SIDEBAR_NAV_ITEMS.find((item) => item.path === location.pathname)
  const sectionLabel = activeNavItem ? NAV_SECTION_LABELS[activeNavItem.section] : 'Workspace'

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true)
    await signOut()
    setIsSigningOut(false)
    setLogoutModalOpen(false)
    notify({
      title: 'Signed out',
      description: 'Your Subpilot session has been closed.',
      variant: 'info',
    })
    if (isConfigured) {
      navigate(ROUTES.auth, { replace: true })
    }
  }

  const displayEmail = user?.email ?? 'Local Workspace'
  const initials = (user?.email?.slice(0, 2) ?? 'SP').toUpperCase()

  return (
    <>
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 backdrop-blur-sm sm:px-6"
      >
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

          <div className="flex min-w-0 items-center gap-2">
            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex"
            >
              <span>{sectionLabel}</span>
              <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
            </nav>
            <h1 className="font-heading truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
              {title}
            </h1>
            {subtitle && (
              <>
                <span className="hidden text-border xl:inline" aria-hidden="true">
                  ·
                </span>
                <p className="font-ui hidden truncate text-xs text-muted-foreground xl:block">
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
            className="font-ui flex h-8.5 items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground sm:w-56 sm:justify-between"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Search subscriptions...</span>
            </span>
            <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </button>

          {/* Notification dropdown */}
          <NotificationDropdown />

          {/* Light/dark theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>

          {/* User profile & workspace dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8.5 gap-2 bg-background pl-1.5 pr-2.5"
                aria-label="Open profile menu"
              >
                <span className="font-heading flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 text-[10px] font-bold text-primary">
                  {initials}
                </span>
                <span className="hidden max-w-28 truncate text-xs font-medium sm:inline">
                  {displayEmail}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <div className="px-2.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-xs font-bold text-foreground">
                    {PRODUCT_IDENTITY.name}
                  </span>
                  <Badge variant={user ? 'success' : 'secondary'}>
                    {user ? 'Synced' : 'Local'}
                  </Badge>
                </div>
                <p className="font-ui mt-0.5 truncate text-[11px] text-muted-foreground">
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
              <DropdownMenuItem asChild>
                <Link to={ROUTES.landing}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Landing Page</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {user ? (
                <DropdownMenuItem onClick={() => setLogoutModalOpen(true)}>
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
      </motion.header>

      <GlobalSearchModal open={searchOpen} onOpenChange={setSearchOpen} />

      <Modal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
        title="Sign out of Subpilot?"
        description="Your synced subscriptions and preferences stay protected in Supabase until you sign back in."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLogoutModalOpen(false)}
            >
              Stay signed in
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              isLoading={isSigningOut}
              onClick={() => void handleConfirmSignOut()}
            >
              Sign out
            </Button>
          </div>
        }
      >
        <p className="font-ui text-xs text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{displayEmail}</span>.
        </p>
      </Modal>
    </>
  )
}
