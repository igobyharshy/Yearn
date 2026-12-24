import { type MouseEvent, type ReactNode, useRef, useState } from 'react'
import { Popover } from 'react-aria-components'
import { type MenuAction, MenuList } from './Menu'
import styles from './Menu.module.css'

/**
 * What a right-click on a computer offers for the thing inside. It only repeats what buttons on the screen already do, so
 * nobody without a mouse misses anything.
 */
export function ContextMenu({ label, actions, children }: { label: string; actions: (MenuAction | false | null | undefined)[]; children: ReactNode }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const items = actions.filter((a): a is MenuAction => !!a)
  const open = (e: MouseEvent) => {
    // Selected words keep the browser's own menu, for copying.
    if (!items.length || !matchMedia('(pointer: fine)').matches || getSelection()?.toString()) return
    e.preventDefault()
    e.stopPropagation()
    setAt({ x: e.clientX, y: e.clientY })
  }
  return (
    <div className={styles.context} onContextMenu={open}>
      {children}
      {at && (
        <>
          <span ref={anchor} className={styles.anchor} style={{ left: at.x, top: at.y }} />
          <Popover isOpen onOpenChange={(v) => { if (!v) setAt(null) }} triggerRef={anchor} placement="bottom start" offset={2} className={styles.popover!}>
            <MenuList label={label} items={items} onDone={() => setAt(null)} />
          </Popover>
        </>
      )}
    </div>
  )
}
