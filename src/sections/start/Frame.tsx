import { motion } from 'motion/react'
import { type ReactNode, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Back from '~icons/material-symbols/arrow-back-rounded'
import type { FruitLook } from '@/design/fruits'
import { springs } from '@/design/motion'
import { useReducedMotion } from '@/lib/platform'
import { cx, Fruit, IconButton } from '@/ui'
import styles from './start.module.css'

const PAIRS: [FruitLook, FruitLook][] = [
  [{ fruit: 'peach', face: 'happy', color: 'peach' }, { fruit: 'blueberry', face: 'love', color: 'blue' }],
  [{ fruit: 'pear', face: 'wink', color: 'green' }, { fruit: 'strawberry', face: 'shy', color: 'pink' }],
  [{ fruit: 'lemon', face: 'cheeky', color: 'yellow' }, { fruit: 'melon', face: 'happy', color: 'lavender' }],
  [{ fruit: 'apple', face: 'love', color: 'pink' }, { fruit: 'orange', face: 'surprised', color: 'orange' }],
]

/** Two fruits that keep finding new ways to fit. The backdrop to signing in and pairing. */
export function Art({ together = false, mine, theirs }: { together?: boolean; mine?: FruitLook; theirs?: FruitLook }) {
  const [i, setI] = useState(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced || (mine && theirs)) return
    const t = setInterval(() => document.visibilityState === 'visible' && setI((n) => n + 1), 2600)
    return () => clearInterval(t)
  }, [reduced, mine, theirs])
  const [a, b] = PAIRS[i % PAIRS.length]!
  const near = together ? 40 : 46 // of one fruit, from the middle
  return (
    <div className={styles.art} aria-hidden>
      <motion.div className={styles.artYou} initial={false} animate={{ x: `${-near}%` }} transition={springs.spatialSlow}><Swap look={mine ?? a} /></motion.div>
      <motion.div className={styles.artThem} initial={together ? { x: '90%' } : false} animate={{ x: `${near}%` }} transition={{ ...springs.spatialSlow, damping: 14 }}><Swap look={theirs ?? b} /></motion.div>
    </div>
  )
}

/** The next fruit takes the place of the last one with a small pop. */
const Swap = ({ look }: { look: FruitLook }) => (
  <motion.div key={look.fruit} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ scale: springs.spatial, opacity: springs.effects }}><Fruit look={look} /></motion.div>
)

/**
 * Signing in and setting up. On a computer the art takes half the window; on a phone it sits above the form. `compact`
 * leaves it out on a phone, where a form and a keyboard need the room.
 */
export function Frame({ title, intro, back, art, compact, children, step, wide }: {
  title: string; intro?: ReactNode; back?: string; art?: ReactNode; compact?: boolean; children: ReactNode; step?: [number, number]; wide?: boolean
}) {
  const navigate = useNavigate()
  useEffect(() => { document.title = `${title} · Yearn` }, [title])
  return (
    <div className={cx(styles.frame, !art && styles.plain, compact && styles.compact)}>
      {art && <header className={styles.artPane} data-tone="deep"><p className={styles.wordmark}>Yearn</p>{art}</header>}
      <main className={styles.formPane} data-tiled>
        <div className={styles.topRow}>
          {back && <IconButton label="Back" onPress={() => navigate(back, { viewTransition: true })}><Back /></IconButton>}
          {step && (
            <div className={styles.steps} role="img" aria-label={`Step ${step[0]} of ${step[1]}`}>
              {Array.from({ length: step[1] }, (_, n) => <span key={n} data-on={n < step[0] || undefined} />)}
            </div>
          )}
        </div>
        <div className={cx(styles.form, wide && styles.formWide)}>
          <h1 className="display-s">{title}</h1>
          {intro && <div className="body-l quiet">{intro}</div>}
          {children}
        </div>
      </main>
    </div>
  )
}
