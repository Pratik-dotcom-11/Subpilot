import { motion, useReducedMotion } from 'framer-motion'
import { Fingerprint, Lock, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { scrollToSection } from '../utils/scroll'

interface FanCard {
  name: string
  watermark: string
  category: string
  bg: string
  text: string
  positionClass: string
  floatDelay: number
}

const FAN_CARDS: readonly FanCard[] = [
  {
    name: 'Spotify',
    watermark: 'Spotify',
    category: 'Music',
    bg: 'bg-gradient-to-br from-[#FACC15] to-[#EAB308]',
    text: 'text-[#18191B]',
    positionClass: '-left-16 -top-22 -rotate-[22deg] z-10',
    floatDelay: 0,
  },
  {
    name: 'Apple',
    watermark: 'Apple',
    category: 'Bundle',
    bg: 'bg-gradient-to-br from-white via-[#F4F4F5] to-[#FDE68A]/55 border border-black/10',
    text: 'text-[#18191B]',
    positionClass: '-left-5 -top-13 -rotate-[14deg] z-20',
    floatDelay: 0.15,
  },
  {
    name: 'OpenAI',
    watermark: 'OpenAI',
    category: 'AI Plus',
    bg: 'bg-gradient-to-br from-[#27272A] to-[#09090B]',
    text: 'text-white',
    positionClass: 'left-7 -top-6 -rotate-[10deg] z-30',
    floatDelay: 0.3,
  },
  {
    name: 'Figma',
    watermark: 'Figma',
    category: 'Design',
    bg: 'bg-gradient-to-br from-[#22C55E] to-[#15803D]',
    text: 'text-white',
    positionClass: 'left-19 top-1 -rotate-[4deg] z-40',
    floatDelay: 0.45,
  },
  {
    name: 'AWS',
    watermark: 'AWS',
    category: 'Cloud',
    bg: 'bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8]',
    text: 'text-white',
    positionClass: 'left-32 top-0 rotate-[14deg] z-50',
    floatDelay: 0.6,
  },
  {
    name: 'Netflix',
    watermark: 'NETFLIX',
    category: 'Stream',
    bg: 'bg-gradient-to-br from-[#FFFFFF] to-[#D4D4D8] border border-black/10',
    text: 'text-[#18191B]',
    positionClass: 'left-46 top-3 -rotate-[18deg] z-30',
    floatDelay: 0.75,
  },
] as const

export function LandingHeroSection() {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const [autoTrackEnabled, setAutoTrackEnabled] = useState(true)

  return (
    <section className="relative mx-auto flex min-h-[560px] w-full max-w-[1200px] flex-col items-center justify-center px-5 pb-16 pt-10 text-center sm:px-8 sm:pb-20 sm:pt-12">
      {/* Main hero composition block */}
      <div className="relative mx-auto w-full max-w-[840px] pt-4">
        {/* Top-right tilted white-ringed green toggle */}
        <motion.button
          type="button"
          onClick={() => setAutoTrackEnabled((prev) => !prev)}
          aria-pressed={autoTrackEnabled}
          aria-label="Toggle renewal awareness indicator"
          title={autoTrackEnabled ? 'Renewal clarity: Active' : 'Renewal clarity: Paused'}
          initial={prefersReduced ? false : { opacity: 0, scale: 0.85, rotate: 14 }}
          animate={{ opacity: 1, scale: 1, rotate: 14 }}
          whileHover={prefersReduced ? undefined : { scale: 1.05 }}
          whileTap={prefersReduced ? undefined : { scale: 0.96 }}
          transition={{ duration: 0.72, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6 inline-flex rounded-full bg-white p-[5px] shadow-[0_14px_32px_rgba(0,0,0,0.12)] md:absolute md:right-12 md:top-8 md:z-30 md:mb-0"
        >
          <span
            className={cn(
              'flex h-11 w-24 items-center rounded-full p-1 shadow-[inset_0_3px_6px_rgba(0,0,0,0.22)] transition-colors duration-200',
              autoTrackEnabled
                ? 'justify-start bg-gradient-to-b from-[#22C55E] to-[#15803D]'
                : 'justify-end bg-zinc-400',
            )}
          >
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              className="h-9 w-9 rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.25)]"
            />
          </span>
        </motion.button>

        {/* Manrope Extra-Bold Display Headline */}
        <h1 className="font-heading text-[3rem] font-extrabold leading-[0.94] tracking-[-0.04em] text-[#18191B] sm:text-[4.75rem] md:text-[5.5rem]">
          <motion.span
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
            className="block"
          >
            Subscriptions
          </motion.span>

          {/* Middle row: Floating card slot on left + "that feel" on right */}
          <span className="mt-2 flex flex-col items-center justify-center gap-6 md:mt-1 md:flex-row md:items-center md:justify-center md:gap-7">
            {/* Dark-framed horizontal slot with fanned subscription cards */}
            <motion.span
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.76, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="relative order-2 mt-18 inline-block h-[96px] w-[290px] shrink-0 scale-[0.76] origin-center sm:w-[300px] sm:scale-95 md:order-1 md:mt-2 md:-ml-6 md:scale-100"
            >
              <span className="relative block h-full w-full overflow-visible rounded-[16px] border-[3px] border-[#18191B] bg-[#EFEFF1] shadow-[0_14px_32px_rgba(0,0,0,0.1)]">
                <span className="absolute inset-0 overflow-hidden rounded-[13px]" />

                {FAN_CARDS.map((card) => (
                  <motion.button
                    key={card.name}
                    type="button"
                    onClick={() => navigate(ROUTES.subscriptions)}
                    animate={prefersReduced ? undefined : { y: [0, -4, 0] }}
                    transition={{
                      repeat: Infinity,
                      duration: 6.8,
                      delay: card.floatDelay,
                      ease: 'easeInOut',
                    }}
                    whileHover={prefersReduced ? undefined : { y: -9, scale: 1.04 }}
                    className={cn(
                      'font-sans absolute flex h-[76px] w-[104px] flex-col justify-between overflow-hidden rounded-[12px] p-2.5 text-left shadow-[0_10px_22px_rgba(0,0,0,0.16)] transition-shadow hover:shadow-[0_16px_28px_rgba(0,0,0,0.22)]',
                      card.bg,
                      card.text,
                      card.positionClass,
                    )}
                  >
                    <span className="font-heading flex items-center justify-between text-[9px] font-bold tracking-tight">
                      <span>{card.name}</span>
                      <span className="text-[7px] font-medium opacity-70">{card.category}</span>
                    </span>
                    <span className="font-numeric pointer-events-none select-none text-[17px] font-bold leading-none tracking-tighter opacity-20">
                      {card.watermark}
                    </span>
                  </motion.button>
                ))}
              </span>

              {/* Bold white-outlined pointer cursor */}
              <svg
                viewBox="0 0 36 36"
                className="pointer-events-none absolute -bottom-7 left-5 z-[60] h-11 w-11 drop-shadow-[0_6px_12px_rgba(0,0,0,0.2)]"
                aria-hidden="true"
              >
                <path
                  d="M7 5L29 15L19 19L15 29L7 5Z"
                  fill="#18191B"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.span>

            <motion.span
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.66, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="order-1 block md:order-2 md:pl-2"
            >
              that feel
            </motion.span>
          </span>

          {/* Line 3: "effortless" in vibrant orange */}
          <motion.span
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="mt-1 block text-[#FF6B1A] md:-mt-0.5"
          >
            effortless
          </motion.span>
        </h1>

        {/* Bottom-right 3-sticker cluster */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.78, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 flex items-center justify-center md:absolute md:-bottom-10 md:right-2 md:z-30 md:mt-0"
        >
          <div className="relative flex h-28 w-44 items-center justify-center">
            <button
              type="button"
              onClick={() => scrollToSection('differentiator')}
              title="Savings Simulator"
              className="absolute left-1 top-1 z-10 flex h-16 w-16 -rotate-[12deg] items-center justify-center rounded-2xl bg-[#1C1E22] text-[#FACC15] shadow-[0_12px_26px_rgba(0,0,0,0.24)] transition-transform duration-200 hover:scale-105"
            >
              <Zap className="h-9 w-9 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('differentiator')}
              title="Subscription Value Engine"
              className="absolute left-13 top-6 z-20 flex h-15 w-15 rotate-[6deg] items-center justify-center rounded-2xl border border-black/10 bg-white text-[#FF6B1A] shadow-[0_10px_24px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:scale-105"
            >
              <Fingerprint className="h-8 w-8" />
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('features')}
              title="Renewal & Trial Protection"
              className="absolute right-1 bottom-0 z-30 flex h-16 w-16 -rotate-[4deg] items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-[0_12px_26px_rgba(37,99,235,0.3)] transition-transform duration-200 hover:scale-105"
            >
              <Lock className="h-8 w-8" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Supporting text */}
      <motion.p
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.68, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="mt-10 max-w-lg text-sm leading-relaxed text-[#52525B] sm:mt-12 sm:text-[15px]"
      >
        Too many subscriptions. Too many renewal dates. Too much money slipping through the cracks.
        Bring everything together with Subpilot.
      </motion.p>

      {/* Primary + Secondary CTAs */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.68, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className="mt-7 flex flex-wrap items-center justify-center gap-3.5"
      >
        <Link
          to={`${ROUTES.auth}?mode=signup`}
          className="group inline-flex rounded-[18px] bg-gradient-to-b from-[#E4E4E7] to-[#D4D4D8] p-[3px] shadow-[0_12px_26px_rgba(24,25,27,0.16)] transition-all duration-150 hover:shadow-[0_16px_32px_rgba(24,25,27,0.22)] active:scale-[0.985]"
        >
          <span className="font-heading relative inline-flex h-12 min-w-52 items-center justify-center overflow-hidden rounded-[15px] bg-[#18191B] px-9 text-sm font-bold text-white transition-colors group-hover:bg-[#242529]">
            <span>Get Started</span>
            <span
              aria-hidden="true"
              className="absolute right-2 top-2 h-5 w-5 rounded-[3px] bg-[#FF6B1A] transition-transform duration-150 group-hover:scale-110"
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
            />
          </span>
        </Link>

        <button
          type="button"
          onClick={() => scrollToSection('problem-solution')}
          className="font-heading inline-flex h-[54px] items-center justify-center rounded-[16px] border border-black/12 bg-white px-6 text-sm font-bold text-[#18191B] shadow-xs transition-all duration-150 hover:border-black/20 hover:bg-zinc-50 active:scale-[0.985]"
        >
          Explore Subpilot
        </button>
      </motion.div>

      <p className="mt-4 text-xs font-medium tracking-tight text-zinc-500">
        One place for every recurring subscription.
      </p>
    </section>
  )
}
