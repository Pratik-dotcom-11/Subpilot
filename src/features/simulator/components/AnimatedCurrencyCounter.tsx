import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { formatCurrencyFromCents } from '@/utils/currency'

interface AnimatedCurrencyCounterProps {
  amountCents: number
  currency: string
  className?: string
  suffix?: string
}

export function AnimatedCurrencyCounter({
  amountCents,
  currency,
  className,
  suffix = '',
}: AnimatedCurrencyCounterProps) {
  const prefersReduced = useReducedMotion()
  const [displayedCents, setDisplayedCents] = useState(amountCents)
  const prevCentsRef = useRef<number | null>(null)

  useEffect(() => {
    if (prefersReduced) {
      prevCentsRef.current = amountCents
      return
    }

    const startValue = prevCentsRef.current === null ? 0 : prevCentsRef.current
    if (startValue === amountCents && prevCentsRef.current !== null) {
      return
    }

    const startTime = performance.now()
    let frameId = 0

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 650)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayedCents(Math.round(startValue + (amountCents - startValue) * eased))
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        prevCentsRef.current = amountCents
      }
    }

    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [amountCents, prefersReduced])

  const shownValue = prefersReduced ? amountCents : displayedCents

  return (
    <span className={className}>
      {formatCurrencyFromCents(shownValue, currency)}
      {suffix}
    </span>
  )
}
