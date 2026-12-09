import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Plus, Send, Sparkles, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ANIMATION_EASING, VIEWPORT_ONCE } from '@/animations'
import heroFractalBg from '@/assets/hero-fractal-bg.jpg'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { scrollToSection } from '../utils/scroll'
import { FloatingParticles } from './FloatingParticles'
import { HeroGlow } from './HeroGlow'

const TRIAL_MATRIX = [
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0,
  1, 1, 1, 0, 0, 0, 0,
  1, 1, 1, 1, 0, 0, 0,
  1, 1, 1, 1, 1, 0, 0,
  1, 1, 1, 1, 1, 1, 0,
] as const

const VALUE_MATRIX = [
  1, 1, 0, 0, 0, 0, 0,
  1, 1, 1, 1, 0, 0, 0,
  1, 1, 1, 1, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1,
] as const

const GAUGE_TICKS = Array.from({ length: 32 }, (_, index) => {
  const angle = (index / 32) * 360 - 90
  const active = index < 23 // ~72% score
  return { angle, active }
})

export function LandingHeroSection() {
  const { user } = useAuth()
  const prefersReduced = useReducedMotion()

  return (
    <section className="relative px-2.5 pb-12 pt-2.5 sm:px-5 sm:pb-16 sm:pt-4">
      {/* Studio Dark Rounded Hero Frame matching reference layout */}
      <div className="relative mx-auto max-w-[1280px]">
        <div className="relative overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#0D0D13] px-4 pb-36 pt-24 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.85)] sm:rounded-[38px] sm:px-10 sm:pb-52 sm:pt-28 lg:pb-64">
          {/* Blended 3D Fractal Surface inside Dark Studio Panel */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
            <img
              src={heroFractalBg}
              alt=""
              className="h-full w-full scale-[1.03] object-cover object-center opacity-[0.46] brightness-[0.84] contrast-[1.08] saturate-[0.95]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D13]/80 via-[#101018]/35 to-[#0B0B10]/92" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_38%,rgba(11,11,16,0.68),transparent_80%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_92%_85%_at_50%_50%,transparent_48%,rgba(10,10,15,0.82)_100%)]" />
          </div>

          {/* Layered Animated Ambient Lighting & Floating Luminous Particles */}
          <HeroGlow className="opacity-80 mix-blend-screen" />
          <FloatingParticles />

          {/* Centered Display Headline + Subtitle + Single Luminous CTA */}
          <div className="relative z-10 mx-auto max-w-3xl text-center">
            <motion.h1
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.56, ease: ANIMATION_EASING.easeOut }}
              className="font-heading text-[clamp(1.75rem,5.2vw,4.15rem)] font-medium leading-[1.08] tracking-[-0.03em] text-white"
            >
              <span className="block">Every subscription.</span>
              <span className="block bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                One intelligent platform.
              </span>
            </motion.h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.14, ease: ANIMATION_EASING.easeOut }}
              className="mx-auto mt-4 max-w-xl text-xs leading-relaxed text-[#9A9AA8] sm:text-sm"
            >
              Import your subscriptions, explore available plans, monitor renewals and manage supported
              payments — all from one place.
            </motion.p>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.24, ease: ANIMATION_EASING.easeOut }}
              className="relative mt-7 flex flex-wrap items-center justify-center gap-3"
            >
              {/* Soft Pulsing Ambient Purple Bloom Behind Primary CTA */}
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute left-1/2 top-1/2 h-20 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl',
                  !prefersReduced && 'animate-hero-cta-bloom',
                )}
                style={{
                  background:
                    'radial-gradient(closest-side, rgba(139, 92, 246, 0.48), rgba(112, 41, 255, 0.18) 58%, transparent 80%)',
                }}
              />

              <Link
                to={user ? ROUTES.dashboard : `${ROUTES.auth}?mode=signup`}
                className="font-heading relative z-10 inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-[#A78BFA]/45 bg-gradient-to-b from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] px-7 text-sm font-medium text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.42),0_0_32px_rgba(124,58,237,0.52),0_12px_28px_rgba(109,40,217,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.025] hover:border-[#C4B5FD]/65 hover:brightness-110 hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.52),0_0_46px_rgba(139,92,246,0.72),0_16px_34px_rgba(112,41,255,0.5)] active:scale-[0.98]"
              >
                <span>{user ? 'Open Dashboard' : 'Get Started'}</span>
                {user && <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
              </Link>

              {!user && (
                <Link
                  to={ROUTES.auth}
                  className="font-heading relative z-10 inline-flex h-12 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.04] px-6 text-sm font-medium text-zinc-100 backdrop-blur-sm transition-all duration-200 hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.98]"
                >
                  Sign In
                </Link>
              )}

              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="font-heading relative z-10 inline-flex h-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-[#14141A]/75 px-5 text-sm font-medium text-zinc-300 backdrop-blur-sm transition-all duration-200 hover:border-white/25 hover:text-white active:scale-[0.98]"
              >
                Explore Features
              </button>
            </motion.div>
          </div>
        </div>

        {/* Overlapping Metallic-Bezel Tablet Mockup straddling bottom edge */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 18 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.65, delay: 0.28, ease: ANIMATION_EASING.easeOut }}
          className="relative z-20 mx-auto -mt-28 w-[94%] max-w-[920px] sm:-mt-40 lg:-mt-52"
        >
          {/* Subtle Ambient Purple Glow Behind Dashboard Preview */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-8 -top-8 bottom-8 -z-10 rounded-[40px] opacity-60 blur-3xl sm:opacity-80"
            style={{
              background:
                'radial-gradient(ellipse 68% 48% at 50% 24%, rgba(112, 41, 255, 0.24), rgba(139, 92, 246, 0.08) 55%, transparent 78%)',
            }}
          />

          <div className="relative rounded-[22px] border border-white/[0.16] bg-[#0B0B0F] p-2 shadow-[0_32px_90px_-14px_rgba(0,0,0,0.92),0_0_72px_-18px_rgba(124,58,237,0.34),inset_0_1px_0_rgba(255,255,255,0.2)] sm:rounded-[28px] sm:p-3">
            {/* Subtle Top Rim Border Illumination */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-[#A78BFA]/50 to-transparent"
            />
            <div className="grid gap-2.5 rounded-[16px] bg-[#0E0E13] p-2.5 sm:grid-cols-12 sm:rounded-[20px] sm:p-3">
              {/* LEFT COLUMN: Subscriptions + Dual Dot-Matrix Analytics */}
              <div className="flex flex-col gap-2.5 sm:col-span-4">
                {/* My Applications Card */}
                <div className="flex flex-1 flex-col justify-between rounded-xl border border-white/[0.08] bg-[#14141A] p-3">
                  <div>
                    <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium text-zinc-200">
                      <span>My Applications · Provider Sync</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                    </div>

                    {/* Featured Violet Subscription Card */}
                    <div className="rounded-xl bg-gradient-to-br from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] p-3 text-white shadow-[0_10px_24px_rgba(124,58,237,0.34)]">
                      <div className="flex items-center justify-between text-[9px]">
                        <span className="rounded-full bg-white/15 px-2 py-0.5 font-medium text-white">
                          Provider Evidence
                        </span>
                        <span className="font-numeric font-semibold text-white/90">Active</span>
                      </div>
                      <p className="mt-2 text-xs font-semibold leading-snug">
                        Figma Professional Workspace
                      </p>
                      <div className="mt-3 flex items-center justify-between text-[9px] text-white/80">
                        <span>External Checkout · ₹1,200</span>
                        <span className="font-numeric">Dec 18, 2026</span>
                      </div>
                    </div>

                    {/* Secondary Subscription Rows */}
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#1B1B23] px-2.5 py-2 text-[10px] text-zinc-300">
                        <span className="truncate font-medium">Spotify Premium Duo · INR</span>
                        <span className="font-numeric text-zinc-400">₹149</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#1B1B23] px-2.5 py-2 text-[10px] text-zinc-300">
                        <span className="truncate font-medium">Google One 2TB · Verified</span>
                        <span className="font-numeric text-zinc-400">₹650</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to={user ? ROUTES.import : `${ROUTES.auth}?mode=signup`}
                    className="mt-2.5 flex items-center justify-center gap-1 pt-1 text-[10px] text-zinc-400 transition-colors hover:text-[#A78BFA]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Discover &amp; Import Apps</span>
                  </Link>
                </div>

                {/* Intelligence Dot-Matrix Card */}
                <div className="rounded-xl border border-white/[0.08] bg-[#14141A] p-3">
                  <p className="mb-2.5 text-[11px] font-medium text-zinc-200">Status Intelligence</p>
                  <div className="grid grid-cols-2 gap-2">
                    {/* Orange Attention Grid */}
                    <div className="rounded-lg border border-white/[0.06] bg-[#1A1A22] p-2">
                      <div className="grid grid-cols-7 gap-1">
                        {TRIAL_MATRIX.map((lit, i) => (
                          <span
                            key={i}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor: lit ? '#F97316' : 'rgba(255,255,255,0.08)',
                              boxShadow: lit ? '0 0 6px rgba(249,115,22,0.55)' : undefined,
                            }}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[9px]">
                        <span className="text-zinc-400">Attention</span>
                        <span className="font-numeric font-semibold text-[#F97316]">2 apps</span>
                      </div>
                    </div>

                    {/* Emerald Verification Confidence Grid */}
                    <div className="rounded-lg border border-white/[0.06] bg-[#1A1A22] p-2">
                      <div className="grid grid-cols-7 gap-1">
                        {VALUE_MATRIX.map((lit, i) => (
                          <span
                            key={i}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor: lit ? '#22C55E' : 'rgba(255,255,255,0.08)',
                              boxShadow: lit ? '0 0 6px rgba(34,197,94,0.5)' : undefined,
                            }}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[9px]">
                        <span className="text-zinc-400">Verified</span>
                        <span className="font-numeric font-semibold text-[#22C55E]">86%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT-CENTER AREA */}
              <div className="flex flex-col gap-2.5 sm:col-span-8">
                {/* Top Bar: Authenticated Overview Snapshot */}
                <div className="rounded-xl border border-white/[0.08] bg-[#14141A] p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-zinc-200">
                    <span>Overview · Imported Workspace</span>
                    <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div>
                      <span className="mb-1 block text-[9px] text-zinc-400">Workspace</span>
                      <div className="h-5 overflow-hidden rounded-full border border-white/[0.06] bg-[#1A1A22] p-0.5">
                        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#22C55E] text-[9px] font-semibold text-[#052E16]">
                          Verified
                        </div>
                      </div>
                    </div>
                    <div>
                      <span className="mb-1 block text-[9px] text-zinc-400">Confidence</span>
                      <div className="relative flex h-5 items-center overflow-hidden rounded-full border border-white/[0.06] bg-[#1A1A22] px-2">
                        <div className="absolute inset-y-0.5 left-0.5 w-[86%] rounded-full bg-gradient-to-r from-emerald-500/80 to-emerald-400/50" />
                        <span className="font-numeric relative z-10 text-[9px] font-semibold text-white">
                          86%
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="mb-1 block text-[9px] text-zinc-400">Next Renewal</span>
                      <div className="h-5 overflow-hidden rounded-full border border-white/[0.06] bg-[#1A1A22] p-0.5">
                        <div className="flex h-full w-[78%] items-center justify-center rounded-full bg-[#F97316] text-[9px] font-semibold text-white">
                          Due 2d
                        </div>
                      </div>
                    </div>
                    <div>
                      <span className="mb-1 block text-[9px] text-zinc-400">Monthly Spend</span>
                      <div className="flex h-5 items-center rounded-full border border-white/[0.06] bg-[#1A1A22] px-2.5 text-[9px] text-zinc-400">
                        <span className="font-numeric">₹2,647/mo</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Split: Subpilot AI + Plan & Payment Center */}
                <div className="grid flex-1 gap-2.5 sm:grid-cols-12">
                  {/* Subpilot AI Chat */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#14141A] p-3 sm:col-span-7">
                    <div className="space-y-2 text-[10px] leading-snug">
                      {/* User Message */}
                      <div className="flex justify-end">
                        <div className="max-w-[82%] rounded-xl rounded-tr-sm bg-[#7C3AED] px-2.5 py-1.5 text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)]">
                          Compare my INR plans &amp; upcoming renewals
                        </div>
                      </div>

                      {/* Assistant Response */}
                      <div className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/20 text-[9px] font-bold text-[#A78BFA] border border-[#8B5CF6]/30">
                          S
                        </span>
                        <div className="rounded-xl rounded-tl-sm border border-white/[0.06] bg-[#1A1A22] px-2.5 py-2 text-zinc-300">
                          <p className="text-zinc-200">
                            Found 3 signals across Workspace &amp; Regional Plans:
                          </p>
                          <ul className="mt-1 space-y-0.5 text-[9px] text-zinc-400">
                            <li>• Streaming Plus — Low value (32/100 · ₹499)</li>
                            <li>• Cloud Trial — Receipt ends in 2d (₹799)</li>
                            <li>• Spotify Duo — Switch from Standard saves ₹50/mo</li>
                          </ul>
                        </div>
                      </div>

                      {/* Second User Prompt */}
                      <div className="flex justify-end">
                        <div className="max-w-[80%] rounded-xl rounded-tr-sm bg-[#7C3AED] px-2.5 py-1.5 text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)]">
                          How much do I save optimizing those plans?
                        </div>
                      </div>

                      {/* Assistant Visual Metrics Reply */}
                      <div className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/20 text-[9px] font-bold text-[#A78BFA] border border-[#8B5CF6]/30">
                          S
                        </span>
                        <div className="flex-1 rounded-xl rounded-tl-sm border border-white/[0.06] bg-[#1A1A22] p-2">
                          <p className="text-[9px] text-zinc-300">
                            Verified ledger projection:
                          </p>
                          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                            <div className="rounded-lg border border-white/[0.07] bg-[#131319] px-2 py-1.5">
                              <span className="block text-[8px] text-zinc-400">Monthly Saved</span>
                              <span className="font-numeric text-[10px] font-bold text-[#22C55E]">
                                ₹1,348/mo
                              </span>
                            </div>
                            <div className="rounded-lg border border-white/[0.07] bg-[#131319] px-2 py-1.5">
                              <span className="block text-[8px] text-zinc-400">Annualized</span>
                              <span className="font-numeric text-[10px] font-bold text-[#A78BFA]">
                                ₹16,176/yr
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Chat Input */}
                    <div className="mt-2.5 flex items-center justify-between rounded-full border border-white/[0.08] bg-[#0E0E13] px-3 py-1.5 text-[10px] text-zinc-500">
                      <span>Ask Subpilot AI...</span>
                      <Link
                        to={user ? ROUTES.advisor : `${ROUTES.auth}?mode=signup`}
                        aria-label="Open Subpilot AI"
                        className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7C3AED] text-white transition-transform hover:scale-105"
                      >
                        <Send className="h-2.5 w-2.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {/* Right Column: Health Score Gauge + Payment Center Card */}
                  <div className="flex flex-col gap-2.5 sm:col-span-5">
                    {/* Radial Tick Health Report */}
                    <div className="flex flex-1 flex-col justify-between rounded-xl border border-white/[0.08] bg-[#14141A] p-3">
                      <span className="text-[11px] font-medium text-zinc-200">Value Engine</span>
                      <div className="relative mx-auto my-2 flex h-32 w-32 items-center justify-center">
                        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
                          {GAUGE_TICKS.map((tick, idx) => (
                            <line
                              key={idx}
                              x1="60"
                              y1="10"
                              x2="60"
                              y2="20"
                              stroke={tick.active ? '#22C55E' : 'rgba(255,255,255,0.12)'}
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              transform={`rotate(${tick.angle + 90} 60 60)`}
                            />
                          ))}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-numeric text-3xl font-medium leading-none tracking-tight text-white">
                            72
                          </span>
                          <span className="mt-1 text-[8px] uppercase tracking-[0.22em] text-zinc-400">
                            Score
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Luminous Purple Payment Center Card */}
                    <div className="rounded-xl bg-gradient-to-br from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] p-3.5 text-white shadow-[0_12px_30px_rgba(124,58,237,0.38)]">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium tracking-tight">
                          Payment <span className="font-bold">Center</span>
                        </span>
                        <Sparkles className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <Link
                          to={user ? ROUTES.payments : `${ROUTES.auth}?mode=signup`}
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-[#121218] shadow-sm transition-transform hover:scale-[1.03]"
                        >
                          Open ledger
                        </Link>
                        <span className="font-numeric text-[10px] font-medium text-white/95">
                          Sandbox · UPI
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
