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
      {/* 1. Universal warm ivory top-left atmospheric wash */}
      <div
        className="absolute -left-24 -top-28 h-[460px] w-[620px] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, var(--ambient-ivory-soft), transparent 72%)',
        }}
      />

      {/* 2. Page-specific ambient radial lighting composition */}
      {variant === 'overview' && (
        <>
          {/* Rich top-right warm peach + orange studio glow */}
          <div
            className="animate-ambient-slow absolute -right-24 -top-24 h-[560px] w-[660px] rounded-full"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 45%, transparent 74%)',
            }}
          />
          {/* Balanced lower-left soft sage glow behind analytics & health */}
          <div
            className="animate-ambient-counter absolute -left-20 top-[42%] h-[480px] w-[520px] rounded-full"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-sage-soft), transparent 72%)',
            }}
          />
          {/* Fine architectural dot matrix near header */}
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[440px] opacity-80" />
        </>
      )}

      {variant === 'subscriptions' && (
        <>
          {/* Clean, high-clarity upper-right warm whisper */}
          <div
            className="absolute -right-28 -top-28 h-[420px] w-[480px] rounded-full opacity-65"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-peach-soft), transparent 74%)',
            }}
          />
        </>
      )}

      {variant === 'calendar' && (
        <>
          {/* Calendar grid-inspired surface pattern */}
          <div className="bg-ambient-grid absolute inset-x-0 top-0 h-[560px]" />
          <div
            className="animate-ambient-slow absolute right-[8%] -top-20 h-[440px] w-[520px] rounded-full opacity-85"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), transparent 74%)',
            }}
          />
        </>
      )}

      {variant === 'insights' && (
        <>
          {/* Analytics lighting complementing trend and breakdown charts */}
          <div
            className="animate-ambient-slow absolute right-[-6%] top-[4%] h-[540px] w-[620px] rounded-full"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 42%, transparent 74%)',
            }}
          />
          <div
            className="animate-ambient-counter absolute left-[18%] top-[28%] h-[460px] w-[540px] rounded-full"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-sage-soft), transparent 74%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[480px] opacity-70" />
        </>
      )}

      {variant === 'simulator' && (
        <>
          {/* Centered subtle orange spotlight behind simulation comparison area */}
          <div
            className="animate-ambient-slow absolute left-1/2 top-[12%] h-[520px] w-[760px] -translate-x-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-orange-soft), var(--ambient-peach-soft) 46%, transparent 75%)',
            }}
          />
        </>
      )}

      {variant === 'advisor' && (
        <>
          {/* Calm, centered horizon glow behind conversational ledger console */}
          <div
            className="animate-ambient-counter absolute left-1/2 -top-24 h-[480px] w-[700px] -translate-x-1/2 rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(closest-side, var(--ambient-peach-soft), var(--ambient-ivory-soft) 50%, transparent 76%)',
            }}
          />
          <div className="bg-ambient-dots absolute inset-x-0 top-0 h-[360px] opacity-55" />
        </>
      )}

      {variant === 'settings' && (
        <div
          className="absolute right-0 -top-28 h-[340px] w-[420px] rounded-full opacity-45"
          style={{
            background:
              'radial-gradient(closest-side, var(--ambient-peach-soft), transparent 76%)',
          }}
        />
      )}

      {/* 3. Ultra-fine grain layer across all workspace pages */}
      <div className="bg-ambient-grain absolute inset-0" />
    </div>
  )
}
