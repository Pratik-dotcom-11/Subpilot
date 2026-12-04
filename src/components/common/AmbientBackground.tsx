import { cn } from '@/lib/utils'

export type AmbientVariant =
  | 'overview'
  | 'subscriptions'
  | 'calendar'
  | 'insights'
  | 'simulator'
  | 'advisor'
  | 'settings'

interface AmbientBackgroundProps {
  variant?: AmbientVariant
  className?: string
}

export function AmbientBackground({
  variant = 'overview',
  className,
}: AmbientBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-0 z-0 overflow-hidden select-none transition-opacity duration-500',
        className,
      )}
    >
      {/* 01. Base Ambient Gradients: Warm grey + soft ivory counterbalance */}
      <div
        className="absolute -left-28 -top-24 h-[520px] w-[680px] rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(closest-side, var(--ambient-warmgrey-soft), var(--ambient-ivory-soft) 50%, transparent 74%)',
        }}
      />

      {/* Page-specific combinations of gradients, micro-grids, and floating ambient light */}
      {variant === 'overview' && (
        <>
          <div
            className="animate-ambient-slow absolute -right-24 -top-24 h-[580px] w-[680px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 45%, transparent 74%)',
            }}
          />
          <div
            className="animate-ambient-counter absolute -left-20 top-[44%] h-[500px] w-[560px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-warmgrey-soft), var(--ambient-sage-soft) 52%, transparent 74%)',
            }}
          />
          {/* 03. Micro-dot pattern behind header & summary */}
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[460px] opacity-85" />
        </>
      )}

      {variant === 'subscriptions' && (
        <>
          <div
            className="absolute -right-24 -top-24 h-[440px] w-[520px] rounded-full opacity-75 blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-peach-soft), var(--ambient-warmgrey-soft) 55%, transparent 76%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[280px] opacity-45" />
        </>
      )}

      {variant === 'calendar' && (
        <>
          {/* 03. Architectural micro-grid + dot interplay */}
          <div className="bg-ambient-grid absolute inset-x-0 top-0 h-[560px]" />
          <div
            className="animate-ambient-slow absolute right-[6%] -top-20 h-[460px] w-[540px] rounded-full opacity-90 blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-warmgrey-soft) 52%, transparent 74%)',
            }}
          />
        </>
      )}

      {variant === 'insights' && (
        <>
          <div
            className="animate-ambient-slow absolute right-[-6%] top-[2%] h-[560px] w-[640px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 44%, transparent 74%)',
            }}
          />
          <div
            className="animate-ambient-counter absolute left-[12%] top-[30%] h-[480px] w-[580px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-warmgrey-soft), var(--ambient-sage-soft) 52%, transparent 74%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[500px] opacity-80" />
        </>
      )}

      {variant === 'simulator' && (
        <>
          <div
            className="animate-ambient-slow absolute left-1/2 top-[10%] h-[540px] w-[780px] -translate-x-1/2 rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 46%, transparent 75%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[360px] opacity-55" />
        </>
      )}

      {variant === 'advisor' && (
        <>
          <div
            className="animate-ambient-counter absolute left-1/2 -top-24 h-[500px] w-[720px] -translate-x-1/2 rounded-full opacity-85 blur-2xl"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-peach-soft), var(--ambient-warmgrey-soft) 52%, transparent 76%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[380px] opacity-65" />
        </>
      )}

      {variant === 'settings' && (
        <div
          className="absolute right-0 -top-24 h-[380px] w-[460px] rounded-full opacity-55 blur-2xl"
          style={{
            background:
              'radial-gradient(closest-side, var(--ambient-warmgrey-soft), transparent 76%)',
          }}
        />
      )}

      {/* 02. Premium fine grain texture overlay */}
      <div className="bg-ambient-grain absolute inset-0" />
    </div>
  )
}

interface SectionAmbientGlowProps {
  tone?: 'orange' | 'neutral' | 'dual'
  withDots?: boolean
  className?: string
}

/**
 * 04. Floating ambient glows positioned behind selected dashboard sections.
 */
export function SectionAmbientGlow({
  tone = 'dual',
  withDots = false,
  className,
}: SectionAmbientGlowProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -inset-x-6 -inset-y-5 -z-10 overflow-hidden rounded-3xl select-none',
        className,
      )}
    >
      {withDots && <div className="bg-ambient-dots absolute inset-0 opacity-65" />}

      {(tone === 'orange' || tone === 'dual') && (
        <div
          className="animate-ambient-slow absolute -right-12 -top-10 h-64 w-80 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 48%, transparent 76%)',
          }}
        />
      )}

      {(tone === 'neutral' || tone === 'dual') && (
        <div
          className="animate-ambient-counter absolute -bottom-10 -left-10 h-64 w-80 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side, var(--ambient-warmgrey-soft), transparent 75%)',
          }}
        />
      )}
    </div>
  )
}
