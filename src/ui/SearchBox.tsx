import { Input, SearchField } from 'react-aria-components'
import Close from '~icons/material-symbols/close-rounded'
import Search from '~icons/material-symbols/search-rounded'
import { IconButton } from './Button'
import styles from './SearchBox.module.css'
import { cx } from './cx'

export function SearchBox({ label, value, onChange, className, id }: { label: string; value: string; onChange: (v: string) => void; className?: string; id?: string }) {
  return (
    <SearchField aria-label={label} value={value} onChange={onChange} className={cx(styles.box, className)}>
      <Search aria-hidden />
      <Input id={id} placeholder={label} className={styles.input} enterKeyHint="search" />
      {value && <IconButton label="Clear search" onPress={() => onChange('')}><Close /></IconButton>}
    </SearchField>
  )
}
