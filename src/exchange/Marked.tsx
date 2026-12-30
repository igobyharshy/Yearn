import Check from '~icons/material-symbols/check-rounded'
import { type Picked, pickLabels } from '@/lib/picks'
import type { InboxItem } from '@/lib/talk'
import { cx } from '@/ui'
import styles from './Exchange.module.css'

/** What somebody picked, to read. Several picks are a list, each with its tick. */
export function Marked({ item, picked, author, other, className = 'title-m' }: {
  item: Pick<InboxItem, 'kind' | 'options'>; picked: Picked | null | undefined; author: string; other: string; className?: string
}) {
  const labels = pickLabels(item, picked, { author, other })
  if (labels.length < 2) return labels.length ? <span className={className}>{labels[0]}</span> : null
  return <ul className={cx(styles.marked, className)}>{labels.map((l) => <li key={l}><Check /><span>{l}</span></li>)}</ul>
}
