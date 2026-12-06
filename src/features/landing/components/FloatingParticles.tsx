import { useReducedMotion } from 'framer-motion'
import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

interface FloatingParticleSpec {
  id: string
  top: string
  left: string
  color: string
  sizePx: number
  haloSizePx: number
  glowShadow: string
  driftX: string
  driftY: string
  floatDur: string
  floatDelay: string
  pulseDur: string
  pulseDelay: string
  minOpacity: number
  maxOpacity: number
  variant: 'a' | 'b'
  softBlur?: boolean
  showOnMobile?: boolean
  hideOnTablet?: boolean
}

// 11 independently timed luminous particles positioned along peripheral hero zones
// so they never overlap the centered headline, description, or primary CTA button.
const HERO_PARTICLES: readonly FloatingParticleSpec[] = [
  {
    id: 'orange-top-left',
    top: '17%',
    left: '17%',
    color: '#FF641C',
    sizePx: 7,
    haloSizePx: 18,
    glowShadow: '0 0 10px rgba(255, 100, 28, 0.9), 0 0 22px rgba(255, 100, 28, 0.4)',
    driftX: '8px',
    driftY: '-12px',
    floatDur: '8.4s',
    floatDelay: '-1.2s',
    pulseDur: '3.6s',
    pulseDelay: '-0.5s',
    minOpacity: 0.55,
    maxOpacity: 0.95,
    variant: 'a',
    showOnMobile: true,
  },
  {
    id: 'green-top-right',
    top: '15%',
    left: '70%',
    color: '#16C172',
    sizePx: 7,
    haloSizePx: 18,
    glowShadow: '0 0 10px rgba(22, 193, 114, 0.85), 0 0 22px rgba(22, 193, 114, 0.38)',
    driftX: '-9px',
    driftY: '-10px',
    floatDur: '9.8s',
    floatDelay: '-3.1s',
    pulseDur: '4.1s',
    pulseDelay: '-1.4s',
    minOpacity: 0.5,
    maxOpacity: 0.92,
    variant: 'b',
    showOnMobile: true,
  },
  {
    id: 'orange-left-edge',
    top: '23%',
    left: '10%',
    color: '#FF641C',
    sizePx: 5,
    haloSizePx: 14,
    glowShadow: '0 0 8px rgba(255, 100, 28, 0.85), 0 0 16px rgba(255, 100, 28, 0.35)',
    driftX: '10px',
    driftY: '11px',
    floatDur: '7.4s',
    floatDelay: '-2.5s',
    pulseDur: '3.3s',
    pulseDelay: '-2.1s',
    minOpacity: 0.45,
    maxOpacity: 0.88,
    variant: 'b',
    softBlur: true,
    showOnMobile: true,
  },
  {
    id: 'green-upper-right',
    top: '25%',
    left: '79%',
    color: '#16C172',
    sizePx: 5,
    haloSizePx: 14,
    glowShadow: '0 0 8px rgba(22, 193, 114, 0.82), 0 0 18px rgba(22, 193, 114, 0.32)',
    driftX: '-8px',
    driftY: '12px',
    floatDur: '10.6s',
    floatDelay: '-4.2s',
    pulseDur: '4.7s',
    pulseDelay: '-0.8s',
    minOpacity: 0.42,
    maxOpacity: 0.85,
    variant: 'a',
  },
  {
    id: 'violet-far-right',
    top: '31%',
    left: '86%',
    color: '#8B5CF6',
    sizePx: 6,
    haloSizePx: 16,
    glowShadow: '0 0 10px rgba(139, 92, 246, 0.9), 0 0 22px rgba(139, 92, 246, 0.42)',
    driftX: '-11px',
    driftY: '-9px',
    floatDur: '8.9s',
    floatDelay: '-0.7s',
    pulseDur: '3.8s',
    pulseDelay: '-1.9s',
    minOpacity: 0.5,
    maxOpacity: 0.92,
    variant: 'a',
    showOnMobile: true,
  },
  {
    id: 'green-mid-left',
    top: '37%',
    left: '17%',
    color: '#16C172',
    sizePx: 6,
    haloSizePx: 16,
    glowShadow: '0 0 9px rgba(22, 193, 114, 0.85), 0 0 20px rgba(22, 193, 114, 0.36)',
    driftX: '7px',
    driftY: '-14px',
    floatDur: '11.2s',
    floatDelay: '-5.4s',
    pulseDur: '4.4s',
    pulseDelay: '-2.7s',
    minOpacity: 0.46,
    maxOpacity: 0.9,
    variant: 'b',
  },
  {
    id: 'purple-lower-left',
    top: '44%',
    left: '28%',
    color: '#A855F7',
    sizePx: 7,
    haloSizePx: 18,
    glowShadow: '0 0 10px rgba(168, 85, 247, 0.9), 0 0 24px rgba(168, 85, 247, 0.4)',
    driftX: '9px',
    driftY: '10px',
    floatDur: '9.2s',
    floatDelay: '-2.8s',
    pulseDur: '3.9s',
    pulseDelay: '-0.3s',
    minOpacity: 0.48,
    maxOpacity: 0.94,
    variant: 'a',
    hideOnTablet: true,
  },
  {
    id: 'orange-mid-right',
    top: '43%',
    left: '70%',
    color: '#FF641C',
    sizePx: 5,
    haloSizePx: 14,
    glowShadow: '0 0 9px rgba(255, 100, 28, 0.85), 0 0 18px rgba(255, 100, 28, 0.35)',
    driftX: '-7px',
    driftY: '-11px',
    floatDur: '7.8s',
    floatDelay: '-4.9s',
    pulseDur: '3.5s',
    pulseDelay: '-1.1s',
    minOpacity: 0.44,
    maxOpacity: 0.88,
    variant: 'b',
    softBlur: true,
    hideOnTablet: true,
  },
  {
    id: 'violet-upper-left-inner',
    top: '17%',
    left: '29%',
    color: '#8B5CF6',
    sizePx: 4,
    haloSizePx: 12,
    glowShadow: '0 0 8px rgba(139, 92, 246, 0.82), 0 0 16px rgba(139, 92, 246, 0.35)',
    driftX: '6px',
    driftY: '9px',
    floatDur: '6.8s',
    floatDelay: '-1.8s',
    pulseDur: '4.9s',
    pulseDelay: '-3.0s',
    minOpacity: 0.38,
    maxOpacity: 0.82,
    variant: 'a',
    softBlur: true,
  },
  {
    id: 'purple-right-edge',
    top: '48%',
    left: '89%',
    color: '#A855F7',
    sizePx: 5,
    haloSizePx: 14,
    glowShadow: '0 0 8px rgba(168, 85, 247, 0.85), 0 0 18px rgba(168, 85, 247, 0.34)',
    driftX: '-8px',
    driftY: '-10px',
    floatDur: '10.1s',
    floatDelay: '-6.2s',
    pulseDur: '4.5s',
    pulseDelay: '-1.6s',
    minOpacity: 0.4,
    maxOpacity: 0.86,
    variant: 'b',
    hideOnTablet: true,
  },
  {
    id: 'orange-far-left-low',
    top: '50%',
    left: '8%',
    color: '#FF641C',
    sizePx: 4,
    haloSizePx: 12,
    glowShadow: '0 0 8px rgba(255, 100, 28, 0.8), 0 0 16px rgba(255, 100, 28, 0.3)',
    driftX: '8px',
    driftY: '-8px',
    floatDur: '8.1s',
    floatDelay: '-3.9s',
    pulseDur: '5.1s',
    pulseDelay: '-2.3s',
    minOpacity: 0.36,
    maxOpacity: 0.78,
    variant: 'a',
    showOnMobile: true,
  },
] as const

interface FloatingParticlesProps {
  className?: string
}

/**
 * Independent floating luminous dot particles distributed along peripheral hero zones.
 * Respects reduced-motion settings and scales density gracefully from mobile to desktop.
 */
export function FloatingParticles({ className }: FloatingParticlesProps) {
  const prefersReduced = useReducedMotion()

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none',
        className,
      )}
    >
      {HERO_PARTICLES.map((dot) => {
        const floatVars = {
          top: dot.top,
          left: dot.left,
          '--drift-x': dot.driftX,
          '--drift-y': dot.driftY,
          '--float-dur': dot.floatDur,
          '--float-delay': dot.floatDelay,
        } as CSSProperties

        const pulseVars = {
          width: `${dot.sizePx}px`,
          height: `${dot.sizePx}px`,
          backgroundColor: dot.color,
          boxShadow: dot.glowShadow,
          '--pulse-dur': dot.pulseDur,
          '--pulse-delay': dot.pulseDelay,
          '--p-min': dot.minOpacity,
          '--p-max': dot.maxOpacity,
        } as CSSProperties

        const visibilityClass = dot.showOnMobile
          ? dot.hideOnTablet
            ? 'block md:hidden lg:block'
            : 'block'
          : dot.hideOnTablet
            ? 'hidden lg:block'
            : 'hidden sm:block'

        return (
          <span
            key={dot.id}
            className={cn(
              'absolute',
              visibilityClass,
              !prefersReduced &&
                (dot.variant === 'a' ? 'animate-particle-float-a' : 'animate-particle-float-b'),
            )}
            style={floatVars}
          >
            {/* Outer soft halo */}
            <span
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 sm:opacity-45"
              style={{
                width: `${dot.haloSizePx}px`,
                height: `${dot.haloSizePx}px`,
                background: `radial-gradient(circle, ${dot.color}66 0%, transparent 72%)`,
              }}
            />
            {/* Bright glowing dot core */}
            <span
              className={cn(
                'relative block rounded-full opacity-80 sm:opacity-90',
                dot.softBlur && 'blur-[0.5px]',
                !prefersReduced && 'animate-particle-pulse',
              )}
              style={pulseVars}
            />
          </span>
        )
      })}
    </div>
  )
}
