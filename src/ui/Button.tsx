import type { ReactNode } from 'react'
import { Button as AriaButton, type ButtonProps as AriaButtonProps, Link as AriaLink, type LinkProps } from 'react-aria-components'
import { haptic } from '@/lib/haptics'
import styles from './Button.module.css'
import { cx } from './cx'
import { Loading } from './Loading'
import { Tip } from './Tip'

type Look = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'them'
type Size = 's' | 'm' | 'l'
interface Shared { look?: Look; size?: Size; icon?: ReactNode; trailing?: ReactNode; wide?: boolean; children: ReactNode }

/**
 * Material 3 Expressive button: round at rest, squarer while pressed. One `filled` button per screen, for the main action.
 * `busy` keeps its width and shows progress.
 */
export function Button({ look = 'filled', size = 'm', icon, trailing, wide, busy, children, className, onPressStart, isDisabled, ...props }:
  Shared & Omit<AriaButtonProps, 'children' | 'className'> & { busy?: boolean; className?: string }) {
  return (
    <AriaButton {...props} isDisabled={isDisabled} isPending={busy} className={cx(styles.button, styles[look], styles[size], wide && styles.wide, className)}
      onPressStart={(e) => { haptic.tap(); onPressStart?.(e) }}>
      <span className={cx(styles.label, busy && styles.hidden)}>{icon}{children}{trailing}</span>
      {busy && <span className={styles.busy}><Loading size={24} label="Working" /></span>}
    </AriaButton>
  )
}

/** Looks like a button, goes somewhere. */
export function ButtonLink({ look = 'filled', size = 'm', icon, trailing, wide, children, className, ...props }:
  Shared & Omit<LinkProps, 'children' | 'className'> & { className?: string }) {
  return (
    <AriaLink {...props} className={cx(styles.button, styles[look], styles[size], wide && styles.wide, className)}>
      <span className={styles.label}>{icon}{children}{trailing}</span>
    </AriaLink>
  )
}

/** A button that is only an icon. `label` is required: it is the tooltip and what a screen reader says. */
export function IconButton({ label, look = 'plain', selected, hint, children, className, onPressStart, ...props }:
  Omit<AriaButtonProps, 'children' | 'className'> & {
    label: string; look?: 'plain' | 'tonal' | 'filled'; selected?: boolean; hint?: string; children: ReactNode; className?: string
  }) {
  return (
    <Tip text={label} hint={hint}>
      <AriaButton {...props} aria-label={label} aria-pressed={selected}
        className={cx(styles.icon, styles[`icon-${look}`], selected && styles.selected, className)}
        onPressStart={(e) => { haptic.tap(); onPressStart?.(e) }}>
        {children}
      </AriaButton>
    </Tip>
  )
}
