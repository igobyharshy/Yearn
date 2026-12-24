import type { Transition } from 'motion/react'

/**
 * Material 3 Expressive springs. Use `spatial*` for anything that moves, grows or changes shape, and `effects*` for
 * colour and opacity. Pick the speed by size: fast for a switch, default for a card, slow for a full pane.
 * The same curves exist in CSS as `--spring-spatial` with `--spring-spatial-ms`, and so on.
 */
const spring = (dampingRatio: number, stiffness: number): Transition => ({
  type: 'spring', stiffness, damping: 2 * dampingRatio * Math.sqrt(stiffness), mass: 1,
})

export const springs = {
  spatialFast: spring(0.6, 800),
  spatial: spring(0.8, 380),
  spatialSlow: spring(0.8, 200),
  effectsFast: spring(1, 3800),
  effects: spring(1, 1600),
  effectsSlow: spring(1, 800),
} as const

/** Something arriving in place: lists, cards, status changes. */
export const enter = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { y: springs.spatial, opacity: springs.effects },
} as const
