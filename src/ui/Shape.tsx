import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'
import { springs } from '@/design/motion'
import { morph, radii, type ShapeName, shapePath, toPath } from '@/design/shapes'
import { useReducedMotion } from '@/lib/platform'

/** One of Yearn's shapes. Changing `shape` morphs it on a spring. */
export function Shape({ shape, size, className, style, turn = 0 }: {
  shape: ShapeName; size?: number; className?: string; style?: CSSProperties; turn?: number
}) {
  const reduced = useReducedMotion()
  const progress = useMotionValue(1)
  const from = useRef(radii(shape))
  const to = useRef(radii(shape))
  const d = useTransform(progress, (t) => toPath(morph(from.current, to.current, t)))
  useEffect(() => {
    if (to.current === radii(shape)) return
    from.current = morph(from.current, to.current, progress.get())
    to.current = radii(shape)
    progress.set(reduced ? 1 : 0)
    if (!reduced) {
      const run = animate(progress, 1, springs.spatial)
      return () => run.stop()
    }
    progress.set(1.0001)
  }, [shape, reduced, progress])
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={{ overflow: 'visible', ...style }} aria-hidden>
      <motion.path d={d} fill="currentColor" animate={{ rotate: turn }} transition={springs.spatialSlow}
        style={{ transformOrigin: '50px 50px' }} />
    </svg>
  )
}

/** Clips anything, such as a photo, to a shape. */
export function ShapeMask({ shape, children, className }: { shape: ShapeName; children: ReactNode; className?: string }) {
  const id = `mask-${shape}`
  return (
    <div className={className} style={{ clipPath: `url(#${id})` }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <clipPath id={id} clipPathUnits="objectBoundingBox"><path d={shapePath(shape)} transform="scale(0.01)" /></clipPath>
      </svg>
      {children}
    </div>
  )
}
