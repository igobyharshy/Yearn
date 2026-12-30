import { useState } from 'react'
import { Link } from 'react-aria-components'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import Forward from '~icons/material-symbols/arrow-forward-rounded'
import { Exchange } from '@/exchange/Exchange'
import { type PackCard, SHELVES, suggest, useExplore } from '@/lib/explore'
import { useFrame } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import type { Topic } from '@/lib/supabase'
import type { Status } from '@/lib/talk'
import { useHero } from '@/shell/hero'
import { Page, PageName, Panes } from '@/shell/Page'
import { ButtonLink, cx, Empty, Problem, SearchBox, Skeleton } from '@/ui'
import styles from './explore.module.css'
import { PackArt } from './PackArt'
import { PackView } from './Pack'
import { PromptRow, usePromptOpener } from './PromptRow'

export type Data = NonNullable<ReturnType<typeof useExplore>['data']>

export function Component() {
  return (
    <Routes>
      <Route index element={<Explore />} />
      <Route path="topic/:slug" element={<Explore />} />
      <Route path="shelf/:shelf" element={<Explore />} />
      <Route path="question/:threadId" element={<Explore />} />
      <Route path=":packId" element={<Explore />} />
      <Route path="*" element={<Navigate to="/explore" replace />} />
    </Routes>
  )
}

function Explore() {
  const { slug, packId, threadId, shelf: shelfSlug } = useParams()
  const { data, error, isPending, refetch } = useExplore()
  const [search, setSearch] = useState('')
  const desktop = useFrame() === 'desktop'
  const navigate = useNavigate()
  const inside = slug ?? packId ?? threadId ?? shelfSlug
  const shelf = SHELVES.find((s) => s.slug === shelfSlug)
  const topic = data?.topics.find((t) => t.slug === slug)
  const pack = data?.started.find((p) => p.pack.id === packId)
  const title = desktop ? 'Explore' : topic?.label ?? shelf?.title ?? pack?.pack.title ?? (threadId ? 'Question' : 'Explore')

  // Typing a search while a topic is open looks through everything, as the box says.
  const find = (v: string) => {
    setSearch(v)
    if (v && inside) void navigate('/explore', { replace: true })
  }

  let main
  if (isPending) main = <div className={styles.page}><Skeleton height={240} radius={28} /><Skeleton height={88} /><Skeleton height={88} /></div>
  else if (error || !data) main = <Problem error={error} retry={refetch} />
  else if (search.trim() && !inside) main = <Results data={data} text={search.trim()} />
  else if (threadId) main = <Question data={data} threadId={threadId} />
  else if (packId) main = pack ? <><PackView key={packId} card={pack} />{desktop && <Others data={data} card={pack} />}</> : <Gone />
  else if (shelfSlug) main = shelf ? <ShelfView data={data} shelf={shelf} /> : <Gone />
  else if (slug) main = topic ? <TopicView data={data} topic={topic} /> : <Gone />
  else main = <Home data={data} phone={!desktop} />

  return (
    <Page title={title} back={inside && !desktop ? '/explore' : undefined}>
      <Panes
        list={
          <div className={styles.browse}>
            <SearchBox label="Search questions and games" value={search} onChange={find} />
            {data && (
              <nav aria-label="Topics" className={styles.topics}>
                <Link href="/explore" className={styles.topicLink} aria-current={!inside && !search ? 'page' : undefined} onPress={() => setSearch('')}><span>Packs and games</span></Link>
                {SHELVES.filter((s) => data.packs.some((p) => p.pack.shelf === s.id)).map((s) => (
                  <Link key={s.id} href={`/explore/shelf/${s.slug}`} className={styles.topicLink} aria-current={s === shelf ? 'page' : undefined} onPress={() => setSearch('')}><span>{s.title}</span></Link>
                ))}
                <h2 className="title-s">Questions by topic</h2>
                {data.topics.map((t) => (
                  <Link key={t.slug} href={`/explore/topic/${t.slug}`} className={styles.topicLink} aria-current={t.slug === slug ? 'page' : undefined} onPress={() => setSearch('')}>
                    <span>{t.label}</span><span className="body-m quiet nums">{left(data, t.slug)}</span>
                  </Link>
                ))}
                <p className="body-m quiet">A topic is here when you both have it on. <Link href="/settings/topics">Choose topics</Link></p>
              </nav>
            )}
          </div>
        }
        main={
          <div className={cx(styles.page, !inside && styles.wide)}>
            {!desktop && !inside && <SearchBox label="Search questions and games" value={search} onChange={find} />}
            {main}
          </div>
        }
      />
    </Page>
  )
}

/** Questions in a topic you have not both dealt with yet. */
const left = (data: Data, slug: string) =>
  data.questions.filter((q) => q.topic === slug && !['caught_up', 'new', 'passed'].includes(data.byPrompt.get(q.id)?.status ?? 'open')).length

const Gone = () => <Empty title="This one is not here" action={<ButtonLink href="/explore" look="tonal">Back to Explore</ButtonLink>}>It may be in a topic that is not on for both of you.</Empty>

export function packLine(card: PackCard, partner: string): string {
  const { pack, prompts, done, status } = card
  const n = prompts.length
  if (status === 'your_turn') return done ? `Your turn: ${n - done} left` : 'Your turn'
  if (status === 'waiting') return `It opens when ${partner} is done`
  const game = pack.kind === 'game' || pack.kind === 'quiz'
  if (status === 'new') return game ? 'See where you match' : 'New for you'
  if (status === 'caught_up') return pack.kind === 'conversation' ? 'You have talked it all through' : game ? 'Played, see it again' : 'You finished it together'
  if (done || card.theirs) return pack.kind === 'journey' ? `Day ${Math.min(card.both + 1, n)} of ${n}` : `${done} of ${n} done`
  return pack.kind === 'journey' ? `${n} days` : `${n} questions`
}

function Home({ data, phone }: { data: Data; phone: boolean }) {
  const { partner } = useSpace()
  const name = partner?.display_name ?? 'your partner'
  const next = suggest(data.packs)
  const hero = useHero(`/explore/${next?.pack.id}`)
  const of = (...kinds: string[]) => data.packs.filter((p) => !p.pack.shelf && kinds.includes(p.pack.kind))
  return (
    <>
      {next && (
        <Link href={`/explore/${next.pack.id}`} className={cx('tile', styles.next)} data-tone="deep">
          <div className={styles.nextWords}>
            <h2 className="headline-l">{next.pack.title}</h2>
            <p className="body-l">{next.pack.description}</p>
            <p className={cx('title-m', styles.nextGo)}>{next.done || next.theirs ? packLine(next, name) : 'Start this one'}<Forward /></p>
          </div>
          <span className={styles.nextArt} style={hero}><PackArt pack={next.pack} /></span>
        </Link>
      )}
      {SHELVES.map((s) => {
        const cards = data.packs.filter((p) => p.pack.shelf === s.id)
        return <PackList key={s.id} title={s.title} note={s.note} cards={cards.slice(0, 4)} next={next} name={name} more={cards.length > 4 ? { href: `/explore/shelf/${s.slug}`, label: `All ${cards.length} sets` } : undefined} />
      })}
      <PackList title="Games" note="Quick picks. Both and neither are always fair answers." cards={of('game')} next={next} name={name} />
      <PackList title="Quizzes" note="Find out what the other one needs, then see it side by side." cards={of('quiz')} next={next} name={name} />
      <section className={styles.section}>
        <header><h2 className="title-l">Journeys</h2><p className="body-m quiet">A short idea and one question at a time. The next step opens when you have both answered.</p></header>
        <ul className={styles.journeys}>
          {of('journey').map((c) => (
            <li key={c.pack.id}>
              <Link href={`/explore/${c.pack.id}`} className={cx('tile', styles.journey)}>
                <span className="title-m">{c.pack.title}</span>
                <span className="body-m quiet">{c.pack.description}</span>
                <Steps card={c} />
                <span className="label-l quiet">{packLine(c, name)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PackList title="Conversations" note="Six questions on one thing, for an evening with some time in it." cards={of('conversation')} next={next} name={name} />
      {phone && (
        <section className={styles.section}>
          <header><h2 className="title-l">Questions by topic</h2><p className="body-m quiet">A topic is here when you both have it on.</p></header>
          <nav aria-label="Topics" className={styles.topicChips}>
            {data.topics.map((t) => <Link key={t.slug} href={`/explore/topic/${t.slug}`} className={styles.topicChip}>{t.label}</Link>)}
          </nav>
        </section>
      )}
    </>
  )
}

function PackList({ title, note, cards, next, name, more }: { title: string; note?: string; cards: PackCard[]; next?: PackCard | null; name: string; more?: { href: string; label: string } }) {
  if (!cards.length) return null
  return (
    <section className={styles.section}>
      <header><h2 className="title-l">{title}</h2>{note && <p className="body-m quiet">{note}</p>}</header>
      <ul className={styles.packs} data-board>{cards.map((c) => <PackRow key={c.pack.id} card={c} name={name} still={c === next} />)}</ul>
      {more && <ButtonLink look="text" href={more.href} className={styles.more}>{more.label}</ButtonLink>}
    </section>
  )
}

/** On a computer there is room below a pack for the ones like it. */
function Others({ data, card }: { data: Data; card: PackCard }) {
  const { partner } = useSpace()
  const like = data.packs.filter((p) => p !== card && p.pack.kind === card.pack.kind && p.pack.shelf === card.pack.shelf).slice(0, 4)
  return <PackList title="More like this" cards={like} name={partner?.display_name ?? 'your partner'} />
}

const LOUD: Status[] = ['your_turn', 'new']
/** `still` when the same pack is already large at the top of the page: only one picture can grow into the next page. */
function PackRow({ card, name, still }: { card: PackCard; name: string; still?: boolean }) {
  const hero = useHero(`/explore/${card.pack.id}`)
  return (
    <li>
      <Link href={`/explore/${card.pack.id}`} className={cx('tile', styles.pack)}>
        <span className={styles.thumb} style={still ? undefined : hero}><PackArt pack={card.pack} /></span>
        <span className={styles.packWords}>
          <span className="title-m">{card.pack.title}</span>
          <span className={cx('body-m quiet', styles.about)}>{card.pack.description}</span>
          <span className={cx('label-l', !LOUD.includes(card.status) && 'quiet', card.status === 'your_turn' && styles.turn, card.status === 'new' && styles.fresh)}>{packLine(card, name)}</span>
        </span>
      </Link>
    </li>
  )
}

/** Where the two of you are on a journey. */
export function Steps({ card }: { card: PackCard }) {
  return (
    <span className={styles.steps} aria-hidden>
      {card.prompts.map((p, i) => <i key={p.id} data-done={i < card.both || undefined} data-now={i === card.both || undefined} />)}
    </span>
  )
}

/** Every set of one kind, the ones that wait for you first. */
function ShelfView({ data, shelf }: { data: Data; shelf: (typeof SHELVES)[number] }) {
  const { partner } = useSpace()
  const cards = data.packs.filter((p) => p.pack.shelf === shelf.id)
  const sorted = [...cards].sort((a, b) => Number(LOUD.includes(b.status)) - Number(LOUD.includes(a.status)))
  return (
    <>
      <header className={cx('tile', styles.topicHead)} data-tone="deep"><PageName className="headline-l">{shelf.title}</PageName><p className="body-l quiet">{shelf.note}</p></header>
      <ul className={styles.packs} data-board>{sorted.map((c) => <PackRow key={c.pack.id} card={c} name={partner?.display_name ?? 'your partner'} />)}</ul>
      <p className="body-m quiet">Sets about politics, parenting or intimacy appear when you both have that topic on. <Link href="/settings/topics">Choose topics</Link></p>
    </>
  )
}

function TopicView({ data, topic }: { data: Data; topic: Topic }) {
  const all = data.questions.filter((q) => q.topic === topic.slug)
  const state = (id: string) => data.byPrompt.get(id)?.status ?? 'open'
  const turn = all.filter((q) => state(q.id) === 'your_turn')
  const fresh = all.filter((q) => state(q.id) === 'open')
  const past = all.filter((q) => !['your_turn', 'open'].includes(state(q.id)))
  const packs = data.packs.filter((p) => p.pack.topic === topic.slug)
  const { partner } = useSpace()
  return (
    <>
      <header className={cx('tile', styles.topicHead)} data-tone="deep"><PageName className="headline-l">{topic.label}</PageName><p className="body-l quiet">{topic.description}</p></header>
      {turn.length > 0 && <QuestionList title={`${partner?.display_name ?? 'Your partner'} has answered these`} data={data} ids={turn} plain />}
      {packs.length > 0 && <ul className={styles.packs} data-board>{packs.map((c) => <PackRow key={c.pack.id} card={c} name={partner?.display_name ?? 'your partner'} />)}</ul>}
      <QuestionList title="Not asked yet" data={data} ids={fresh} />
      {past.length > 0 && <QuestionList title="You have started these" data={data} ids={past} />}
    </>
  )
}

function QuestionList({ title, data, ids, plain }: { title: string; data: Data; ids: Data['questions']; plain?: boolean }) {
  const { open, opening } = usePromptOpener()
  if (!ids.length) return null
  return (
    <section className={styles.section}>
      <h2 className="title-l">{title}</h2>
      <ul className={cx('tile', styles.questions)}>
        {ids.map((q) => <PromptRow key={q.id} prompt={q} item={data.byPrompt.get(q.id)} busy={opening === q.id} plain={plain} onOpen={() => open(q)} />)}
      </ul>
    </section>
  )
}

function Results({ data, text }: { data: Data; text: string }) {
  const { partner } = useSpace()
  const words = text.toLocaleLowerCase().split(/\s+/)
  const hit = (s: string) => words.every((w) => s.toLocaleLowerCase().includes(w))
  const packs = data.packs.filter((c) => hit(`${c.pack.title} ${c.pack.description}`))
  const questions = data.questions.filter((q) => hit(q.body)).slice(0, 60)
  if (!packs.length && !questions.length) return <Empty title={`Nothing about “${text}”`}>Try one plain word, such as “holiday” or “sleep”.</Empty>
  return (
    <>
      <p className="visually-hidden" role="status">{packs.length + questions.length} found</p>
      {packs.length > 0 && <ul className={styles.packs} data-board>{packs.map((c) => <PackRow key={c.pack.id} card={c} name={partner?.display_name ?? 'your partner'} />)}</ul>}
      <QuestionList title="Questions" data={data} ids={questions} />
    </>
  )
}

function Question({ data, threadId }: { data: Data; threadId: string }) {
  const item = [...data.byPrompt.values()].find((i) => i.thread_id === threadId)
  return item ? <Exchange key={threadId} item={item} /> : <Skeleton height={320} radius={28} />
}
