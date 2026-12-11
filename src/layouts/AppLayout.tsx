import { AnimatePresence } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { MotionPage } from '@/animations'
import { AmbientBackground, type AmbientVariant } from '@/components/common/AmbientBackground'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { Navbar } from '@/components/navigation/Navbar'
import { Sidebar } from '@/components/navigation/Sidebar'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import { ROUTES } from '@/lib/constants'
import { intelligenceService } from '@/services'

interface AppLayoutProps {
  title: string
  subtitle?: string
  backgroundVariant?: AmbientVariant
  children: ReactNode
}

function resolveVariantFromPath(pathname: string): AmbientVariant {
  switch (pathname) {
    case ROUTES.subscriptions:
      return 'subscriptions'
    case ROUTES.calendar:
      return 'calendar'
    case ROUTES.insights:
      return 'insights'
    case ROUTES.simulator:
      return 'simulator'
    case ROUTES.advisor:
      return 'advisor'
    case ROUTES.settings:
      return 'settings'
    case ROUTES.dashboard:
    default:
      return 'overview'
  }
}

export function AppLayout({
  title,
  subtitle,
  backgroundVariant,
  children,
}: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { user, isConfigured } = useAuth()
  const { setTheme } = useTheme()
  const location = useLocation()
  const hydratedThemeUserRef = useRef<string | null>(null)

  useEffect(() => {
    if (!user?.id) {
      hydratedThemeUserRef.current = null
      return
    }
    if (hydratedThemeUserRef.current === user.id) return

    let active = true
    void intelligenceService.getPreferences(user.id, user.email ?? '').then((res) => {
      if (!active || res.error || !res.data) return
      hydratedThemeUserRef.current = user.id
      setTheme(res.data.theme)
    })
    return () => {
      active = false
    }
  }, [setTheme, user?.email, user?.id])

  const activeVariant = backgroundVariant ?? resolveVariantFromPath(location.pathname)

  return (
    <div className="relative flex min-h-screen overflow-x-clip bg-background text-foreground">
      <AmbientBackground variant={activeVariant} />

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isSupabaseConfigured={isConfigured}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Navbar
          title={title}
          subtitle={subtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <MotionPage key={location.pathname} className="mx-auto w-full max-w-7xl">
              <ErrorBoundary>{children}</ErrorBoundary>
            </MotionPage>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
