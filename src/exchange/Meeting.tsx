import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { springs } from '@/design/motion'
import { BODIES, fruitOf, type FruitLook, type HasFruit, hexOf, placeOf } from '@/design/fruits'
import { haptic } from '@/lib/haptics'
import { useReducedMotion } from '@/lib/platform'
import { Fruit, FruitDrawing } from '@/ui/Fruit'
import styles from './Meeting.module.css'

/**
 * Yearn's signature. Two fruits stand apart until both people have answered, then slide together until they touch. Each is a
 * dashed outline until its person has answered, so whose turn it is reads at a glance. The words beside it always say
 * the same thing.
 */
export function Meeting({ me, partner, mine, theirs, size = 72 }: {
  me: HasFruit; partner: HasFruit | null; mine: boolean; theirs: boolean; size?: number
}) {
  const together = mine && theirs
  const reduced = useReducedMotion()
  const near = useMotionValue(together ? 1 : 0)
  const wasTogether = useRef(together)
  const [met, setMet] = useState(false)
  const my = fruitOf(me)
  const their = partner && fruitOf(partner)

  // They stand on one line. Once together they lean towards each other.
  const leftX = useTransform(near, [0, 1], [0, size * 0.18])
  const rightX = useTransform(near, [0, 1], [size * 1.2, size * 1.02])
  const turn = useTransform(near, [0, 1], [0, 7])
  const turnBack = useTransform(near, [0, 1], [0, -7])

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
  const box = { viewBox: '0 0 100 100', width: size, height: size }
  return (
    <div className={styles.meeting} style={{ height: size, width: size * 2.2 }} aria-hidden>
      {met && their && (
        <>
          <motion.svg {...box} className={styles.ring} {...ring(size * 0.18, 7)}><Ring look={my} /></motion.svg>
          <motion.svg {...box} className={styles.ring} {...ring(size * 1.02, -7)}><Ring look={their} /></motion.svg>
        </>
      )}
      <motion.svg {...box} data-on={mine || undefined} style={{ x: leftX, rotate: turn }}><Answered look={my} /></motion.svg>
      <motion.svg {...box} data-on={theirs || undefined} style={{ x: rightX, rotate: turnBack }}><Answered look={their} /></motion.svg>
    </div>
  )
}

const Ring = ({ look }: { look: FruitLook }) => <path d={BODIES[look.fruit].d} transform={placeOf(look.fruit)} stroke={hexOf(look.color)} />

/** The outline of someone's fruit, and the fruit itself over it once they have answered. */
function Answered({ look }: { look: FruitLook | null }) {
  if (!look) return <circle cx="50" cy="56" r="38" className={styles.outline} />
  return (
    <>
      <path d={BODIES[look.fruit].d} transform={placeOf(look.fruit)} className={styles.outline} />
      <g className={styles.fruit}><FruitDrawing look={look} /></g>
    </>
  )
}

/** The same two in small, for a list: the fruit of whoever has answered, an outline for whoever has not. */
export function Duet({ me, partner, mine, theirs, size = 24 }: Parameters<typeof Meeting>[0]) {
  const people = [{ who: 'you', look: fruitOf(me), on: mine }, { who: 'them', look: partner && fruitOf(partner), on: theirs }]
  return (
    <span className={styles.duet} aria-hidden>
      {people.map(({ who, look, on }) => (on && look ? <Fruit key={who} look={look} size={size} />
        : <svg key={who} viewBox="0 0 100 100" width={size} height={size}><Answered look={look} /></svg>))}
    </span>
  )
}
