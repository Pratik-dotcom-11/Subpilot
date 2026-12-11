import type { Transition } from 'framer-motion'

export const ANIMATION_TIMING = {
  micro: 0.18,
  button: 0.2,
  dropdown: 0.22,
  pop: 0.32,
  card: 0.46,
  page: 0.48,
  startup: 0.64,
  staggerStep: 0.075,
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
