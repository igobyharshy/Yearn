import type { ReactNode } from 'react'
import Down from '~icons/material-symbols/keyboard-arrow-down-rounded'
import { cx } from './cx'
import styles from './Fold.module.css'

/** Something worth having at hand but not on show. `quiet` leaves out the surface, for use inside other things. */
export function Fold({ label, note, quiet, className, children }: { label: string; note?: string; quiet?: boolean; className?: string; children: ReactNode }) {
  return (
    <details className={cx(styles.fold, quiet && styles.quiet, className)}>
      <summary><span className={quiet ? 'label-l' : 'title-m'}>{label}</span>{note && <span className="body-m quiet">{note}</span>}<Down /></summary>
      <div className={styles.inside}>{children}</div>
    </details>
  )
}
