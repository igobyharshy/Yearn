import type { ReactNode } from 'react'
import { shapePath, type ShapeName } from '@/design/shapes'
import { toYearnError } from '@/lib/supabase'
import { Button } from './Button'
import styles from './State.module.css'

/** Nothing here yet: say what will be here and how to start it. A dashed shape is one that is still to come, as it is above a question. */
export function Empty({ title, children, action, shape = 'pebble' }: { title: string; children?: ReactNode; action?: ReactNode; shape?: ShapeName }) {
  return (
    <div className={styles.state} data-state>
      <svg viewBox="0 0 160 100" width={160} height={100} className={styles.shape} aria-hidden>
        <path d={shapePath(shape)} transform="translate(0 0)" /><path d={shapePath(shape)} transform="translate(60 0) rotate(20 50 50)" />
      </svg>
      <h2 className="title-l">{title}</h2>
      {children && <div className="body-l quiet measure">{children}</div>}
      {action}
    </div>
  )
}

/** It did not load. Says why, and offers another try. */
export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const e = toYearnError(error)
  const offline = e.code === 'offline'
  return (
    <div className={styles.state} data-state role="alert">
      <h2 className="title-l">{offline ? 'You are offline' : 'This did not load'}</h2>
      <p className="body-l quiet measure">{offline ? 'This has not been opened on this device before, so it needs a connection.' : e.message}</p>
      {retry && <Button look="tonal" onPress={retry}>Try again</Button>}
    </div>
  )
}

/** Holds the shape of what is coming, so nothing jumps when it arrives. */
export function Skeleton({ height = 96, width, radius = 16 }: { height?: number | string; width?: number | string; radius?: number }) {
  return <div className={styles.skeleton} style={{ height, width, borderRadius: radius }} aria-hidden />
}
