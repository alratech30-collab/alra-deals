import type { Transition, Variants } from 'motion/react'

// Custom curves. No linear or ease-in-out anywhere in the app.
export const easeFluid: [number, number, number, number] = [0.32, 0.72, 0, 1]
export const easeOutExpo: [number, number, number, number] = [0.16, 1, 0.3, 1]

export const springSoft: Transition = {
  type: 'spring',
  stiffness: 220,
  damping: 30,
  mass: 0.9,
}

export const springSnappy: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
}

/** Scroll-entry reveal: translate-y + blur + opacity, staggered by parent. */
export const revealItem: Variants = {
  hidden: { opacity: 0, y: 12, filter: 'blur(4px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.35, ease: easeOutExpo },
  },
}

export const revealContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.04, delayChildren: 0.02 },
  },
}

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: easeOutExpo } },
}

export const viewportOnce = { once: true, margin: '0px 0px -8% 0px' }
