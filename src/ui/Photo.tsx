import { type CSSProperties, useState } from 'react'
import { Button as Plain, Dialog, Modal, ModalOverlay } from 'react-aria-components'
import Close from '~icons/material-symbols/close-rounded'
import { useFile } from '@/lib/files'
import { Button, IconButton } from './Button'
import { cx } from './cx'
import styles from './Photo.module.css'

/** A photo that belongs to an answer or a memory. Press it to see all of it. */
export function Photo({ path, alt, className, plain, style }: { path: string; alt: string; className?: string; plain?: boolean; style?: CSSProperties }) {
  const { url, error, refetch } = useFile(path)
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(!!url) // already on this device: nothing to fade in
  if (error) return <div className={cx(styles.frame, styles.failed, className)}><p className="body-m">{navigator.onLine ? 'This photo did not load.' : 'This photo needs a connection.'}</p><Button look="text" size="s" onPress={() => void refetch()}>Try again</Button></div>
  const image = url && <img src={url} alt={alt} className={styles.image} data-loaded={loaded || undefined} onLoad={() => setLoaded(true)} decoding={loaded ? 'sync' : 'async'} />
  if (plain) return <div className={cx(styles.frame, className)} style={style} data-loading={!loaded || undefined}>{image}</div>
  return (
    <>
      <Plain className={cx(styles.frame, styles.press, className)} style={style} data-loading={!loaded || undefined} aria-label={`Open ${alt}`} isDisabled={!url} onPress={() => setOpen(true)}>{image}</Plain>
      <ModalOverlay isOpen={open} onOpenChange={setOpen} isDismissable className={styles.scrim}>
        <Modal className={styles.modal}>
          <Dialog aria-label={alt} className={styles.viewer}>
            {url && <img src={url} alt={alt} />}
            <IconButton label="Close" look="tonal" className={styles.close} onPress={() => setOpen(false)}><Close /></IconButton>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  )
}
