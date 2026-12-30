import type { ReactNode } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'
import Check from '~icons/material-symbols/check-rounded'
import { haptic } from '@/lib/haptics'
import styles from './Chips.module.css'
import { cx } from './cx'

type Option<T extends string> = { id: T; label: ReactNode; count?: number }

/** Filters for the list underneath. One is always on. */
export function Chips<T extends string>({ label, options, value, onChange, className }: {
  label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; className?: string
}) {
  return (
    <ToggleButtonGroup aria-label={label} selectionMode="single" disallowEmptySelection selectedKeys={[value]} className={cx(styles.chips, className)}
      onSelectionChange={(keys) => { haptic.select(); onChange([...keys][0] as T) }}>
      {options.map((o) => <Chip key={o.id} option={o} />)}
    </ToggleButtonGroup>
  )
}

/** Pick any number, such as how something felt. */
export function PickChips({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <ToggleButtonGroup aria-label={label} selectionMode="multiple" selectedKeys={value} className={cx(styles.chips, styles.wrap)}
      onSelectionChange={(keys) => { haptic.select(); onChange(options.filter((o) => keys.has(o))) }}>
      {options.map((o) => <Chip key={o} option={{ id: o, label: o }} />)}
    </ToggleButtonGroup>
  )
}

function Chip<T extends string>({ option: o }: { option: Option<T> }) {
  return (
    <ToggleButton id={o.id} className={styles.chip}>
      {({ isSelected }) => <>{isSelected && <Check />}{o.label}{!!o.count && <span className={styles.count}>{o.count}</span>}</>}
    </ToggleButton>
  )
}
