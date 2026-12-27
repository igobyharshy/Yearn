import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { springs } from '@/design/motion'
import { morph, radii, type ShapeName, toPath } from '@/design/shapes'
import { haptic } from '@/lib/haptics'
import { useReducedMotion } from '@/lib/platform'
import type { Profile } from '@/lib/supabase'
import styles from './Meeting.module.css'

/**
 * Yearn's signature. Two shapes stand apart until both people have answered, then slide together and overlap.
 * Each fills with its person's colour once they have answered, so whose turn it is reads at a glance. The words
 * beside it always say the same thing.
 */
export function Meeting({ me, partner, mine, theirs, size = 72 }: {
  me: Pick<Profile, 'shape'>; partner: Pick<Profile, 'shape'> | null; mine: boolean; theirs: boolean; size?: number
}) {
  const together = mine && theirs
  const reduced = useReducedMotion()
  const near = useMotionValue(together ? 1 : 0)
  const wasTogether = useRef(together)
  const [met, setMet] = useState(false)
  const mineR = radii(me.shape as ShapeName)
  const theirsR = radii((partner?.shape as ShapeName) ?? 'circle')
  const round = radii('circle')

  // Passing through a circle on the way in makes the two shapes feel soft as they meet.
  const softness = useTransform(near, (n) => Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, n)))) * 0.7)
  const leftPath = useTransform(softness, (s) => toPath(morph(mineR, round, s)))
  const rightPath = useTransform(softness, (s) => toPath(morph(theirsR, round, s)))
  const leftX = useTransform(near, [0, 1], [0, size * 0.03])
  const rightX = useTransform(near, [0, 1], [size * 1.2, size * 0.7])
  const turn = useTransform(near, [0, 1], [0, 20])
  const turnBack = useTransform(near, [0, 1], [0, -20])

  useEffect(() => {
    const target = together ? 1 : 0
    if (near.get() === target) return
    if (together && !wasTogether.current) haptic.success()
    wasTogether.current = together
    if (reduced) return near.set(target)
    if (!together) setMet(false)
    const run = animate(near, target, { ...springs.spatialSlow, damping: 16, onUpdate: (n) => { if (together && n >= 1) setMet(true) } })
    return () => run.stop()
  }, [together, reduced, near])

  const ring = (x: number, turn: number) => ({
    initial: { x, rotate: turn, scale: 1, opacity: 0.9 }, animate: { x, rotate: turn, scale: 1.45, opacity: 0 },
    transition: springs.ripple,
  })
  return (
    <div className={styles.meeting} style={{ height: size, width: size * 2.2 }} aria-hidden>
      {met && (
        <>
          <motion.svg viewBox="0 0 100 100" width={size} height={size} className={styles.ringYou} {...ring(size * 0.03, 20)}><path d={toPath(mineR)} /></motion.svg>
          <motion.svg viewBox="0 0 100 100" width={size} height={size} className={styles.ringThem} {...ring(size * 0.7, -20)}><path d={toPath(theirsR)} /></motion.svg>
        </>
      )}
      <motion.svg viewBox="0 0 100 100" width={size} height={size} className={styles.you} data-on={mine || undefined} style={{ x: leftX, rotate: turn }}>
        <motion.path d={leftPath} />
      </motion.svg>
      <motion.svg viewBox="0 0 100 100" width={size} height={size} className={styles.them} data-on={theirs || undefined} style={{ x: rightX, rotate: turnBack }}>
        <motion.path d={rightPath} />
      </motion.svg>
    </div>
  )
}

/** The same two shapes in small, for a list: filled for whoever has answered, an outline for whoever has not. */
export function Duet({ me, partner, mine, theirs, size = 22 }: Parameters<typeof Meeting>[0]) {
  const shapes = [{ who: 'you', shape: me.shape, on: mine }, { who: 'them', shape: partner?.shape ?? 'circle', on: theirs }] as const
  return (
    <span className={styles.duet} aria-hidden>
      {shapes.map(({ who, shape, on }) => (
        <svg key={who} viewBox="-4 -4 108 108" width={size} height={size} className={styles[who]} data-on={on || undefined}><path d={toPath(radii(shape as ShapeName))} /></svg>
      ))}
    </span>
  )
}
