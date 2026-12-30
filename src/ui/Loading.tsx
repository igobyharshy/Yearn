import { animate, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect } from 'react'
import { springs } from '@/design/motion'
import { morph, radii, type ShapeName, toPath } from '@/design/shapes'
import { useReducedMotion } from '@/lib/platform'

const ROUTE: ShapeName[] = ['cookie', 'gem', 'clover', 'sunny', 'pebble', 'flower']

/** Material 3 Expressive loading indicator: one shape turning into the next. For waits of a moment; use a skeleton for a page. */
export function Loading({ size = 48, label = 'Loading' }: { size?: number; label?: string }) {
  const reduced = useReducedMotion()
  const step = useMotionValue(0)
  const d = useTransform(step, (s) => {
    const i = Math.floor(s)
    return toPath(morph(radii(ROUTE[i % ROUTE.length]!), radii(ROUTE[(i + 1) % ROUTE.length]!), s - i), 46)
  })
  const rotate = useTransform(step, (s) => s * 70)
  useEffect(() => {
    if (reduced) return
    let stopped = false
    let current: { stop(): void } | undefined
    void (async () => {
      for (let i = 1; !stopped; i++) {
        const run = animate(step, i, { ...springs.spatialSlow, damping: 22 })
        current = run
        await run
      }
    })()
    return () => { stopped = true; current?.stop() }
  }, [reduced, step])
  return (
    <span role="progressbar" aria-label={label} style={{ display: 'inline-block', width: size, height: size }}>
      <motion.svg viewBox="0 0 100 100" width={size} height={size} style={{ rotate }}>
        <motion.path d={d} fill="currentColor" />
      </motion.svg>
    </span>
  )
}
