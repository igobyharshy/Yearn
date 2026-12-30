import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button as Plain, Link } from 'react-aria-components'
import Back from '~icons/material-symbols/arrow-back-rounded'
import Check from '~icons/material-symbols/check-rounded'
import TalkIcon from '~icons/material-symbols/forum-outline-rounded'
import { springs } from '@/design/motion'
import { Marked } from '@/exchange/Marked'
import { Meeting } from '@/exchange/Meeting'
import { type PackCard, useMarkPackRead, useOpenPack, usePackAnswers } from '@/lib/explore'
import { haptic } from '@/lib/haptics'
import { agree, overlap, pickedIds, takesSeveral, toggle, toPicked } from '@/lib/picks'
import { useFrame, useReducedMotion } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { type BothSaid, draftKey, type InboxItem, type Said, useAnswer } from '@/lib/talk'
import { type Command, useCommands } from '@/shell/commands'
import { HERO } from '@/shell/hero'
import { PageName } from '@/shell/Page'
import { Button, cx, Field, IconButton, Pair, Person, Problem, Skeleton } from '@/ui'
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
      {!next && <ReadBack card={card} />}
      <ol className={cx('tile', styles.questions, journey && styles.path)}>
        {card.prompts.map((p, i) => (
          <PromptRow key={p.id} prompt={p} plain={deep} number={i + 1} item={byPrompt.get(p.id)} busy={opening === p.id} locked={journey && i > card.both} onOpen={() => open(p)} />
        ))}
      </ol>
      {next && <ReadBack card={card} />}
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
  const { data, error, refetch } = usePackAnswers(card)
  if (!data) return error ? <Problem error={error} retry={() => void refetch()} /> : null
  return (
    <section className={cx('tile', styles.section)}>
      <h2 className="title-l">Your picks</h2>
      <ol className={styles.myPicks}>
        {inOrder(card).map((i) => {
          const mine = data[i.thread_id]?.mine
          return (
            <li key={i.thread_id}>
              <span className="body-l">{i.body}</span>
              {mine?.choice ? <Words item={i} said={mine} author={me.display_name} other={partner?.display_name ?? 'Your partner'} /> : mine?.passed && <span className="title-m">Passed</span>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** The questions of a pack that are open, first to last. */
const inOrder = (card: PackCard) => card.prompts.flatMap((p) => card.items.find((i) => i.prompt_id === p.id) ?? [])

/** Everything the two of you have said in a conversation or a journey, on one page. */
function ReadBack({ card }: { card: PackCard }) {
  const { me, partner } = useSpace()
  const { data, error, refetch } = usePackAnswers(card)
  const name = partner?.display_name ?? 'Your partner'
  const items = inOrder(card).filter((i) => i.i_answered)
  if (!items.length) return null
  if (!data) return error ? <Problem error={error} retry={() => void refetch()} /> : <Skeleton height={200} radius={28} />
  return (
    <section className={styles.section}>
      <header><h2 className="title-l">What you said</h2><p className="body-m quiet">Every answer so far, to read again. Open one to talk about it.</p></header>
      <ul className={styles.outcomes}>
        {items.map((i) => (
          <li key={i.thread_id}>
            <Link href={`/explore/question/${i.thread_id}`} className={cx('tile', styles.outcomeRow)}>
              <span className="title-m">{i.body}</span>
              <span className={styles.said}><Person profile={me} size={28} /><Words item={i} said={data[i.thread_id]?.mine} author={me.display_name} other={name} /></span>
              <span className={styles.said}><Person profile={partner} size={28} />
                {data[i.thread_id]?.theirs ? <Words item={i} said={data[i.thread_id]?.theirs} author={name} other={me.display_name} /> : <span className="body-l quiet">Opens when {partner?.display_name ?? 'your partner'} has answered.</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Words({ item, said, author, other }: { item: InboxItem; said: Said | null | undefined; author: string; other: string }) {
  if (!said) return null
  if (said.passed) return <span className="body-l">Passed</span>
  return (
    <span className={styles.words}>
      <Marked item={item} picked={said} author={author} other={other} />
      {said.body && <span className={cx('body-l', styles.excerpt)}>{said.body}</span>}
      {said.media_kind && <span className="label-l quiet">{said.media_kind === 'photo' ? 'With a photo' : 'With a recording'}</span>}
    </span>
  )
}

/**
 * One question at a time, full focus. One or the other is saved with the tap and moves on by itself. Where several can be
 * right you tick them, and they are saved when you leave the question, whichever way you leave it. Sets on a shelf also
 * have room to say why, so they wait for Next as well.
 */
function Play({ card, onClose }: { card: PackCard; onClose: () => void }) {
  const { me, partner } = useSpace()
  const save = useAnswer()
  const reduced = useReducedMotion()
  const desktop = useFrame() === 'desktop'
  const items = useMemo(() => inOrder(card), [card])
  const saved = usePackAnswers(card)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((i) => !(i.i_answered || i.i_passed))))
  const [way, setWay] = useState(1)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [at])

  const item = items[at]!
  const several = takesSeveral(item)
  const roomy = !!card.pack.shelf
  const waits = several || roomy
  const ids = picked[item.thread_id] ?? pickedIds(item, saved.data?.[item.thread_id]?.mine)
  const chosen = (id: string) => ids.includes(id) || (ids[0] === 'both' && id !== 'neither')
  const locked = item.i_answered && item.partner_answered
  const theirName = partner?.display_name ?? 'Your partner'
  const options = several ? [...item.options, { id: 'neither', label: 'None of these' }]
    : item.kind === 'most_likely' ? [{ id: 'me', label: me.display_name }, { id: 'you', label: theirName }] : item.options

  // What you say about it. Kept on this device while you write, like any other draft.
  const [said, setSaid] = useState<Record<string, string>>({})
  const whyKey = (i: InboxItem) => `${draftKey(i.thread_id)}.why`
  const whyOf = (i: InboxItem) => said[i.thread_id] ?? localStorage.getItem(whyKey(i)) ?? saved.data?.[i.thread_id]?.mine?.body ?? ''
  const why = whyOf(item)

  // Picks and words that are not saved yet.
  const ticked = useRef<{ item: InboxItem; ids: string[]; why?: string } | null>(null)
  const keep = useRef(() => {})
  keep.current = () => {
    const now = ticked.current
    ticked.current = null
    if (now?.ids.length) {
      save({ threadId: now.item.thread_id, promptId: now.item.prompt_id, ...toPicked(now.item, now.ids), body: now.why?.trim() || null })
      localStorage.removeItem(whyKey(now.item))
    }
    else if (now) setPicked((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== now.item.thread_id))) // nothing ticked: what was saved before stands
  }
  useEffect(() => () => keep.current(), [])

  const go = (to: number) => {
    clearTimeout(timer.current)
    if (to < 0) return
    keep.current()
    if (to >= items.length) return onClose()
    setWay(to > at ? 1 : -1)
    setAt(to)
  }
  const pick = (id: string) => {
    if (locked) return waits ? undefined : go(at + 1)
    haptic.select()
    const next = several ? toggle(ids, id) : [id]
    setPicked((p) => ({ ...p, [item.thread_id]: next }))
    if (waits) {
      ticked.current = { item, ids: next, why }
      return
    }
    save({ threadId: item.thread_id, promptId: item.prompt_id, choice: id })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => go(at + 1), reduced ? 350 : 420) // long enough to see what you chose
  }
  const write = (words: string) => {
    setSaid((s) => ({ ...s, [item.thread_id]: words }))
    localStorage.setItem(whyKey(item), words)
    ticked.current = { item, ids, why: words }
  }
  const all = [...options.map((o) => o.id), ...(several ? [] : ['both', 'neither'])]
  const keys = useRef({ pick, all })
  keys.current = { pick, all }
  useCommands(useMemo<Command[]>(() => ['1', '2', '3', '4', '5', '6', '7', '8'].map((k, i) => ({
    id: `pick-${k}`, label: `Pick answer ${k}`, keys: k, run: () => { const id = keys.current.all[i]; if (id) keys.current.pick(id) },
  })), []))

  const canGo = locked || ids.length > 0
  return (
    <div className={styles.play}>
      <div className={styles.playTop}>
        <IconButton label="Previous question" isDisabled={at === 0} onPress={() => go(at - 1)}><Back /></IconButton>
        <div className={styles.progress} role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={at + 1}>
          {items.map((i, n) => <i key={i.thread_id} data-on={n <= at || undefined} />)}
        </div>
        <Button look="text" size="s" onPress={() => { keep.current(); onClose() }}>Finish later</Button>
      </div>
      <AnimatePresence mode="wait" initial={false} custom={way}>
        <motion.div key={item.thread_id} className={styles.card} initial={{ opacity: 0, x: 48 * way }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -48 * way }}
          transition={{ x: springs.spatialFast, opacity: springs.effects }}>
          <h2 ref={heading} tabIndex={-1} data-tone="deep" className={cx('tile', item.body.length > 110 ? 'title-l' : 'display-s', styles.playQuestion, item.body.length > 110 && styles.story)}
            onKeyDown={(e) => { if (waits && canGo && e.key === 'Enter') go(at + 1) }}>{item.body}</h2>
          {several && !locked && <p className={cx('body-m quiet', styles.hint)}>Pick as many as you like.</p>}
          <div className={cx(several ? styles.answers : styles.halves, roomy && styles.short, item.kind === 'most_likely' && styles.people)} role="group" aria-label="Your answer">
            {options.map((o, i) => (
              <Plain key={o.id} className={styles.half} aria-pressed={chosen(o.id)} data-chosen={chosen(o.id) || undefined} data-side={i % 2 ? 'b' : 'a'} isDisabled={waits && locked} onPress={() => pick(o.id)}>
                {item.kind === 'most_likely' && <Person profile={o.id === 'me' ? me : partner} size={88} />}
                {several && <span className={styles.box}><Check /></span>}
                <span className={several ? 'body-l' : 'headline-s'}>{o.label}</span>
                {desktop && <kbd>{i + 1}</kbd>}
              </Plain>
            ))}
          </div>
          {!several && (
            <div className={styles.fair}>
              {[{ id: 'both', label: 'Both' }, { id: 'neither', label: 'Neither' }].map((o, i) => (
                <Button key={o.id} look={ids[0] === o.id ? 'filled' : 'tonal'} isDisabled={waits && locked} aria-pressed={ids[0] === o.id} onPress={() => pick(o.id)}
                  trailing={desktop && <kbd className={styles.key}>{options.length + i + 1}</kbd>}>{o.label}</Button>
              ))}
            </div>
          )}
          {roomy && !locked && ids.length > 0 && <Field label="Say why, if you like" multiline rows={2} value={why} onChange={write} maxLength={4000} />}
          {waits && <Button size="l" className={styles.onward} isDisabled={!canGo} onPress={() => go(at + 1)}>{at === items.length - 1 ? 'Done' : 'Next'}</Button>}
          {locked && <p className="body-m quiet">You have both picked here, so this one stays as it is.</p>}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)

function Outcome({ card }: { card: PackCard }) {
  const { me, partner } = useSpace()
  const { mutate: markRead } = useMarkPackRead()
  const items = inOrder(card)
  const picks = usePackAnswers(card)
  const unread = card.items.some((i) => i.unread > 0)
  const id = card.pack.id
  useEffect(() => { if (unread && document.visibilityState === 'visible') markRead(id) }, [unread, id, markRead])
  if (!picks.data) return picks.error ? <Problem error={picks.error} retry={() => void picks.refetch()} /> : <Skeleton height={360} radius={28} />
  const alike = (i: InboxItem) => agree(i.kind, picks.data![i.thread_id]?.mine, picks.data![i.thread_id]?.theirs)
  const same = items.filter(alike).length
  const near = items.filter((i) => overlap(i.kind, picks.data![i.thread_id]?.mine, picks.data![i.thread_id]?.theirs)).length
  // The inbox can know that you have both answered a moment before the answers are here.
  const here = items.every((i) => !(i.i_answered && i.partner_answered) || (picks.data![i.thread_id]?.mine && picks.data![i.thread_id]?.theirs))
  const played = items.filter((i) => i.i_answered && i.partner_answered).length
  return (
    <>
      <header className={cx('tile', styles.outcome)} data-tone="deep">
        <Meeting me={me} partner={partner} mine theirs />
        <h2 className="display-s">{!here ? 'You have both finished' : same === played ? 'You said the same every time' : same > 0 ? `You said the same ${times(same)}` : near > 0 ? `You had a pick in common ${times(near)}` : 'Not one the same'}</h2>
        <p className="body-l quiet">{card.pack.title}, {items.length} questions. The ones where you differ come first: they make the better stories.</p>
      </header>
      <ul className={styles.outcomes}>
        {[...items].sort((a, b) => Number(alike(a)) - Number(alike(b))).map((i) => <OutcomeRow key={i.thread_id} item={i} picks={picks.data![i.thread_id] ?? { mine: null, theirs: null }} />)}
      </ul>
    </>
  )
}

function OutcomeRow({ item, picks }: { item: InboxItem; picks: BothSaid }) {
  const { me, partner } = useSpace()
  const theirs = partner?.display_name ?? 'Your partner'
  const mine = picks.mine?.choice ? <Words item={item} said={picks.mine} author={me.display_name} other={theirs} /> : picks.mine?.passed && <span className="title-m">Passed</span>
  const other = picks.theirs?.choice ? <Words item={item} said={picks.theirs} author={theirs} other={me.display_name} />
    : !picks.theirs && item.i_answered && item.partner_answered ? <span className="body-l quiet">Not loaded yet</span> : <span className="title-m">Passed</span>
  const same = agree(item.kind, picks.mine, picks.theirs) && !picks.mine?.body && !picks.theirs?.body // words are each person's own
  return (
    <li>
      <Link href={`/explore/question/${item.thread_id}`} className={cx('tile', styles.outcomeRow)}>
        <span className="body-l">{item.body}</span>
        {same ? (
          <span className={styles.samePick}><Pair me={me} partner={partner} size={28} />{mine}</span>
        ) : (
          <span className={styles.twoPicks}>
            <span><Person profile={me} size={28} />{mine}</span>
            <span><Person profile={partner} size={28} />{other}</span>
          </span>
        )}
        <span className={cx('label-l', styles.talkGo)}><TalkIcon />{item.message_count ? `${item.message_count} ${item.message_count === 1 ? 'message' : 'messages'}` : 'Talk about it'}</span>
      </Link>
    </li>
  )
}
