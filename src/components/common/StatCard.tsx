import { motion, useReducedMotion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ANIMATION_EASING, ANIMATION_TIMING } from '@/animations'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { CardSkeleton } from './LoadingState'

interface StatCardProps {
  label: string
  value: string
  numericValue?: number
  formatNumericValue?: (val: number) => string
  description?: string
  icon: LucideIcon
  trend?: {
    label: string
    tone: 'positive' | 'negative' | 'neutral'
  }
  isLoading?: boolean
  className?: string
}

const trendVariantMap = {
  positive: 'success',
  negative: 'destructive',
  neutral: 'secondary',
} as const

export function StatCard({
  label,
  value,
  numericValue,
  formatNumericValue,
  description,
  icon: Icon,
  trend,
  isLoading = false,
  className,
}: StatCardProps) {
  const prefersReduced = useReducedMotion()
  const [animatedNumber, setAnimatedNumber] = useState(numericValue ?? 0)
  const prevNumericRef = useRef<number | null>(null)

  useEffect(() => {
    if (numericValue === undefined || prefersReduced) {
      prevNumericRef.current = numericValue ?? null
      return
    }
    const startValue = prevNumericRef.current === null ? 0 : prevNumericRef.current
    if (startValue === numericValue && prevNumericRef.current !== null) {
      return
    }
    const startTime = performance.now()
    let frameId = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 1050)
      const eased = 1 - Math.pow(1 - progress, 3)
      setAnimatedNumber(Math.round(startValue + (numericValue - startValue) * eased))
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        prevNumericRef.current = numericValue
      }
    }
    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [numericValue, prefersReduced])

  if (isLoading) {
    return <CardSkeleton className={className} />
  }

  const displayedValue =
    numericValue !== undefined && formatNumericValue && !prefersReduced
      ? formatNumericValue(animatedNumber)
      : value

  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: -2 }}
      transition={{ duration: ANIMATION_TIMING.button, ease: ANIMATION_EASING.easeOut }}
    >
      <Card
        className={cn(
          'group hover:border-border-strong hover:shadow-md',
          className,
        )}
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <span className="font-heading text-xs font-medium text-muted-foreground">
            {label}
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground transition-colors duration-150 group-hover:border-primary/30 group-hover:text-primary">
            <Icon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:scale-110" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-numeric text-2xl font-bold tracking-tight text-foreground">
              {displayedValue}
            </span>
            {trend && <Badge variant={trendVariantMap[trend.tone]}>{trend.label}</Badge>}
          </div>
          {description && <p className="mt-1.5 text-xs text-muted-foreground">{description}</p>}
        </CardContent>
      </Card>
    </motion.div>
  )
}
