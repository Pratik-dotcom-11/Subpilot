import type { Transition } from 'framer-motion'

export const ANIMATION_TIMING = {
  micro: 0.26,
  button: 0.28,
  dropdown: 0.32,
  pop: 0.42,
  card: 0.62,
  page: 0.68,
  startup: 0.85,
  staggerStep: 0.11,
} as const

export const ANIMATION_EASING = {
  easeOut: [0.16, 1, 0.3, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
  easeExit: [0.4, 0, 1, 1] as const,
}

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
  mass: 1,
}

export const SPRING_TOGGLE: Transition = {
  type: 'spring',
  stiffness: 280,
  damping: 26,
}

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.12,
} as const
