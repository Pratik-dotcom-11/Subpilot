import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '@/components/common'
import { Button } from '@/components/ui/button'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'
import { scrollToSection } from '../utils/scroll'

type InfoModalTopic = 'contact' | 'privacy' | 'terms' | null

const CURRENT_YEAR = new Date().getFullYear()

export function LandingFooter() {
  const [infoTopic, setInfoTopic] = useState<InfoModalTopic>(null)

  return (
    <footer className="border-t border-black/[0.08] bg-[#F4F4F5] px-5 py-14 text-[#18191B] sm:px-8">
      <div className="mx-auto max-w-[1160px]">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link
              to={ROUTES.landing}
              className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#18191B]"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M2 3.5H16.5L9.5 17.5L2 3.5Z" fill="#FF6B1A" />
              </svg>
              <span>{PRODUCT_IDENTITY.name}</span>
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#52525B]">
              {PRODUCT_IDENTITY.tagline}
            </p>
            <p className="mt-2 text-[11px] font-medium text-zinc-500">
              {PRODUCT_IDENTITY.category}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-4 md:col-span-8">
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Product</p>
              <ul className="space-y-2 text-[#3F3F46]">
                <li>
                  <Link to={ROUTES.dashboard} className="hover:text-[#18191B]">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.subscriptions} className="hover:text-[#18191B]">
                    Subscriptions
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('value-engine')}
                    className="hover:text-[#18191B]"
                  >
                    Intelligence
                  </button>
                </li>
                <li>
                  <Link to={ROUTES.simulator} className="hover:text-[#18191B]">
                    Savings Simulator
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.calendar} className="hover:text-[#18191B]">
                    Calendar
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Company</p>
              <ul className="space-y-2 text-[#3F3F46]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('about')}
                    className="hover:text-[#18191B]"
                  >
                    About
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('contact')}
                    className="hover:text-[#18191B]"
                  >
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Resources</p>
              <ul className="space-y-2 text-[#3F3F46]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('faq')}
                    className="hover:text-[#18191B]"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('privacy')}
                    className="hover:text-[#18191B]"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('terms')}
                    className="hover:text-[#18191B]"
                  >
                    Terms of Service
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Account</p>
              <ul className="space-y-2 text-[#3F3F46]">
                <li>
                  <Link to={ROUTES.auth} className="hover:text-[#18191B]">
                    Login
                  </Link>
                </li>
                <li>
                  <Link to={`${ROUTES.auth}?mode=signup`} className="hover:text-[#18191B]">
                    Get Started
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.dashboard} className="hover:text-[#18191B]">
                    Open App
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-2 border-t border-black/[0.08] pt-6 text-[11px] text-zinc-500 sm:flex-row sm:items-center">
          <p>© {CURRENT_YEAR} {PRODUCT_IDENTITY.name}. All rights reserved.</p>
          <p>{PRODUCT_IDENTITY.tagline}</p>
        </div>
      </div>

      <Modal
        open={infoTopic !== null}
        onOpenChange={(open) => {
          if (!open) setInfoTopic(null)
        }}
        title={
          infoTopic === 'privacy'
            ? 'Privacy Policy'
            : infoTopic === 'terms'
              ? 'Terms of Service'
              : 'Contact Subpilot'
        }
        footer={
          <Button variant="outline" onClick={() => setInfoTopic(null)}>
            Close
          </Button>
        }
      >
        {infoTopic === 'privacy' && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Subpilot stores only the subscription records, preferences, and feedback you explicitly
            enter. User data in Supabase PostgreSQL is isolated per account via Row Level Security
            (RLS), and Subpilot never requests banking credentials.
          </p>
        )}
        {infoTopic === 'terms' && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Subpilot is a subscription planning and tracking workspace. Health scores, renewal
            reminders, and savings simulations are informational tools; you remain responsible for
            managing or canceling subscriptions directly with your service providers.
          </p>
        )}
        {infoTopic === 'contact' && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Need help setting up your Subpilot workspace? Review the FAQ or sign in to manage your
            workspace preferences and Supabase configuration under Settings.
          </p>
        )}
      </Modal>
    </footer>
  )
}
