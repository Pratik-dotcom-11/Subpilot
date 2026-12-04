import type { Transition } from 'framer-motion'

export const ANIMATION_TIMING = {
  micro: 0.16,
  button: 0.18,
  dropdown: 0.2,
  pop: 0.26,
  card: 0.36,
  page: 0.42,
  startup: 0.55,
  staggerStep: 0.065,
} as const

export const ANIMATION_EASING = {
  easeOut: [0.16, 1, 0.3, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
  easeExit: [0.4, 0, 1, 1] as const,
}

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.8,
}

export const SPRING_TOGGLE: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 28,
}

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.12,
} as const
