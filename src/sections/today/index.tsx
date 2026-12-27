import { AnimatePresence, motion } from 'motion/react'
import type { ComponentType, SVGProps } from 'react'
import { useState } from 'react'
import { Link } from 'react-aria-components'
import Checkin from '~icons/material-symbols/favorite-outline-rounded'
import Go from '~icons/material-symbols/arrow-forward-rounded'
import Repair from '~icons/material-symbols/handshake-outline-rounded'
import Swap from '~icons/material-symbols/swap-horiz-rounded'
import Talk from '~icons/material-symbols/forum-outline-rounded'
import Task from '~icons/material-symbols/check-circle-outline-rounded'
import { enter } from '@/design/motion'
import { Exchange } from '@/exchange/Exchange'
import { fromIsoDate, longDate, useToday } from '@/lib/dates'
import { suggest, useExplore } from '@/lib/explore'
import { type NeedKind, useNeeds } from '@/lib/needs'
import { daysUntil, useDates } from '@/lib/plans'
import { useFrame } from '@/lib/platform'
import { useRepairCount } from '@/lib/repair'
import { useCouple } from '@/lib/space'
import { type InboxItem, useDaily, useStreak, useSwapDaily } from '@/lib/talk'
import { onThisDay, useMemories } from '@/lib/us'
import { packLine } from '@/sections/explore'
import { titleOf, whenLine } from '@/sections/plans/words'
import { useHero } from '@/shell/hero'
import { NudgeAsk } from '@/shell/NudgeAsk'
import { Page, Panes } from '@/shell/Page'
import { UpdateCard } from '@/shell/Update'
import { Button, ButtonLink, cx, Dialog, Empty, Photo, Problem, Skeleton, snack } from '@/ui'
import styles from './today.module.css'

export function Component() {
  const daily = useDaily()
  const day = useToday()
  const status = daily.item?.status
  const desktop = useFrame() === 'desktop'
  const { partner } = useCouple()
  return (
    <Page title="Today">
      <Panes
        main={
          <div className={styles.main}>
            <UpdateCard />
            {daily.item ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={daily.item.prompt_id} {...enter}>
                  <Exchange item={daily.item} hero top={<><p className={cx('label-l', styles.date)}>{longDate(fromIsoDate(day))}</p>{status === 'open' && <SwapButton item={daily.item} />}</>} />
                </motion.div>
              </AnimatePresence>
            ) : daily.error ? <Problem error={daily.error} retry={() => void daily.refetch()} />
              : daily.finished ? (
                <Empty title="You have answered every question in your topics" shape="sunny" action={<ButtonLink href="/settings/topics" look="tonal">Choose topics</ButtonLink>}>
                  Turn on another topic, or go back to a conversation you enjoyed.
                </Empty>
              ) : <Skeleton height={360} radius={28} />}
            {status === 'waiting' && partner && <NudgeAsk title={`Want to know when ${partner.display_name} answers?`} />}
            {(daily.finished || (status && !['open', 'your_turn'].includes(status))) && <More />}
            {desktop && <div className={cx(styles.side, styles.ahead)} data-board><Ahead /></div>}
          </div>
        }
        side={<Side />}
      />
    </Page>
  )
}

/** Today's question is done. One thing to go on with, for those who want to, and no pile of them. */
function More() {
  const { partner } = useCouple()
  const { data } = useExplore()
  const next = data && suggest(data.packs)
  if (!next) return null
  return (
    <Link href={`/explore/${next.pack.id}`} className={cx('tile', styles.more)} data-tone="them">
      <span><span className="body-m">{next.status === 'your_turn' ? 'Waiting for you in Explore' : 'If you feel like one more'}</span>
        <span className="title-l">{next.pack.title}</span>
        <span className="body-m">{packLine(next, partner?.display_name ?? 'your partner')}</span></span>
      <span className={styles.go}><Go /></span>
    </Link>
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

const ICONS: Record<NeedKind, ComponentType<SVGProps<SVGSVGElement>>> = { repair: Repair, talk: Talk, checkin: Checkin, task: Task }

function Needs() {
  const needs = useNeeds()
  const [all, setAll] = useState(false)
  if (!needs.length) return null
  return (
    <section className={cx('tile', styles.block, styles.wide)}>
      <h2 className="title-l">Waiting for you</h2>
      <ul className={styles.waiting}>
        {(all ? needs : needs.slice(0, 4)).map((n) => {
          const Icon = ICONS[n.kind]
          return (
            <li key={`${n.kind}-${n.id}`}>
              <Link href={n.href} className={styles.waitingItem}><span className={styles.icon}><Icon /></span><span className={styles.words}><span className="title-m">{n.title}</span><span className="body-m quiet">{n.note}</span></span></Link>
            </li>
          )
        })}
      </ul>
      {needs.length > 4 && <Button look="text" size="s" className={styles.start} onPress={() => setAll((v) => !v)}>{all ? 'Show less' : `Show ${needs.length - 4} more`}</Button>}
    </section>
  )
}

/** The next thing you are looking forward to, once it is close enough to look forward to. */
function Next() {
  const next = useDates().ahead[0]
  if (!next || daysUntil(next.date) > 60) return null
  const days = daysUntil(next.date)
  return (
    <Link href="/plans/dates" className={cx('tile', styles.next)} data-tone="you">
      {days > 0
        ? <span className={styles.count}><span className="number">{days}</span> <span className="title-m">{days === 1 ? 'day to go' : 'days to go'}</span></span>
        : <span className="headline-l">Today</span>}
      <span className={styles.words}><span className="title-m">{titleOf(next)}</span>
        <span className="body-m quiet">{whenLine(next)}</span></span>
    </Link>
  )
}

function Remember() {
  const day = useToday()
  const memory = onThisDay(useMemories().items, day)
  const hero = useHero(`/us/memory/${memory?.id}`)
  if (!memory) return null
  const years = Number(day.slice(0, 4)) - Number(memory.happened_on.slice(0, 4))
  return (
    <Link href={`/us/memory/${memory.id}`} className={cx('tile', styles.memory)} data-tone="them">
      {memory.media_path && <Photo path={memory.media_path} alt="" plain className={styles.memoryPhoto} style={hero} />}
      <span className={styles.words}><span className="body-m quiet">{years === 1 ? 'A year ago today' : `${years} years ago today`}</span>
        <span className="title-m">{memory.title}</span></span>
    </Link>
  )
}

/** Beside the question on a computer, below it on a phone. */
function Side() {
  const { partner } = useCouple()
  const desktop = useFrame() === 'desktop'
  return (
    <div className={styles.side} data-board>
      {!partner && (
        <section className={cx('tile', styles.block, styles.wide)} data-tone="them">
          <h2 className="title-l">It gets better with two</h2>
          <p className="body-m">Your answers wait here until your partner joins.</p>
          <ButtonLink href="/pair">Invite your partner</ButtonLink>
        </section>
      )}
      <Needs />
      {!desktop && <Ahead />}
      {partner && <RepairLink />}
    </div>
  )
}

/** What you look forward to, what you look back on, and how you are doing. */
function Ahead() {
  const { partner } = useCouple()
  return <><Next /><Remember />{partner && <Streak />}</>
}

/** A phone has no Repair in its bar, and an icon alone is easy to miss on the day you need it. */
function RepairLink() {
  const phone = useFrame() === 'phone'
  const waiting = useRepairCount()
  if (!phone || waiting) return null
  return <Link href="/repair" className={cx('tile', styles.repair, styles.wide)}><span className={styles.icon}><Repair /></span><span className={styles.words}><span className="title-m">Something between you?</span><span className="body-m quiet">Repair is a calm way through it</span></span></Link>
}

function Streak() {
  const day = useToday()
  const streak = useStreak().data
  if (!streak) return null
  const rest = streak.rest_day
  const state = (d: { day: string; done: boolean }) => (d.done ? 'you both showed up' : d.day === rest ? 'your day off' : d.day === day ? 'still open' : 'not both of you')
  return (
    <section className={cx('tile', styles.block, styles.wide)}>
      {streak.current
        ? <h2 className={styles.count}><span className="number">{streak.current}</span> <span className="title-m">{streak.current === 1 ? 'day in a row' : 'days in a row'}</span></h2>
        : <h2 className="title-l">The last 7 days</h2>}
      <ol className={styles.week}>
        {streak.week.map((d) => (
          <li key={d.day} data-done={d.done || undefined} data-today={d.day === day || undefined} data-rest={d.day === rest || undefined}>
            <span aria-hidden>{fromIsoDate(d.day).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
            <span className="visually-hidden">{fromIsoDate(d.day).toLocaleDateString(undefined, { weekday: 'long' })}: {state(d)}</span>
          </li>
        ))}
      </ol>
      <p className="body-m quiet">{!streak.week.some((d) => d.done) ? 'A day fills in when you have both answered.'
        : rest ? 'You have used this week\'s day off.' : 'You can miss a day every week and carry on from where you were.'}</p>
    </section>
  )
}
