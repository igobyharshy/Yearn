import type { ReactNode } from 'react'
import { Menu as AriaMenu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import More from '~icons/material-symbols/more-vert'
import { IconButton } from './Button'
import { cx } from './cx'
import styles from './Menu.module.css'

export interface MenuAction { id: string; label: string; icon?: ReactNode; danger?: boolean; run: () => void }

/** Less common actions for one thing, behind a button. `label` says what the actions are for. */
export function Menu({ label, actions, icon }: { label: string; actions: (MenuAction | false | null | undefined)[]; icon?: ReactNode }) {
  const items = actions.filter((a): a is MenuAction => !!a)
  if (!items.length) return null
  return (
    <MenuTrigger>
      <IconButton label={label}>{icon ?? <More />}</IconButton>
      <Popover className={styles.popover} placement="bottom end" offset={4}>
        <AriaMenu className={styles.menu} aria-label={label} onAction={(id) => items.find((i) => i.id === id)?.run()}>
          {items.map((i) => (
            <MenuItem key={i.id} id={i.id} textValue={i.label} className={cx(styles.item, i.danger && styles.danger)}>{i.icon}{i.label}</MenuItem>
          ))}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  )
}
