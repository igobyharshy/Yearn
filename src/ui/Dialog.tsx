import { type ReactNode, useEffect, useRef } from 'react'
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { useFrame } from '@/lib/platform'
import { cx } from './cx'
import styles from './Dialog.module.css'

/**
 * A question that needs an answer now. A dialog on a computer, a bottom sheet on a phone.
 * Prefer doing things in place: use this to confirm, to share, or to pick from a short list.
 */
export function Dialog({ open, onClose, wide, ...now }: {
  open: boolean; onClose: () => void; title: string; icon?: ReactNode; children?: ReactNode; actions?: ReactNode; wide?: boolean
}) {
  const sheet = useFrame() === 'phone'
  // Callers often clear what the dialog was about as they close it. While it slides away it keeps saying what it said.
  const last = useRef(now)
  useEffect(() => { if (open) last.current = now })
  const { title, icon, children, actions } = open ? now : last.current
  return (
    <ModalOverlay isOpen={open} onOpenChange={(v) => !v && onClose()} isDismissable className={cx(styles.scrim, sheet && styles.bottom)}>
      <Modal className={cx(styles.panel, sheet ? styles.sheet : styles.dialog, wide && styles.wide)} data-tiled>
        <AriaDialog className={styles.body}>
          {sheet && <div className={styles.handle} aria-hidden />}
          {icon && <div className={styles.icon}>{icon}</div>}
          <Heading slot="title" className="headline-s">{title}</Heading>
          {children && <div className={styles.content}>{children}</div>}
          {actions && <div className={styles.actions}>{actions}</div>}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  )
}
