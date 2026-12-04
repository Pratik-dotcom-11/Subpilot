import {
  BellRing,
  CalendarDays,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Layers,
  Menu,
  PieChart,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  const navigate = useNavigate()
  const { user } = useAuth()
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
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-[#F4F4F5]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
        {/* LEFT: Subpilot logo & brand name */}
        <Link
          to={ROUTES.landing}
          className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#18191B] focus-visible:outline-none"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M2 3.5H16.5L9.5 17.5L2 3.5Z" fill="#FF6B1A" />
          </svg>
          <span>{PRODUCT_IDENTITY.name}</span>
        </Link>

        {/* CENTER: Dropdowns + Intelligence + Open App */}
        <nav
          aria-label="Primary landing navigation"
          className="hidden items-center gap-5 text-[13px] font-medium text-[#3F3F46] lg:flex"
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
                <span>Subscription Tracking</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('renewals')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Renewal Management</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('renewals')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <BellRing className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Free Trial Protection</span>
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
                onClick={() => handleAnchor('solution')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <Layers className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Overview</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('how-it-works')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <TrendingUp className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>How It Works</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('features')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Features</span>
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
                onClick={() => handleAnchor('value-engine')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Subscription Value Engine</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('cost-impact')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <PieChart className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Spending Insights</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAnchor('simulator')}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF6B1A]" />
                <span>Savings Simulator</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:text-[#18191B] focus-visible:outline-none">
              <span>Workspace</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#FF6B1A]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48 border-black/10 bg-white text-[#18191B]">
              <DropdownMenuItem
                onClick={() => navigate(ROUTES.dashboard)}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <span>Dashboard</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate(ROUTES.calendar)}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <span>Calendar</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate(ROUTES.insights)}
                className="focus:bg-zinc-100 focus:text-[#18191B]"
              >
                <span>Analytics</span>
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

        {/* RIGHT: Orange Login button + Mobile hamburger */}
        <div className="flex items-center gap-2">
          <Link
            to={user ? ROUTES.dashboard : ROUTES.auth}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#FF6B1A] px-5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#EA580C] active:scale-[0.98]"
          >
            {user ? 'Open App' : 'Login'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-white text-[#18191B] transition-colors hover:bg-zinc-100 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-black/[0.08] bg-white px-5 py-5 lg:hidden">
          <div className="grid gap-4 text-sm text-[#18191B]">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Subscriptions & Product
              </p>
              <button type="button" onClick={() => handleAnchor('problem')} className="block w-full py-1 text-left font-medium">
                Why Subpilot
              </button>
              <button type="button" onClick={() => handleAnchor('solution')} className="block w-full py-1 text-left font-medium">
                Overview
              </button>
              <button type="button" onClick={() => handleAnchor('how-it-works')} className="block w-full py-1 text-left font-medium">
                How It Works
              </button>
              <button type="button" onClick={() => handleAnchor('features')} className="block w-full py-1 text-left font-medium">
                Features
              </button>
            </div>

            <div className="space-y-1.5 border-t border-zinc-200 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Intelligence
              </p>
              <button type="button" onClick={() => handleAnchor('value-engine')} className="block w-full py-1 text-left font-medium">
                Subscription Value Engine
              </button>
              <button type="button" onClick={() => handleAnchor('simulator')} className="block w-full py-1 text-left font-medium">
                Savings Simulator
              </button>
              <button type="button" onClick={() => handleAnchor('renewals')} className="block w-full py-1 text-left font-medium">
                Renewal Calendar & Trials
              </button>
              <button type="button" onClick={() => handleAnchor('faq')} className="block w-full py-1 text-left font-medium">
                FAQ
              </button>
            </div>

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
