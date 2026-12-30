import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-aria-components'
import { Route, Routes, useNavigate, useParams } from 'react-router'
import DoneAll from '~icons/material-symbols/done-all-rounded'
import Forward from '~icons/material-symbols/arrow-forward-rounded'
import Open from '~icons/material-symbols/forum-outline-rounded'
import Game from '~icons/material-symbols/playing-cards-outline-rounded'
import { Exchange } from '@/exchange/Exchange'
import { Duet } from '@/exchange/Meeting'
import { ago, today } from '@/lib/dates'
import { useFrame } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { SHELVES } from '@/lib/explore'
import { type Conversation, conversations, newWords, type Status, threadQuery, useInbox, useMarkRead, useSearchTalk, waitingForYou } from '@/lib/talk'
import { type Command, useCommands } from '@/shell/commands'
import { Page, Panes } from '@/shell/Page'
import { Button, ButtonLink, Chips, ContextMenu, cx, Empty, IconButton, Problem, SearchBox, Skeleton } from '@/ui'
import styles from './talk.module.css'

export function Component() {
  return (
    <Routes>
      <Route index element={<Talk />} />
      <Route path=":threadId" element={<Talk />} />
    </Routes>
  )
}

type Filter = 'all' | 'your_turn' | 'new' | 'waiting' | 'passed'
const PAGE = 40

function Talk() {
  const { threadId } = useParams()
  const { partner, couple } = useSpace()
  const inbox = useInbox()
  const markRead = useMarkRead()
  const navigate = useNavigate()
  const frame = useFrame()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [shown, setShown] = useState(PAGE)
  const found = useSearchTalk(search)
  const list = useRef<HTMLUListElement>(null)

  // Something nobody has answered is not a conversation yet, unless it is today's or you have begun it.
  const all = useMemo(() => conversations(inbox.items).filter((c) => c.status !== 'open' || c.done > 0 || c.items.some((i) => i.day === today())), [inbox.items])
  const count = (s: Status) => all.filter((c) => c.status === s).length
  const words = search.trim().toLocaleLowerCase()
  const rows = all.filter((c) => (filter === 'all' || c.status === filter)
    && (!words || c.title.toLocaleLowerCase().includes(words) || c.items.some((i) => i.body.toLocaleLowerCase().includes(words) || found.data?.has(i.thread_id))))
  const open = inbox.items.find((i) => i.thread_id === threadId)
  const anyNew = count('new') > 0
  const them = partner?.display_name ?? 'your partner'

  // Coming here from a link, or with J and K, the open conversation may be further down the list.
  useEffect(() => { list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }) }, [threadId, inbox.isPending])

  // The conversations either side are ready before you get to them.
  const client = useQueryClient()
  useEffect(() => {
    if (!threadId || !couple) return
    const at = rows.findIndex((r) => r.items.some((i) => i.thread_id === threadId))
    for (const r of [rows[at - 1], rows[at + 1]]) if (at >= 0 && r?.href.startsWith('/talk/')) void client.prefetchQuery(threadQuery(couple.id, r.id))
  }, [threadId, couple, rows.length, client])

  // J and K walk through the list without the mouse, as in a mail app.
  const position = useRef({ rows, threadId })
  position.current = { rows, threadId }
  useCommands(useMemo<Command[]>(() => {
    const step = (by: number) => () => {
      const { rows: all, threadId } = position.current
      const rows = all.filter((r) => r.href.startsWith('/talk/')) // a game is played in Explore
      const at = rows.findIndex((r) => r.items.some((i) => i.thread_id === threadId))
      const next = rows[at < 0 ? 0 : at + by]
      if (next) void navigate(next.href, { viewTransition: true })
    }
    return [
      { id: 'talk-next', label: 'Next conversation', keys: 'j', run: step(1) },
      { id: 'talk-previous', label: 'Previous conversation', keys: 'k', run: step(-1) },
      { id: 'talk-search', label: 'Search conversations', keys: '/', run: () => document.querySelector<HTMLInputElement>('#talk-search')?.focus() },
    ]
  }, [navigate]))

  const filters: { id: Filter; label: string; count?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'your_turn', label: 'Your turn', count: count('your_turn') },
    { id: 'new', label: 'New', count: count('new') },
    { id: 'waiting', label: `${partner?.display_name ?? 'Their'}${partner ? "'s" : ''} turn`, count: count('waiting') },
    { id: 'passed', label: 'Passed' },
  ]

  return (
    <Page title="Talk" back={threadId && frame !== 'desktop' ? '/talk' : undefined}
      actions={anyNew && (frame === 'desktop'
        ? <Button look="text" size="s" icon={<DoneAll />} onPress={() => markRead.mutate('all')}>Mark all as read</Button>
        : !threadId && <IconButton label="Mark all as read" onPress={() => markRead.mutate('all')}><DoneAll /></IconButton>)}>
      <Panes show={threadId ? 'main' : 'list'}
        list={
          inbox.isPending ? <div className={styles.browse}><Skeleton height={56} radius={28} /><Skeleton height={320} /></div>
            : inbox.error && !all.length ? <Problem error={inbox.error} retry={() => void inbox.refetch()} />
              : all.length === 0 ? <Empty title="No conversations yet" shape="cookie" action={<div className={styles.first}><ButtonLink href="/today" look="tonal">Today's question</ButtonLink><Starters /></div>}>Answer today's question and it will show up here. Or start with one of the sets below.</Empty> : (
                <div className={styles.browse}>
                  <Starters />
                  <div className={styles.finder}>
                    <SearchBox id="talk-search" label="Search what you said" value={search} onChange={(v) => { setSearch(v); setShown(PAGE) }} />
                    <Chips label="Show" options={filters} value={filter} onChange={(f) => { setFilter(f); setShown(PAGE) }} className={styles.filters} />
                  </div>
                  {rows.length === 0 ? <p className={cx('body-l quiet', styles.none)}>{none(filter, words, them)}</p> : (
                    <ul className={cx('sheet', styles.list)} ref={list}>
                      {rows.slice(0, shown).map((c) => <Row key={c.id} c={c} them={them} current={c.items.some((i) => i.thread_id === threadId)} snippet={words ? c.items.map((i) => found.data?.get(i.thread_id)).find(Boolean) : undefined} />)}
                    </ul>
                  )}
                  {rows.length > shown && <Button look="text" onPress={() => setShown((n) => n + PAGE)}>Show older</Button>}
                </div>
              )
        }
        main={open
          ? <div className={styles.main}><Exchange key={open.thread_id} item={open} />{open.status === 'waiting' && <NextUp waiting={waitingForYou(all)} />}</div>
          : threadId && inbox.isPending ? <div className={styles.main}><Skeleton height={320} radius={28} /></div>
            : threadId ? <Empty title="That conversation is not here any more" shape="clover" action={<ButtonLink href="/talk" look="tonal">All conversations</ButtonLink>} />
              : all.length > 0 && <Landing waiting={waitingForYou(all)} today={all.find((c) => c.status === 'open' && c.items.some((i) => i.day === today()))} />}
      />
    </Page>
  )
}

/** Something to talk about when nothing is waiting. */
const Starters = () => (
  <nav aria-label="Start something" className={styles.starters}>
    {SHELVES.map((s) => <Link key={s.id} href={`/explore/shelf/${s.slug}`} className={styles.starter}>{s.title}</Link>)}
  </nav>
)

/** You have done your part here. What is waiting for you elsewhere is one press away. */
function NextUp({ waiting: [next, ...more] }: { waiting: Conversation[] }) {
  if (!next) return null
  return (
    <Link href={next.href} className={cx('tile', styles.next)} data-tone="them">
      <span><span className="body-m">{more.length ? `Next of ${more.length + 1} waiting for you` : 'Waiting for you'}</span><span className="title-m">{next.title}</span></span>
      <Forward />
    </Link>
  )
}

/** On a computer, before anything is open. Nothing opens by itself, because opening is what marks it as read. */
function Landing({ waiting, today }: { waiting: Conversation[]; today?: Conversation }) {
  const first = waiting[0]
  if (!first) {
    return today
      ? <Empty title="Today's question is open" shape="sunny" action={<ButtonLink href="/today" size="l">Answer it</ButtonLink>}>“{today.title}”</Empty>
      : <Empty title="You are up to date" shape="clover">Pick a conversation to read it again, or press J and K to move through them.</Empty>
  }
  return (
    <Empty title={waiting.length === 1 ? 'One conversation is waiting for you' : `${waiting.length} conversations are waiting for you`} shape="clover"
      action={<ButtonLink href={first.href} size="l">{waiting.length === 1 ? 'Open it' : 'Start with the first'}</ButtonLink>}>
      “{first.title}”
    </Empty>
  )
}

const none = (filter: Filter, words: string, them: string) =>
  words ? 'Nothing you have both said matches that.'
    : { all: '', your_turn: 'Nothing is waiting for you.', new: 'You have seen everything.', waiting: `Nothing is waiting for ${them}.`, passed: 'Neither of you has passed on anything.' }[filter]

function line(c: Conversation, them: string): string {
  const game = c.items.length > 1
  switch (c.status) {
    case 'your_turn': return game && c.done ? `Your turn, ${c.items.length - c.done} left` : 'Your turn'
    case 'new': return newWords(c)
    case 'waiting': return `Waiting for ${them}`
    case 'passed': return 'Passed'
    case 'open': return c.done ? `${c.done} of ${c.items.length} done` : 'Not answered yet'
    default: return ''
  }
}

function Row({ c, them, current, snippet }: { c: Conversation; them: string; current: boolean; snippet?: string }) {
  const words = line(c, them)
  const markRead = useMarkRead()
  const navigate = useNavigate()
  const { me, partner } = useSpace()
  const seen = c.status === 'new' || c.status === 'caught_up'
  return (
    <li>
      <ContextMenu label={c.title} actions={[
        { id: 'open', label: 'Open', icon: <Open />, run: () => void navigate(c.href) },
        c.status === 'new' && { id: 'read', label: 'Mark as read', icon: <DoneAll />, run: () => c.items.filter((i) => i.unread > 0 || i.status === 'new').forEach((i) => markRead.mutate(i.thread_id)) },
      ]}>
      <Link href={c.href} className={cx(styles.row, c.status === 'your_turn' && styles.turn, c.status === 'new' && styles.fresh)} aria-current={current ? 'true' : undefined}>
        <Duet me={me} partner={partner} mine={seen || c.status === 'waiting'} theirs={seen || c.status === 'your_turn'} />
        <span className={styles.words}>
          <span className={cx('title-m', styles.title)}>{c.title}</span>
          {snippet && <span className={cx('body-m quiet', styles.snippet)}>{snippet}</span>}
          <span className="body-m">{words}{words && ' · '}{ago(c.at)}</span>
        </span>
        {c.game && <Game className={styles.game} aria-label="Game" />}
      </Link>
      </ContextMenu>
    </li>
  )
}
