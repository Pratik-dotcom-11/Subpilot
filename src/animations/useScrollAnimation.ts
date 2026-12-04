import { useInView, useReducedMotion } from 'framer-motion'
import { useRef } from 'react'
import { VIEWPORT_ONCE } from './animationConfig'

export function useScrollAnimation() {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { once: VIEWPORT_ONCE.once, amount: VIEWPORT_ONCE.amount })
  const prefersReducedMotion = useReducedMotion()

  return {
    ref,
    isInView: Boolean(prefersReducedMotion || isInView),
    prefersReducedMotion: Boolean(prefersReducedMotion),
  }
}
