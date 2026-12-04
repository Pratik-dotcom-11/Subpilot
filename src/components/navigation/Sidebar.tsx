import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { ANIMATION_EASING, ANIMATION_TIMING, SPRING_SNAPPY } from '@/animations'
import { BrandLogo } from '@/components/common/BrandLogo'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { NavSection } from '@/types'
import { NAV_SECTION_LABELS, SIDEBAR_NAV_ITEMS } from './navigation-config'

interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
  isSupabaseConfigured: boolean
}

const SECTION_ORDER: readonly NavSection[] = ['workspace', 'intelligence', 'system']

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  isSupabaseConfigured,
}: SidebarProps) {
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    if (!mobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onCloseMobile])

  const renderNavContent = (isMobile: boolean) => {
    const isCollapsed = isMobile ? false : collapsed
    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        <div
          className={cn(
            'flex h-14 items-center border-b border-sidebar-border px-3.5',
            isCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <BrandLogo collapsed={isCollapsed} animateOnMount={!isMobile} />
          {isMobile ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            !isCollapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="hidden h-7 w-7 lg:inline-flex"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
            )
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {SECTION_ORDER.map((section) => {
            const sectionItems = SIDEBAR_NAV_ITEMS.filter((item) => item.section === section)
            if (sectionItems.length === 0) return null

            return (
              <div key={section} className="space-y-1">
                {!isCollapsed && (
                  <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                    {NAV_SECTION_LABELS[section]}
                  </p>
                )}
                {sectionItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      end={item.path === ROUTES.dashboard}
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group font-heading relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                          isActive
                            ? 'font-semibold text-foreground'
                            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                          isCollapsed && 'justify-center px-2',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId={isMobile ? 'sidebarActiveMobile' : 'sidebarActiveDesktop'}
                              transition={prefersReduced ? { duration: 0 } : SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-lg border border-primary/25 bg-primary/10"
                            />
                          )}
                          {isActive && !isCollapsed && (
                            <span
                              aria-hidden="true"
                              className="relative z-10 -ml-2.5 mr-0.5 h-4 w-[3px] rounded-r-full bg-primary"
                            />
                          )}
                          <Icon
                            className={cn(
                              'relative z-10 h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5',
                              isActive
                                ? 'text-primary'
                                : 'text-muted-foreground group-hover:text-foreground',
                            )}
                            aria-hidden="true"
                          />
                          {!isCollapsed ? (
                            <span className="relative z-10 truncate">{item.label}</span>
                          ) : (
                            <span className="pointer-events-none fixed left-[74px] z-50 hidden rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-md group-hover:block">
                              {item.label}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            )
          })}
        </nav>

        <div className="space-y-2 border-t border-sidebar-border p-2.5">
          {!isMobile && isCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="mx-auto flex h-8 w-8"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          )}

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg border border-border bg-card/70 px-2.5 py-2 text-xs transition-colors',
              isCollapsed && 'justify-center px-2',
            )}
            title={
              isCollapsed
                ? isSupabaseConfigured
                  ? 'Supabase Connected'
                  : 'Supabase Setup Pending'
                : undefined
            }
          >
            <ShieldCheck
              className={cn(
                'h-4 w-4 shrink-0',
                isSupabaseConfigured ? 'text-success' : 'text-warning',
              )}
              aria-hidden="true"
            />
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {isSupabaseConfigured ? 'Supabase Active' : 'Setup Pending'}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {isSupabaseConfigured ? 'Postgres + RLS ready' : 'Configure .env.local'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <aside
        className={cn(
          'relative z-20 hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 ease-out lg:block',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        {renderNavContent(false)}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: ANIMATION_TIMING.micro }}
              className="fixed inset-0 bg-black/65"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={prefersReduced ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { x: '-100%' }}
              transition={{ duration: ANIMATION_TIMING.pop, ease: ANIMATION_EASING.easeOut }}
              className="relative z-10 w-68 max-w-[85vw] border-r border-sidebar-border shadow-2xl"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
