import { fruitOf, type HasFruit } from '@/design/fruits'
import type { Profile } from '@/lib/supabase'
import { cx } from './cx'
import { Fruit } from './Fruit'
import styles from './Person.module.css'

type Who = Pick<Profile, 'display_name'> & HasFruit

/** A person, as the fruit they chose. Before your partner is here, the outline of one that is still to come. */
export function Person({ profile, size = 40, className }: { profile: Who | null; size?: number; className?: string }) {
  return (
    <span className={cx(styles.person, className)} style={{ width: size, height: size }} role="img" aria-label={profile ? profile.display_name : 'Your partner, not here yet'}>
      {profile ? <Fruit look={fruitOf(profile)} size={size} />
        : <svg viewBox="0 0 100 100" width={size} height={size} className={styles.empty}><circle cx="50" cy="56" r="38" /></svg>}
    </span>
  )
}

/** The two of you, side by side. The mark of anything shared. */
export function Pair({ me, partner, size = 40 }: { me: Who; partner: Who | null; size?: number }) {
  return (
    <span className={styles.pair} style={{ ['--size' as string]: `${size}px` }}>
      <Person profile={me} size={size} />
      <Person profile={partner} size={size} />
    </span>
  )
}
