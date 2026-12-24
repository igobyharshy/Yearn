import { useState } from 'react'
import { Autocomplete, Dialog, Input, Menu, MenuItem, Modal, ModalOverlay, SearchField, Text, useFilter } from 'react-aria-components'
import Search from '~icons/material-symbols/search-rounded'
import { isMac } from '@/lib/platform'
import { useRegisteredCommands } from './commands'
import styles from './Palette.module.css'

export const prettyKeys = (keys: string) =>
  keys.split('+').map((k) => (k === 'mod' ? (isMac ? '⌘' : 'Ctrl') : k === 'alt' ? (isMac ? '⌥' : 'Alt') : k.toUpperCase())).join(isMac ? '' : ' + ')

/** Ctrl K: go anywhere, do anything, without the mouse. */
export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const commands = useRegisteredCommands()
  const [query, setQuery] = useState('')
  const { contains } = useFilter({ sensitivity: 'base' })
  return (
    <ModalOverlay isOpen={open} onOpenChange={(v) => { if (!v) { onClose(); setQuery('') } }} isDismissable className={styles.scrim}>
      <Modal className={styles.modal}>
        <Dialog aria-label="Search or jump to" className={styles.dialog}>
          <Autocomplete inputValue={query} onInputChange={setQuery} filter={contains}>
            <SearchField aria-label="Search or jump to" autoFocus className={styles.search}>
              <Search aria-hidden />
              <Input placeholder="Search or jump to" className={styles.input} />
            </SearchField>
            <Menu className={styles.list} items={commands.filter((c) => c.id !== 'palette')}
              renderEmptyState={() => <p className={styles.none}>Nothing matches “{query}”.</p>}
              onAction={(id) => { onClose(); setQuery(''); commands.find((c) => c.id === id)?.run() }}>
              {(c) => (
                <MenuItem id={c.id} textValue={`${c.label} ${c.about ?? ''}`} className={styles.item}>
                  <Text slot="label" className="title-s">{c.label}</Text>
                  {c.about && <Text slot="description" className="body-m quiet">{c.about}</Text>}
                  {c.keys && <kbd className={styles.keys}>{prettyKeys(c.keys)}</kbd>}
                </MenuItem>
              )}
            </Menu>
          </Autocomplete>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
