import type { ReactNode } from 'react'
import { Radio, RadioGroup, type RadioGroupProps, Switch as AriaSwitch, type SwitchProps } from 'react-aria-components'
import Check from '~icons/material-symbols/check-rounded'
import { haptic } from '@/lib/haptics'
import styles from './Choice.module.css'
import { cx } from './cx'

/** Pick one. `segments` for two to four short words side by side, `cards` for answers people read. */
export function Choice<T extends string>({ label, hideLabel, options, look = 'segments', value, onChange, className, ...props }:
  Omit<RadioGroupProps, 'children' | 'onChange' | 'value' | 'className'> & {
    label: string; hideLabel?: boolean; look?: 'segments' | 'cards'; className?: string
    options: { id: T; label: ReactNode; note?: string }[]; value: T | null; onChange: (v: T) => void
  }) {
  return (
    <RadioGroup {...props} aria-label={label} value={value} onChange={(v) => { haptic.select(); onChange(v as T) }} className={cx(styles.group, className)}
      orientation={look === 'segments' ? 'horizontal' : 'vertical'}>
      {!hideLabel && <span className={cx('title-s', styles.groupLabel)} aria-hidden>{label}</span>}
      <div className={styles[look]}>
        {options.map((o) => (
          <Radio key={o.id} value={o.id} className={styles.option!}>
            {({ isSelected }) => (
              <>
                <span className={styles.tick} data-on={isSelected || undefined}><Check /></span>
                <span className={styles.optionText}>{o.label}{o.note && <span className="body-s quiet">{o.note}</span>}</span>
              </>
            )}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  )
}

export function Switch({ label, note, className, onChange, ...props }: Omit<SwitchProps, 'children' | 'className'> & { label: string; note?: ReactNode; className?: string }) {
  return (
    <AriaSwitch {...props} onChange={(v) => { haptic.select(); onChange?.(v) }} className={cx(styles.switchRow, className)}>
      <span className={styles.switchText}><span className="body-l">{label}</span>{note && <span className="body-m quiet">{note}</span>}</span>
      <span className={styles.track} aria-hidden><span className={styles.thumb}><Check /></span></span>
    </AriaSwitch>
  )
}
