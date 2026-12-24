import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-aria-components'
import Swap from '~icons/material-symbols/swap-horiz-rounded'
import { enter } from '@/design/motion'
import { Exchange } from '@/exchange/Exchange'
import { fromIsoDate, longDate, today } from '@/lib/dates'
import { useCouple } from '@/lib/space'
import { type InboxItem, useDaily, useInbox, useStreak, useSwapDaily } from '@/lib/talk'
import { Page, Panes } from '@/shell/Page'
import { Button, ButtonLink, Dialog, Empty, Problem, Skeleton, snack } from '@/ui'
import styles from './today.module.css'

export function Component() {
  const daily = useDaily()
  return (
    <Page title="Today" actions={daily.item?.status === 'open' && <SwapButton item={daily.item} />}>
      <Panes
        main={
          <div className={styles.main}>
            <p className="title-s quiet">{longDate(fromIsoDate(today()))}</p>
            {daily.item ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={daily.item.prompt_id} {...enter}><Exchange item={daily.item} /></motion.div>
              </AnimatePresence>
            ) : daily.error ? <Problem error={daily.error} retry={() => void daily.refetch()} />
              : daily.finished ? (
                <Empty title="You have answered every question in your topics" shape="sunny" action={<ButtonLink href="/settings" look="tonal">Choose topics</ButtonLink>}>
                  Turn on another topic, or go back to a conversation you enjoyed.
                </Empty>
              ) : <Skeleton height={360} radius={28} />}
          </div>
        }
        side={<Side />}
      />
    </Page>
  )
}

function SwapButton({ item }: { item: InboxItem }) {
  const [open, setOpen] = useState(false)
  const swap = useSwapDaily()
  const reasons = [
    { id: 'not_us', label: 'It does not fit us' },
    { id: 'too_personal', label: 'Too personal right now' },
    { id: 'answered_before', label: 'We have talked about this before' },
    { id: 'too_shallow', label: 'Too shallow' },
    { id: 'not_now', label: 'Just not today' },
  ]
  return (
    <>
      <Button look="text" size="s" icon={<Swap />} onPress={() => setOpen(true)} busy={swap.isPending}>Swap question</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Swap today's question">
        <p>You both get a new one. What was off about it?</p>
        <div className={styles.reasons}>
          {reasons.map((r) => (
            <Button key={r.id} look="tonal" wide onPress={() => {
              setOpen(false)
              swap.mutate({ threadId: item.thread_id, reason: r.id }, { onError: (e) => snack(e.message) })
            }}>{r.label}</Button>
          ))}
        </div>
      </Dialog>
    </>
  )
}

function Side() {
  const { partner } = useCouple()
  const streak = useStreak().data
  const waiting = useInbox().items.filter((i) => i.status === 'your_turn' || i.status === 'new').filter((i) => i.day !== today()).slice(0, 4)
  return (
    <div className={styles.side}>
      {!partner && (
        <section className={styles.invite}>
          <h2 className="title-m">It gets better with two</h2>
          <p className="body-m">Your answers wait here until your partner joins.</p>
          <ButtonLink href="/pair" look="them">Invite your partner</ButtonLink>
        </section>
      )}
      {partner && streak && (
        <section className={styles.block}>
          <h2 className="title-m">{streak.current > 0 ? `${streak.current} ${streak.current === 1 ? 'day' : 'days'} together` : 'Your days together'}</h2>
          <ol className={styles.week}>
            {streak.week.map((d) => (
              <li key={d.day} data-done={d.done || undefined} data-today={d.day === today() || undefined}>
                <span aria-hidden>{fromIsoDate(d.day).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
                <span className="visually-hidden">{fromIsoDate(d.day).toLocaleDateString(undefined, { weekday: 'long' })}: {d.done ? 'you both showed up' : 'not yet'}</span>
              </li>
            ))}
          </ol>
          <p className="body-m quiet">{streak.rest_available ? 'One missed day this week will not break it.' : 'You used your rest day this week.'}</p>
        </section>
      )}
      {waiting.length > 0 && (
        <section className={styles.block}>
          <h2 className="title-m">Waiting for you</h2>
          <ul className={styles.waiting}>
            {waiting.map((i) => (
              <li key={i.thread_id}>
                <Link href={`/talk/${i.thread_id}`} className={styles.waitingItem}>
                  <span className="body-l">{i.body}</span>
                  <span className="label-m">{i.status === 'your_turn' ? 'Your turn' : i.unread === 1 ? '1 new' : `${i.unread} new`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
