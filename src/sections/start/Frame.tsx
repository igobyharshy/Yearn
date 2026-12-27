import { motion } from 'motion/react'
import { type ReactNode, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Back from '~icons/material-symbols/arrow-back-rounded'
import type { ShapeName } from '@/design/shapes'
import { springs } from '@/design/motion'
import { useReducedMotion } from '@/lib/platform'
import { cx, IconButton, Shape } from '@/ui'
import styles from './start.module.css'

const PAIRS: [ShapeName, ShapeName][] = [['clover', 'sunny'], ['gem', 'flower'], ['cookie', 'heart'], ['pebble', 'burst']]

/** Two shapes that keep finding new ways to fit. The backdrop to signing in and pairing. */
export function Art({ together = false, mine, theirs }: { together?: boolean; mine?: ShapeName; theirs?: ShapeName }) {
  const [i, setI] = useState(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced || (mine && theirs)) return
    const t = setInterval(() => document.visibilityState === 'visible' && setI((n) => n + 1), 2600)
    return () => clearInterval(t)
  }, [reduced, mine, theirs])
  const [a, b] = PAIRS[i % PAIRS.length]!
  const near = together ? 21 : 26 - (i % 2) * 5
  return (
    <div className={styles.art} aria-hidden>
      <motion.div className={styles.artYou} initial={false} animate={{ x: `${-near}%` }} transition={springs.spatialSlow}><Shape shape={mine ?? a} turn={i * 30} /></motion.div>
      <motion.div className={styles.artThem} initial={together ? { x: '90%' } : false} animate={{ x: `${near}%` }} transition={{ ...springs.spatialSlow, damping: 14 }}><Shape shape={theirs ?? b} turn={i * -30} /></motion.div>
    </div>
  )
}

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
