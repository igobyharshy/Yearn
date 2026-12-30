import type { ReactNode } from 'react'
import { useSpace } from '@/lib/space'
import { toYearnError } from '@/lib/supabase'
import { Button } from './Button'
import { Pair } from './Person'
import styles from './State.module.css'

/** Nothing here yet: say what will be here and how to start it. The two of you are there already. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  const { me, partner } = useSpace()
  return (
    <div className={styles.state} data-state>
      <span className={styles.pair} aria-hidden><Pair me={me} partner={partner} size={80} /></span>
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
