import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MotionReveal } from '@/animations'
import { Modal } from '@/components/common'
import { Button } from '@/components/ui/button'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { scrollToSection } from '../utils/scroll'
import { MotionSection } from './MotionSection'

type LegalTopic = 'privacy' | 'terms' | null

const CURRENT_YEAR = new Date().getFullYear()

export function ClosingSection() {
  const [legalTopic, setLegalTopic] = useState<LegalTopic>(null)

  return (
    <div className="border-t border-black/[0.06]">
      {/* Final CTA */}
      <MotionSection className="px-5 py-14 sm:px-8 sm:py-16">
        <MotionReveal
          variant="fadeScale"
          className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 rounded-2xl border border-black/[0.08] bg-white px-6 py-10 text-center shadow-[0_12px_36px_rgba(0,0,0,0.04)] sm:px-10 lg:flex-row lg:text-left"
        >
          <div className="max-w-xl">
            <h2 className="type-h2 text-[#18191B]">
              Take control of every{' '}
              <span className="font-script text-[1.4em] font-normal leading-none text-[#FF6B1A]">
                subscription.
              </span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
              Stop losing track of recurring payments. Start understanding where your money goes.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to={`${ROUTES.auth}?mode=signup`}
              className="group inline-flex rounded-[18px] bg-gradient-to-b from-[#E4E4E7] to-[#D4D4D8] p-[3px] shadow-[0_12px_26px_rgba(24,25,27,0.16)] transition-transform active:scale-[0.98]"
            >
              <span className="relative inline-flex h-11 items-center justify-center overflow-hidden rounded-[15px] bg-[#18191B] px-8 text-sm font-semibold text-white transition-colors group-hover:bg-[#242529]">
                <span>Get Started with Subpilot</span>
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-4 w-4 rounded-[2px] bg-[#FF6B1A] transition-transform group-hover:scale-110"
                  style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                />
              </span>
            </Link>

            <Link
              to={ROUTES.dashboard}
              className="inline-flex h-[50px] items-center justify-center gap-1.5 rounded-[16px] border border-black/12 bg-white px-6 text-sm font-semibold text-[#18191B] transition-colors hover:bg-zinc-50 active:scale-[0.98]"
            >
              <span>Open App</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </MotionReveal>
      </MotionSection>

      {/* Minimal Footer */}
      <footer className="border-t border-black/[0.08] px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-xs">
            <Link
              to={ROUTES.landing}
              className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-[#18191B]"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M2 3.5H16.5L9.5 17.5L2 3.5Z" fill="#FF6B1A" />
              </svg>
              <span>{PRODUCT_IDENTITY.name}</span>
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-[#52525B]">
              Subscription management and intelligence platform.{' '}
              <span className="font-editorial text-sm italic text-[#18191B]">
                {PRODUCT_IDENTITY.tagline}
              </span>
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-[#3F3F46]">
            <button
              type="button"
              onClick={() => scrollToSection('problem-solution')}
              className="hover:text-[#18191B]"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#18191B]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-[#18191B]"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => setLegalTopic('privacy')}
              className="hover:text-[#18191B]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalTopic('terms')}
              className="hover:text-[#18191B]"
            >
              Terms of Service
            </button>
            <Link to={ROUTES.auth} className="font-semibold text-[#FF6B1A] hover:underline">
              Login
            </Link>
          </nav>
        </div>

        <div className="mx-auto mt-8 flex max-w-[1200px] flex-col items-start justify-between gap-2 border-t border-black/[0.06] pt-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center">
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
            Subpilot stores only the subscription records, preferences, and feedback you explicitly
            provide. Authenticated user tables in Supabase PostgreSQL are protected by Row Level
            Security (RLS), and Subpilot never accesses external bank accounts.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Subpilot provides subscription organization, user-evaluated health scores, reminder
            tracking, and savings simulations for planning purposes. You remain responsible for
            managing or canceling subscriptions directly with each provider.
          </p>
        )}
      </Modal>
    </div>
  )
}
