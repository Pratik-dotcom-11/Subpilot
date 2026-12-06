import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { VIEWPORT_ONCE } from './animationConfig'
import {
  MOTION_VARIANT_MAP,
  type MotionVariantName,
  pageTransition,
  staggerContainer,
  staggerItem,
  startupShell,
} from './animationVariants'

interface MotionRevealProps {
  children: ReactNode
  variant?: MotionVariantName
  delay?: number
  className?: string
  once?: boolean
}

export function MotionReveal({
  children,
  variant = 'fadeUp',
  delay = 0,
  className,
  once = true,
}: MotionRevealProps) {
  const prefersReduced = useReducedMotion()
  const chosen = MOTION_VARIANT_MAP[variant]

  return (
    <motion.div
      initial={prefersReduced ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once, amount: VIEWPORT_ONCE.amount }}
      variants={chosen}
      transition={delay > 0 ? { delay } : undefined}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function MotionPage({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      variants={pageTransition}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StartupShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      variants={startupShell}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function MotionStaggerGroup({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={prefersReduced ? false : 'hidden'}
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      variants={staggerContainer}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div variants={prefersReduced ? undefined : staggerItem} className={className}>
      {children}
    </motion.div>
  )
}

interface AnimatedCounterProps {
  value: number
  prefix?: string
  suffix?: string
  durationMs?: number
  className?: string
}

export function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  durationMs = 1150,
  className,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true })
  const prefersReduced = useReducedMotion()
  const [displayValue, setDisplayValue] = useState(value)
  const prevValueRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isInView || prefersReduced) {
      prevValueRef.current = value
      return
    }

    const startValue = prevValueRef.current === null ? 0 : prevValueRef.current
    if (startValue === value && prevValueRef.current !== null) {
      return
    }

    const startTime = performance.now()
    let frameId = 0

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(Math.round(startValue + (value - startValue) * eased))
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        prevValueRef.current = value
      }
    }

    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [value, isInView, prefersReduced, durationMs])

  const renderedValue = !isInView || prefersReduced ? value : displayValue

  return (
    <span ref={ref} className={cn('font-numeric', className)}>
      {prefix}
      {renderedValue.toLocaleString('en-IN')}
      {suffix}
    </span>
  )
}

export interface MarqueeItem {
  label: string
  badge?: string
  dotColor?: string
}

interface BrandMarqueeProps {
  items: readonly MarqueeItem[]
  speedSeconds?: number
  pauseOnHover?: boolean
  className?: string
  itemClassName?: string
}

interface MarqueeTrackProps {
  children: ReactNode
  speedSeconds?: number
  direction?: 'left' | 'right'
  pauseOnHover?: boolean
  className?: string
}

export function MarqueeTrack({
  children,
  speedSeconds = 64,
  direction = 'left',
  pauseOnHover = true,
  className,
}: MarqueeTrackProps) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return (
      <div className={cn('mx-auto flex max-w-[1200px] flex-wrap justify-center gap-4 px-5', className)}>
        {children}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'group relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]',
        className,
      )}
    >
      <div
        className={cn(
          'flex w-max items-stretch py-2',
          direction === 'right' ? 'animate-marquee-reverse' : 'animate-marquee',
          pauseOnHover && 'group-hover:[animation-play-state:paused]',
        )}
        style={{ animationDuration: `${speedSeconds}s` }}
      >
        <div className="flex shrink-0 items-stretch gap-5 pr-5">{children}</div>
        <div aria-hidden="true" className="flex shrink-0 items-stretch gap-5 pr-5">
          {children}
        </div>
      </div>
    </div>
  )
}

export function BrandMarquee({
  items,
  speedSeconds = 56,
  pauseOnHover = true,
  className,
  itemClassName,
}: BrandMarqueeProps) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return (
      <div className={cn('flex flex-wrap items-center justify-center gap-2', className)}>
        {items.map((item) => (
          <span
            key={item.label}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border border-border bg-card/85 px-3.5 py-1.5 text-xs font-semibold text-foreground',
              itemClassName,
            )}
          >
            {item.dotColor && (
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.dotColor }}
                aria-hidden="true"
              />
            )}
            <span>{item.label}</span>
            {item.badge && <span className="text-[10px] text-zinc-500">{item.badge}</span>}
          </span>
        ))}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'group relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]',
        className,
      )}
    >
      <div
        className={cn(
          'animate-marquee flex w-max items-center gap-3 py-1',
          pauseOnHover && 'group-hover:[animation-play-state:paused]',
        )}
        style={{ animationDuration: `${speedSeconds}s` }}
      >
        {[0, 1].map((dupIndex) => (
          <div
            key={dupIndex}
            aria-hidden={dupIndex === 1}
            className="flex shrink-0 items-center gap-3 pr-3"
          >
            {items.map((item) => (
              <span
                key={`${dupIndex}-${item.label}`}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card/85 px-4 py-1.5 text-xs font-semibold text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-colors hover:border-border-strong',
                  itemClassName,
                )}
              >
                {item.dotColor && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.dotColor }}
                    aria-hidden="true"
                  />
                )}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="font-numeric text-[10px] font-medium text-zinc-500">
                    {item.badge}
                  </span>
                )}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
