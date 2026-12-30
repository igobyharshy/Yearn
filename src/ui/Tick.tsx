import { Checkbox } from 'react-aria-components'
import Check from '~icons/material-symbols/check-rounded'
import type { ShapeName } from '@/design/shapes'
import { haptic } from '@/lib/haptics'
import { cx } from './cx'
import { Shape } from './Shape'
import styles from './Tick.module.css'

/** Done or not. The empty circle turns into `shape` when it is ticked. */
export function Tick({ label, on, onChange, shape = 'cookie', className }: { label: string; on: boolean; onChange: (on: boolean) => void; shape?: ShapeName; className?: string }) {
  return (
    <Checkbox aria-label={label} isSelected={on} onChange={(v) => { if (v) haptic.success(); else haptic.tap(); onChange(v) }} className={cx(styles.tick, className)}>
      <Shape shape={on ? shape : 'circle'} size={28} turn={on ? 40 : 0} className={styles.shape} />
      <Check className={styles.mark} />
    </Checkbox>
  )
}
