import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button as Plain, Link } from 'react-aria-components'
import Back from '~icons/material-symbols/arrow-back-rounded'
import TalkIcon from '~icons/material-symbols/forum-outline-rounded'
import { springs } from '@/design/motion'
import { choiceLabel } from '@/exchange/Exchange'
import { Meeting } from '@/exchange/Meeting'
import { agree, type PackCard, type Picks, useMarkPackRead, useOpenPack, usePicks } from '@/lib/explore'
import { haptic } from '@/lib/haptics'
import { useFrame, useReducedMotion } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { type InboxItem, useAnswer } from '@/lib/talk'
import { type Command, useCommands } from '@/shell/commands'
import { HERO } from '@/shell/hero'
import { PageName } from '@/shell/Page'
import { Button, cx, IconButton, Pair, Person, Problem, Skeleton } from '@/ui'
import styles from './explore.module.css'
import { PackArt } from './PackArt'
import { PromptRow, usePromptOpener } from './PromptRow'

export function PackView({ card }: { card: PackCard }) {
  return card.pack.kind === 'game' || card.pack.kind === 'quiz' ? <Game card={card} /> : <Series card={card} />
}

function Head({ card, instead, children }: { card: PackCard; instead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className={cx('tile', styles.packHead, !!instead && styles.packMet)} data-tone="deep">
      {instead || <span className={styles.packArt} style={HERO}><PackArt pack={card.pack} /></span>}
      <div className={styles.packIntro}>
        <PageName className="display-s">{card.pack.title}</PageName>
        <p className="body-l quiet measure">{card.pack.description}</p>
        <p className="title-s quiet">{card.prompts.length} questions{card.prompts.every((p) => p.depth === 'deep') && ', and they go deeper'}</p>
        {children}
      </div>
    </header>
  )
}

/** A conversation is a list to dip into. A journey opens one step at a time. */
function Series({ card }: { card: PackCard }) {
  const { open, opening } = usePromptOpener()
  const { partner } = useSpace()
  const journey = card.pack.kind === 'journey'
  const byPrompt = new Map(card.items.map((i) => [i.prompt_id, i]))
  // What to do now: the first question I have not dealt with, as far as it is open.
  const next = card.prompts.find((p, i) => {
    const item = byPrompt.get(p.id)
    return (!journey || i <= card.both) && !(item?.i_answered || item?.i_passed)
  })
  const step = next ? card.prompts.indexOf(next) + 1 : 0
  const deep = card.prompts.every((p) => p.depth === 'deep')
  return (
    <>
      <Head card={card}>
        {next ? <Button size="l" busy={opening === next.id} onPress={() => open(next)} className={styles.start}>
          {journey ? (step === 1 ? 'Start day 1' : `Go on with day ${step}`) : card.done ? 'Next question' : 'Start with the first'}
        </Button>
          : journey && card.both < card.prompts.length
            ? <p className="title-m" role="status">Day {card.both + 1} is with {partner?.display_name ?? 'your partner'}. The next one opens after that.</p> : null}
      </Head>
      <ol className={cx('tile', styles.questions, journey && styles.path)}>
        {card.prompts.map((p, i) => (
          <PromptRow key={p.id} prompt={p} plain={deep} number={i + 1} item={byPrompt.get(p.id)} busy={opening === p.id} locked={journey && i > card.both} onOpen={() => open(p)} />
        ))}
      </ol>
    </>
  )
}

function Game({ card }: { card: PackCard }) {
  const { partner, me } = useSpace()
  const openPack = useOpenPack()
  const [playing, setPlaying] = useState(false)
  const n = card.prompts.length
  const opened = card.items.length === n
  const name = partner?.display_name ?? 'your partner'
  const mineDone = card.done === n
  const finished = card.both === n
  const start = () => {
    if (opened) return setPlaying(true)
    openPack.mutate(card.pack.id, { onSuccess: () => setPlaying(true) })
  }
  if (playing && opened) return <Play card={card} onClose={() => setPlaying(false)} />
  if (finished) return <Outcome card={card} />
  return (
    <>
      <Head card={card} instead={mineDone && <Meeting me={me} partner={partner} mine theirs={false} size={96} />}>
        {mineDone ? (
          <div className={styles.waiting}>
            <p className="title-l" role="status">{partner ? `Your picks are in. They open when ${name} has finished.` : 'Your picks are in. Your partner can play once they join.'}</p>
            <Button look="tonal" onPress={() => setPlaying(true)}>Change my picks</Button>
          </div>
        ) : (
          <>
            {card.theirs > 0 && <p className={cx('title-m', styles.turn)} role="status">{card.theirs === n ? `${name} has finished. Your picks open theirs.` : `${name} has started.`}</p>}
            <Button size="l" className={styles.start} busy={openPack.isPending} onPress={start}>{card.done ? `Go on, ${n - card.done} left` : 'Play'}</Button>
          </>
        )}
        {openPack.error && <p role="alert">{openPack.error.message}</p>}
      </Head>
      {mineDone && <MyPicks card={card} />}
    </>
  )
}

/** What I picked, to read again while my partner has not finished. */
function MyPicks({ card }: { card: PackCard }) {
  const { me, partner } = useSpace()
  const items = card.prompts.map((p) => card.items.find((i) => i.prompt_id === p.id)!)
  const picks = usePicks(card.pack.id, items.map((i) => i.thread_id), true).data
  if (!picks) return null
  return (
    <section className={cx('tile', styles.section)}>
      <h2 className="title-l">Your picks</h2>
      <ol className={styles.myPicks}>
        {items.map((i) => {
          const mine = picks[i.thread_id]?.mine
          return <li key={i.thread_id}><span className="body-l">{i.body}</span><span className="title-m">{mine ? choiceLabel(i, mine, { author: me.display_name, other: partner?.display_name ?? 'Your partner' }) : 'Passed'}</span></li>
        })}
      </ol>
    </section>
  )
}

/** One question at a time, full focus. A pick is saved at once, so leaving in the middle loses nothing. */
function Play({ card, onClose }: { card: PackCard; onClose: () => void }) {
  const { me, partner } = useSpace()
  const save = useAnswer()
  const reduced = useReducedMotion()
  const desktop = useFrame() === 'desktop'
  const items = useMemo(() => card.prompts.map((p) => card.items.find((i) => i.prompt_id === p.id)!), [card])
  const saved = usePicks(card.pack.id, items.map((i) => i.thread_id), true)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((i) => !(i.i_answered || i.i_passed))))
  const [way, setWay] = useState(1)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [at])

  const item = items[at]!
  const choice = picked[item.thread_id] ?? saved.data?.[item.thread_id]?.mine ?? null
  const locked = item.i_answered && item.partner_answered
  const theirName = partner?.display_name ?? 'Your partner'
  const options = item.kind === 'most_likely' ? [{ id: 'me', label: me.display_name }, { id: 'you', label: theirName }] : item.options

  const go = (to: number) => {
    clearTimeout(timer.current)
    if (to >= items.length) return onClose()
    if (to < 0) return
    setWay(to > at ? 1 : -1)
    setAt(to)
  }
  const pick = (id: string) => {
    if (locked) return go(at + 1)
    haptic.select()
    setPicked((p) => ({ ...p, [item.thread_id]: id }))
    save({ threadId: item.thread_id, promptId: item.prompt_id, choice: id })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => go(at + 1), reduced ? 350 : 420) // long enough to see what you chose
  }
  const all = [...options.map((o) => o.id), 'both', 'neither']
  const keys = useRef({ pick, all })
  keys.current = { pick, all }
  useCommands(useMemo<Command[]>(() => ['1', '2', '3', '4', '5', '6'].map((k, i) => ({
    id: `pick-${k}`, label: `Pick answer ${k}`, keys: k, run: () => { const id = keys.current.all[i]; if (id) keys.current.pick(id) },
  })), []))

  const isChoice = item.kind === 'choice'
  return (
    <div className={styles.play}>
      <div className={styles.playTop}>
        <IconButton label="Previous question" isDisabled={at === 0} onPress={() => go(at - 1)}><Back /></IconButton>
        <div className={styles.progress} role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={at + 1}>
          {items.map((i, n) => <i key={i.thread_id} data-on={n <= at || undefined} />)}
        </div>
        <Button look="text" size="s" onPress={onClose}>Finish later</Button>
      </div>
      <AnimatePresence mode="wait" initial={false} custom={way}>
        <motion.div key={item.thread_id} className={styles.card} initial={{ opacity: 0, x: 48 * way }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -48 * way }}
          transition={{ x: springs.spatialFast, opacity: springs.effects }}>
          <h2 ref={heading} tabIndex={-1} data-tone="deep" className={cx('tile display-s', styles.playQuestion)}>{item.body}</h2>
          <div className={cx(isChoice ? styles.answers : styles.halves, item.kind === 'most_likely' && styles.people)} role="group" aria-label="Your answer">
            {options.map((o, i) => (
              <Plain key={o.id} className={styles.half} aria-pressed={choice === o.id} data-chosen={choice === o.id || undefined} data-side={i % 2 ? 'b' : 'a'} onPress={() => pick(o.id)}>
                {item.kind === 'most_likely' && <Person profile={o.id === 'me' ? me : partner} who={o.id === 'me' ? 'you' : 'them'} size={88} />}
                <span className={isChoice ? 'body-l' : 'headline-s'}>{o.label}</span>
                {desktop && <kbd>{i + 1}</kbd>}
              </Plain>
            ))}
          </div>
          <div className={styles.fair}>
            {[{ id: 'both', label: isChoice ? 'More than one' : 'Both' }, { id: 'neither', label: isChoice ? 'None of these' : 'Neither' }].map((o, i) => (
              <Button key={o.id} look={choice === o.id ? 'filled' : 'tonal'} aria-pressed={choice === o.id} onPress={() => pick(o.id)}
                trailing={desktop && <kbd className={styles.key}>{options.length + i + 1}</kbd>}>{o.label}</Button>
            ))}
          </div>
          {locked && <p className="body-m quiet">You have both picked here, so this one stays as it is.</p>}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Outcome({ card }: { card: PackCard }) {
  const { me, partner } = useSpace()
  const { mutate: markRead } = useMarkPackRead()
  const items = card.prompts.map((p) => card.items.find((i) => i.prompt_id === p.id)!)
  const picks = usePicks(card.pack.id, items.map((i) => i.thread_id), true)
  const unread = card.items.some((i) => i.unread > 0)
  const id = card.pack.id
  useEffect(() => { if (unread && document.visibilityState === 'visible') markRead(id) }, [unread, id, markRead])
  if (!picks.data) return picks.error ? <Problem error={picks.error} retry={() => void picks.refetch()} /> : <Skeleton height={360} radius={28} />
  const alike = (i: InboxItem) => agree(i.kind, picks.data[i.thread_id] ?? { mine: null, theirs: null })
  const same = items.filter(alike).length
  const played = items.filter((i) => i.i_answered && i.partner_answered).length
  return (
    <>
      <header className={cx('tile', styles.outcome)} data-tone="deep">
        <Meeting me={me} partner={partner} mine theirs />
        <h2 className="display-s">{same === played ? 'You said the same every time' : same === 0 ? 'Not one the same' : `You said the same ${same} times`}</h2>
        <p className="body-l quiet">{card.pack.title}, {items.length} questions. The ones where you differ come first: they make the better stories.</p>
      </header>
      <ul className={styles.outcomes}>
        {[...items].sort((a, b) => Number(alike(a)) - Number(alike(b))).map((i) => <OutcomeRow key={i.thread_id} item={i} picks={picks.data[i.thread_id] ?? { mine: null, theirs: null }} />)}
      </ul>
    </>
  )
}

function OutcomeRow({ item, picks }: { item: InboxItem; picks: Picks }) {
  const { me, partner } = useSpace()
  const theirs = partner?.display_name ?? 'Your partner'
  const mine = picks.mine ? choiceLabel(item, picks.mine, { author: me.display_name, other: theirs }) : 'Passed'
  const other = picks.theirs ? choiceLabel(item, picks.theirs, { author: theirs, other: me.display_name }) : 'Passed'
  const same = agree(item.kind, picks)
  return (
    <li>
      <Link href={`/explore/question/${item.thread_id}`} className={cx('tile', styles.outcomeRow)}>
        <span className="body-l">{item.body}</span>
        {same ? (
          <span className={styles.samePick}><Pair me={me} partner={partner} size={28} /><span className="title-m">{mine}</span></span>
        ) : (
          <span className={styles.twoPicks}>
            <span><Person profile={me} who="you" size={28} /><span className="title-m">{mine}</span></span>
            <span><Person profile={partner} who="them" size={28} /><span className="title-m">{other}</span></span>
          </span>
        )}
        <span className={cx('label-l', styles.talkGo)}><TalkIcon />{item.message_count ? `${item.message_count} ${item.message_count === 1 ? 'message' : 'messages'}` : 'Talk about it'}</span>
      </Link>
    </li>
  )
}
