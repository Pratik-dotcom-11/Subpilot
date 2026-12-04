import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUp, VIEWPORT_ONCE } from '@/animations'
import { cn } from '@/lib/utils'

export { AnimatedCounter, MotionStaggerGroup, MotionStaggerItem } from '@/animations'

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
      initial={prefersReduced ? false : 'hidden'}
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      variants={fadeUp}
      transition={delay > 0 ? { delay } : undefined}
      className={cn('w-full scroll-mt-20', className)}
    >
      {children}
    </motion.section>
  )
}
