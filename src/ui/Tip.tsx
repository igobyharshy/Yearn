import type { ReactElement } from 'react'
import { Tooltip, TooltipTrigger } from 'react-aria-components'
import styles from './Tip.module.css'

/** A plain tooltip for something that already has a label. `hint` is its keyboard shortcut. */
export function Tip({ text, hint, children, placement = 'bottom' }: {
  text: string; hint?: string; children: ReactElement; placement?: 'top' | 'bottom' | 'right' | 'left'
}) {
  return (
    <TooltipTrigger delay={500} closeDelay={80}>
      {children}
      <Tooltip className={styles.tip} offset={6} placement={placement}>{text}{hint && <kbd className={styles.key}>{hint}</kbd>}</Tooltip>
    </TooltipTrigger>
  )
}
