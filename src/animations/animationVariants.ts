import type { Variants } from 'framer-motion'
import { ANIMATION_EASING, ANIMATION_TIMING } from './animationConfig'

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const fadeDown: Variants = {
  hidden: { opacity: 0, y: -14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const fadeLeft: Variants = {
  hidden: { opacity: 0, x: -18 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const fadeRight: Variants = {
  hidden: { opacity: 0, x: 18 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const fadeScale: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.pop, ease: ANIMATION_EASING.easeOut },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 6,
    transition: { duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeExit },
  },
}

export const popOut: Variants = {
  initial: { opacity: 1, scale: 1, y: 0 },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -6,
    transition: { duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeExit },
  },
}

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: ANIMATION_TIMING.staggerStep,
      delayChildren: 0.04,
    },
  },
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.card, ease: ANIMATION_EASING.easeOut },
  },
}

export const modalEnter: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.pop, ease: ANIMATION_EASING.easeOut },
  },
}

export const modalExit: Variants = {
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 8,
    transition: { duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeExit },
  },
}

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.995 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: ANIMATION_TIMING.page, ease: ANIMATION_EASING.easeOut },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeExit },
  },
}

export const cardHover = {
  rest: { y: 0, scale: 1 },
  hover: {
    y: -2,
    transition: { duration: ANIMATION_TIMING.button, ease: ANIMATION_EASING.easeOut },
  },
} as const

export const dropdownEnter: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: -4 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: ANIMATION_TIMING.dropdown, ease: ANIMATION_EASING.easeOut },
  },
}

export const dropdownExit: Variants = {
  exit: {
    opacity: 0,
    scale: 0.97,
    y: -4,
    transition: { duration: ANIMATION_TIMING.micro, ease: ANIMATION_EASING.easeExit },
  },
}

export const startupShell: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: ANIMATION_TIMING.startup, ease: ANIMATION_EASING.easeOut },
  },
}

export const startupLogo: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: ANIMATION_TIMING.page, ease: ANIMATION_EASING.easeOut },
  },
}

export const MOTION_VARIANT_MAP = {
  fadeIn,
  fadeUp,
  fadeDown,
  fadeLeft,
  fadeRight,
  fadeScale,
  popIn,
  staggerItem,
} as const

export type MotionVariantName = keyof typeof MOTION_VARIANT_MAP
