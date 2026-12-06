import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface HeroGlowProps {
  className?: string
}

/**
 * Layered ambient lighting system for the landing hero container.
 * Uses GPU-composited transform/opacity keyframes and static blurred radial glows
 * so background lighting remains smooth, organic, and reduced-motion friendly.
 */
export function HeroGlow({ className }: HeroGlowProps) {
  const prefersReduced = useReducedMotion()

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none',
        className,
      )}
    >
      {/* 1. Primary Upper-Left / Center-Left Purple & Violet Diagonal Beam */}
      <div
        className={cn(
          'absolute -left-36 -top-28 h-[360px] w-[520px] -rotate-[24deg] rounded-full opacity-60 blur-3xl sm:-left-32 sm:-top-24 sm:h-[540px] sm:w-[780px] sm:opacity-100',
          !prefersReduced && 'animate-hero-glow-a',
        )}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(112, 41, 255, 0.34) 0%, rgba(139, 92, 246, 0.18) 38%, rgba(168, 85, 247, 0.08) 58%, transparent 76%)',
        }}
      />

      {/* 2. Right-Side Neutral / Subtle Violet Studio Counter-Beam */}
      <div
        className={cn(
          'absolute -right-28 top-6 h-[320px] w-[420px] rotate-[28deg] rounded-full opacity-45 blur-3xl sm:-right-24 sm:top-8 sm:h-[480px] sm:w-[660px] sm:opacity-80',
          !prefersReduced && 'animate-hero-glow-b',
        )}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.12) 0%, rgba(168, 85, 247, 0.09) 42%, transparent 74%)',
        }}
      />

      {/* 3. Subtle Center Violet Backlight Behind Headline (High-Contrast Safe) */}
      <div
        className={cn(
          'absolute left-1/2 top-[18%] h-[240px] w-[360px] -translate-x-1/2 rounded-full opacity-40 blur-3xl sm:h-[320px] sm:w-[580px] sm:opacity-55',
          !prefersReduced && 'animate-hero-glow-c',
        )}
        style={{
          background:
            'radial-gradient(closest-side, rgba(112, 41, 255, 0.14), rgba(139, 92, 246, 0.06) 55%, transparent 80%)',
        }}
      />

      {/* 4. Subtle Orange Accent Pocket (Upper/Mid Left Edge) */}
      <div
        className={cn(
          'hidden sm:block absolute left-[4%] top-[34%] h-[220px] w-[260px] rounded-full blur-3xl',
          !prefersReduced && 'animate-hero-glow-c',
        )}
        style={{
          animationDelay: '-6s',
          background:
            'radial-gradient(closest-side, rgba(255, 100, 28, 0.11), rgba(255, 100, 28, 0.03) 55%, transparent 78%)',
        }}
      />

      {/* 5. Very Subtle Green Accent Glow (Upper Right Periphery) */}
      <div
        className={cn(
          'hidden md:block absolute right-[10%] top-[10%] h-[200px] w-[240px] rounded-full blur-3xl',
          !prefersReduced && 'animate-hero-glow-c',
        )}
        style={{
          animationDelay: '-11s',
          background:
            'radial-gradient(closest-side, rgba(22, 193, 114, 0.085), rgba(22, 193, 114, 0.025) 55%, transparent 78%)',
        }}
      />

      {/* Top Studio Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_55%_at_50%_18%,rgba(255,255,255,0.035),transparent_72%)]" />
    </div>
  )
}
