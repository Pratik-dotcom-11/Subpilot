import { ArrowUpRight, Menu, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import logoUrl from '@/assets/subpilot-logo.svg'
import { useAuth } from '@/hooks/useAuth'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { scrollToSection } from '../utils/scroll'

const NAV_LINKS = [
  { label: 'Overview', sectionId: 'problem-solution' },
  { label: 'Features', sectionId: 'features' },
  { label: 'Intelligence & Security', sectionId: 'differentiator' },
  { label: 'How It Works', sectionId: 'how-it-works' },
  { label: 'FAQ', sectionId: 'faq' },
] as const

export function LandingNavbar() {
  const prefersReducedMotion = useReducedMotion()
  const { user } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleNavigateSection = (sectionId: string) => {
    setMobileMenuOpen(false)
    scrollToSection(sectionId)
  }

  return (
    <motion.header
      initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-8 sm:pt-5"
    >
      <div
        className={cn(
          'pointer-events-auto mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-4 rounded-2xl px-4 transition-all duration-300 sm:px-6',
          scrolled
            ? 'border border-white/[0.09] bg-[#101016]/85 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.55)]'
            : 'border border-transparent bg-transparent',
        )}
      >
        {/* Left: Purple Brand Icon + Subpilot Wordmark */}
        <Link
          to={ROUTES.landing}
          className="font-heading flex shrink-0 items-center gap-2.5 text-sm font-semibold tracking-tight text-white sm:text-[15px]"
        >
          <img
            src={logoUrl}
            alt={`${PRODUCT_IDENTITY.name} logo`}
            className="h-7 w-7 shrink-0 rounded-lg shadow-[0_4px_14px_rgba(124,58,237,0.45)]"
          />
          <span>{PRODUCT_IDENTITY.name}</span>
        </Link>

        {/* Center: Floating Pill Navigation */}
        <nav
          aria-label="Landing navigation"
          className="hidden items-center gap-1 rounded-full border border-white/[0.09] bg-[#181820]/85 p-1 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] md:flex"
        >
          {NAV_LINKS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleNavigateSection(item.sectionId)}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right: Sign In / Open Dashboard + Get Started */}
        <div className="flex items-center gap-2">
          {user ? (
            <Link
              to={ROUTES.dashboard}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#A78BFA]/45 bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-4 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(124,58,237,0.4)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <span>Open Dashboard</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to={ROUTES.auth}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-xs font-medium text-zinc-100 backdrop-blur-sm transition-all hover:border-white/25 hover:bg-white/[0.1] active:scale-[0.98]"
              >
                <span>Sign In</span>
              </Link>
              <Link
                to={`${ROUTES.auth}?mode=signup`}
                className="hidden h-9 items-center justify-center rounded-xl border border-[#A78BFA]/45 bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-4 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(124,58,237,0.38)] transition-all hover:brightness-110 active:scale-[0.98] sm:inline-flex"
              >
                Get Started
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.04] text-zinc-200 transition-colors hover:bg-white/[0.09] md:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto mx-auto mt-2 max-w-[1260px] origin-top rounded-2xl border border-white/[0.1] bg-[#121218]/95 p-4 backdrop-blur-xl shadow-2xl md:hidden"
        >
          <div className="grid gap-1.5 text-sm text-zinc-200">
            {NAV_LINKS.map((item) => (
              <button
                key={item.sectionId}
                type="button"
                onClick={() => handleNavigateSection(item.sectionId)}
                className="rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                {item.label}
              </button>
            ))}

            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3">
              {user ? (
                <Link
                  to={ROUTES.dashboard}
                  onClick={() => setMobileMenuOpen(false)}
                  className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-xs font-semibold text-white shadow-[0_6px_18px_rgba(124,58,237,0.4)]"
                >
                  Open Dashboard <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to={ROUTES.auth}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-white/[0.12] bg-white/[0.04] text-xs font-semibold text-zinc-100"
                  >
                    Sign In
                  </Link>
                  <Link
                    to={`${ROUTES.auth}?mode=signup`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-xl bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-xs font-semibold text-white shadow-[0_6px_18px_rgba(124,58,237,0.4)]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
