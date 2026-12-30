import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { springs } from '@/design/motion'
import { Meeting } from '@/exchange/Meeting'
import { useReducedMotion } from '@/lib/platform'
import { cx } from '@/ui'
import styles from './start.module.css'

/** Nobody has answered, one has, both have. It plays through once and rests on the end, which is the point of it. */
const BEATS = [900, 1500, 1300]

/** How Yearn works, shown rather than told: neither answer opens until there are two. */
export function Demo() {
  const reduced = useReducedMotion()
  const [beat, setBeat] = useState(0)
  const at = reduced ? 3 : beat
  useEffect(() => {
    const wait = BEATS[beat]
    if (reduced || wait === undefined) return
    const t = setTimeout(() => setBeat((b) => b + 1), wait)
    return () => clearTimeout(t)
  }, [beat, reduced])
  const answer = (on: boolean, delay = 0) => ({
    initial: false as const,
    animate: { opacity: on ? 1 : 0, y: on ? 0 : 24, scale: on ? 1 : 0.94 },
    transition: { default: { ...springs.spatial, delay }, opacity: { ...springs.effects, delay } },
  })
  return (
    <div className={styles.demo} role="img" aria-label="An example. The question is: What do you want more of this winter? One of you answers, then the other, and both answers open together.">
      <Meeting me={{ fruit: 'peach', face: 'happy', fruit_color: 'peach' }} partner={{ fruit: 'blueberry', face: 'love', fruit_color: 'blue' }} mine={at >= 1} theirs={at >= 2} size={112} />
      <p className={cx('headline-l', styles.demoQuestion)}>What do you want more of this winter?</p>
      <div className={styles.demoAnswers}>
        <motion.p className={cx('body-l', styles.demoYou)} {...answer(at >= 1)}>Slow Sundays. No plans before noon.</motion.p>
        <motion.p className={cx('body-l', styles.demoThem)} {...answer(at >= 3, 0.05)}>You, reading to me while I cook.</motion.p>
      </div>
    </div>
  )
}
