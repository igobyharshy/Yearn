import { Link } from 'react-aria-components'
import { Route, Routes, useParams } from 'react-router'
import DoneAll from '~icons/material-symbols/done-all-rounded'
import { Exchange } from '@/exchange/Exchange'
import { ago, today } from '@/lib/dates'
import { useFrame } from '@/lib/platform'
import { type Status, useInbox, useMarkRead } from '@/lib/talk'
import { Page, Panes } from '@/shell/Page'
import { cx, Empty, IconButton, Problem, Skeleton } from '@/ui'
import styles from './talk.module.css'

/**
 * A working first version: one list, one status per row, and the conversation beside it. The Talk thread builds the
 * full section on top (filters, search, photos, voice, reactions): see docs/BUILD-PLAN.md.
 */
export function Component() {
  return (
    <Routes>
      <Route index element={<Talk />} />
      <Route path=":threadId" element={<Talk />} />
    </Routes>
  )
}

const WORDS: Partial<Record<Status, string>> = { your_turn: 'Your turn', new: 'New', waiting: 'Waiting for them', passed: 'Passed' }

function Talk() {
  const { threadId } = useParams()
  const inbox = useInbox()
  const markRead = useMarkRead()
  const frame = useFrame()
  const items = inbox.items.filter((i) => i.status !== 'open' || i.day === today() || i.thread_id === threadId)
  const open = items.find((i) => i.thread_id === threadId)
  const anyNew = items.some((i) => i.status === 'new')
  return (
    <Page title="Talk" back={threadId && frame !== 'desktop' ? '/talk' : undefined}
      actions={(!threadId || frame === 'desktop') && <IconButton label="Mark all as read" isDisabled={!anyNew} onPress={() => markRead.mutate('all')}><DoneAll /></IconButton>}>
      <Panes show={threadId ? 'main' : 'list'}
        list={
          inbox.isPending ? <Skeleton height={240} /> : inbox.error && !items.length ? <Problem error={inbox.error} retry={() => void inbox.refetch()} />
            : items.length === 0 ? <Empty title="No conversations yet" shape="cookie">Answer today's question and it will show up here.</Empty> : (
              <ul className={styles.list}>
                {items.map((i) => (
                  <li key={i.thread_id}>
                    <Link href={`/talk/${i.thread_id}`} className={cx(styles.row, i.status === 'your_turn' && styles.turn, i.status === 'new' && styles.fresh)} aria-current={i.thread_id === threadId ? 'true' : undefined}>
                      <span className="body-l">{i.body}</span>
                      <span className="label-m">{WORDS[i.status]}{WORDS[i.status] && ' · '}{ago(i.last_activity_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
        }
        main={open
          ? <div className={styles.main}><Exchange key={open.thread_id} item={open} /></div>
          : <Empty title={threadId ? 'That conversation is not here any more' : 'Pick a conversation'} shape="clover" />}
      />
    </Page>
  )
}
