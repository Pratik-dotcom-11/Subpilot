import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MotionReveal } from '@/animations'
import logoUrl from '@/assets/subpilot-logo.svg'
import { Modal } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { scrollToSection } from '../utils/scroll'
import { MotionSection } from './MotionSection'

type LegalTopic = 'privacy' | 'terms' | null

const CURRENT_YEAR = new Date().getFullYear()

export function ClosingSection() {
  const { user } = useAuth()
  const [legalTopic, setLegalTopic] = useState<LegalTopic>(null)

  return (
    <div className="border-t border-white/[0.06]">
      {/* Final CTA */}
      <MotionSection className="px-5 py-14 sm:px-8 sm:py-16">
        <MotionReveal
          variant="fadeScale"
          className="relative mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#191529] via-[#121218] to-[#121218] px-6 py-10 text-center shadow-[0_20px_60px_rgba(0,0,0,0.55)] sm:px-10 lg:flex-row lg:text-left"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-64 w-80 rounded-full opacity-55 blur-3xl"
            style={{
              background:
                'radial-gradient(closest-side, rgba(112, 41, 255, 0.28), rgba(139, 92, 246, 0.08) 55%, transparent 78%)',
            }}
          />
          <div className="relative z-10 max-w-xl">
            <h2 className="type-h2 text-white">
              Take control of every{' '}
              <span className="font-script text-[1.4em] font-normal leading-none text-[#A78BFA]">
                subscription.
              </span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#9A9AA8]">
              Stop losing track of recurring payments. Start understanding where your money goes.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <>
                <Link
                  to={ROUTES.dashboard}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-[#A78BFA]/45 bg-gradient-to-b from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] px-7 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_28px_rgba(124,58,237,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_0_38px_rgba(139,92,246,0.65)] active:scale-[0.98]"
                >
                  <span>Open Dashboard</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.04] px-6 text-sm font-semibold text-zinc-100 transition-colors hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.98]"
                >
                  Explore Features
                </button>
              </>
            ) : (
              <>
                <Link
                  to={`${ROUTES.auth}?mode=signup`}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-[#A78BFA]/45 bg-gradient-to-b from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] px-7 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_28px_rgba(124,58,237,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_0_38px_rgba(139,92,246,0.65)] active:scale-[0.98]"
                >
                  Get Started
                </Link>
                <Link
                  to={ROUTES.auth}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.04] px-6 text-sm font-semibold text-zinc-100 transition-colors hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.98]"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-transparent px-5 text-sm font-semibold text-zinc-300 transition-colors hover:border-white/25 hover:text-white active:scale-[0.98]"
                >
                  Explore Features
                </button>
              </>
            )}
          </div>
        </MotionReveal>
      </MotionSection>

      {/* Minimal Footer */}
      <footer className="border-t border-white/[0.06] px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-xs">
            <Link
              to={ROUTES.landing}
              className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-white"
            >
              <img src={logoUrl} alt="" className="h-6 w-6 rounded-md" aria-hidden="true" />
              <span>{PRODUCT_IDENTITY.name}</span>
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-[#9A9AA8]">
              Subscription management and intelligence platform.{' '}
              <span className="font-editorial text-sm italic text-zinc-200">
                {PRODUCT_IDENTITY.tagline}
              </span>
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-zinc-400"
          >
            <button
              type="button"
              onClick={() => scrollToSection('problem-solution')}
              className="hover:text-white"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-white"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-white"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => setLegalTopic('privacy')}
              className="hover:text-white"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalTopic('terms')}
              className="hover:text-white"
            >
              Terms of Service
            </button>
            <Link to={user ? ROUTES.dashboard : ROUTES.auth} className="font-semibold text-[#A78BFA] hover:underline">
              {user ? 'Open Dashboard' : 'Sign In'}
            </Link>
          </nav>
        </div>

        <div className="mx-auto mt-8 flex max-w-[1200px] flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center">
          <p>© {CURRENT_YEAR} {PRODUCT_IDENTITY.name}. All rights reserved.</p>
          <p>Awareness · Intelligence · Financial control</p>
        </div>
      </footer>

      <Modal
        open={legalTopic !== null}
        onOpenChange={(open) => {
          if (!open) setLegalTopic(null)
        }}
        title={legalTopic === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        footer={
          <Button variant="outline" onClick={() => setLegalTopic(null)}>
            Close
          </Button>
        }
      >
        {legalTopic === 'privacy' ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Subpilot stores only the subscription records, masked payment labels, and preferences
            you explicitly confirm. Connecting Gmail uses strictly opt-in read-only OAuth (
            <code>gmail.readonly</code>) encrypted server-side and revocable anytime. Authenticated
            tables in Supabase PostgreSQL are protected by Row Level Security (RLS), and full data
            export or permanent deletion is available in Settings.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Subpilot provides subscription discovery, regional plan comparisons, status intelligence,
            renewal reminders, and authorized Razorpay Sandbox / External Checkout workflows.
            External merchants without an official partnership must be paid or cancelled directly on
            the merchant&apos;s billing portal.
          </p>
        )}
      </Modal>
    </div>
  )
}
