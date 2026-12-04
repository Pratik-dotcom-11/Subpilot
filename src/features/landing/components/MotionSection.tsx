import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface MotionSectionProps {
  id?: string
  children: ReactNode
  className?: string
  delay?: number
}

export function MotionSection({ id, children, className, delay = 0 }: MotionSectionProps) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.section
      id={id}
      initial={prefersReduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.42, delay, ease: [0.16, 1, 0.3, 1] }}
      className={cn('w-full scroll-mt-20', className)}
    >
      {children}
    </motion.section>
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
      viewport={{ once: true, amount: 0.15 }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.07 },
        },
      }}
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
    <motion.div
      variants={
        prefersReduced
          ? undefined
          : {
              hidden: { opacity: 0, y: 14 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] },
              },
            }
      }
      className={className}
    >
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
  durationMs = 550,
  className,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true })
  const prefersReduced = useReducedMotion()
  const [displayValue, setDisplayValue] = useState(value)
  const prevValueRef = useRef(value)

  useEffect(() => {
    if (!isInView || prefersReduced) {
      prevValueRef.current = value
      return
    }

    const startValue = prevValueRef.current === value ? 0 : prevValueRef.current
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
