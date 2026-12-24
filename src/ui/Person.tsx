import type { ShapeName } from '@/design/shapes'
import type { Profile } from '@/lib/supabase'
import { cx } from './cx'
import styles from './Person.module.css'
import { Shape } from './Shape'

/** A person: their shape, their side's colour and their initial. `who` says whether this is you or your partner. */
export function Person({ profile, who, size = 40, className }: {
  profile: Pick<Profile, 'display_name' | 'shape'> | null; who: 'you' | 'them'; size?: number; className?: string
}) {
  return (
    <span className={cx(styles.person, styles[who], !profile && styles.empty, className)} style={{ width: size, height: size, fontSize: size * 0.42 }}
      role="img" aria-label={profile ? profile.display_name : 'Your partner, not here yet'}>
      <Shape shape={(profile?.shape as ShapeName) ?? 'circle'} className={styles.shape} />
      <span className={styles.initial} aria-hidden>{profile ? [...profile.display_name.trim()][0]?.toUpperCase() : ''}</span>
    </span>
  )
}

/** The two of you, overlapping. The mark of anything shared. */
export function Pair({ me, partner, size = 40 }: {
  me: Pick<Profile, 'display_name' | 'shape'>; partner: Pick<Profile, 'display_name' | 'shape'> | null; size?: number
}) {
  return (
    <span className={styles.pair} style={{ ['--size' as string]: `${size}px` }}>
      <Person profile={me} who="you" size={size} />
      <Person profile={partner} who="them" size={size} />
    </span>
  )
}
