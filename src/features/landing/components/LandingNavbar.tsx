import { motion, useReducedMotion } from 'framer-motion'
import {
  BellRing,
  ChevronDown,
  CreditCard,
  ExternalLink,
  HelpCircle,
  Layers,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { startupLogo } from '@/animations'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/hooks/useAuth'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { scrollToSection } from '../utils/scroll'

export function LandingNavbar() {
  const { user } = useAuth()
  const prefersReduced = useReducedMotion()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [mobileOpen])

  const handleAnchor = (sectionId: string) => {
    setMobileOpen(false)
    scrollToSection(sectionId)
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-black/[0.06] bg-[#F4F4F5]/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
        {/* LEFT: Subpilot logo & brand name */}
        <motion.div
          initial={prefersReduced ? false : 'hidden'}
          animate="visible"
          variants={startupLogo}
        >
          <Link
            to={ROUTES.landing}
            className="font-heading flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#18191B] focus-visible:outline-none"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M2 3.5H16.5L9.5 17.5L2 3.5Z" fill="#FF6B1A" />
            </svg>
            <span>{PRODUCT_IDENTITY.name}</span>
          </Link>
        </motion.div>

        {/* CENTER: Subscriptions, Product, Intelligence, Open App */}
        <nav
          aria-label="Primary landing navigation"
          className="hidden items-center gap-6 text-[13px] font-medium text-[#3F3F46] md:flex"
        >
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:text-[#18191B] focus-visible:outline-none">
              <span>Subscriptions</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#FF6B1A]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 border-black/10 bg-white text-[#18191B]">
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <CreditCard className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Subscription Management</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <BellRing className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Renewal &amp; Trial Protection</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <TrendingUp className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Price Intelligence</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:text-[#18191B] focus-visible:outline-none">
              <span>Product</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#FF6B1A]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52 border-black/10 bg-white text-[#18191B]">
              <DropdownMenuItem
                onClick={() => handleAnchor('problem-solution')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <Layers className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Problem &amp; Solution</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Features</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('how-it-works')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <TrendingUp className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>How It Works</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('faq')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>FAQ</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:text-[#18191B] focus-visible:outline-none">
              <span>Intelligence</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#FF6B1A]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60 border-black/10 bg-white text-[#18191B]">
              <DropdownMenuItem
                onClick={() => handleAnchor('differentiator')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Subscription Value Engine</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('differentiator')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Savings Simulator</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>AI Subscription Advisor</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Link
            to={ROUTES.dashboard}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:text-[#18191B]"
          >
            <span>Open App</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>

        {/* RIGHT: Login button + Mobile menu */}
        <div className="flex items-center gap-2">
          <Link
            to={user ? ROUTES.dashboard : ROUTES.auth}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#FF6B1A] px-5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#EA580C] active:scale-[0.98]"
          >
            {user ? 'Dashboard' : 'Login'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-white text-[#18191B] transition-colors hover:bg-zinc-100 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-black/[0.08] bg-white px-5 py-4 md:hidden">
          <div className="grid gap-3 text-sm text-[#18191B]">
            <button
              type="button"
              onClick={() => handleAnchor('problem-solution')}
              className="py-1 text-left font-medium"
            >
              Problem &amp; Solution
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('features')}
              className="py-1 text-left font-medium"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('differentiator')}
              className="py-1 text-left font-medium"
            >
              Value Engine &amp; Simulator
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('how-it-works')}
              className="py-1 text-left font-medium"
            >
              How It Works &amp; FAQ
            </button>

            <div className="flex flex-col gap-2 border-t border-zinc-200 pt-3">
              <Link
                to={ROUTES.dashboard}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-black/15 bg-zinc-50 text-xs font-semibold text-[#18191B]"
              >
                <span>Open App</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <Link
                to={`${ROUTES.auth}?mode=signup`}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#18191B] text-xs font-semibold text-white"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
