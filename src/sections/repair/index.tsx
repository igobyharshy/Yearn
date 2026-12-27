import { useMemo, useState } from 'react'
import { Link } from 'react-aria-components'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import Add from '~icons/material-symbols/add-rounded'
import { ago } from '@/lib/dates'
import { useFrame } from '@/lib/platform'
import { type Repair, useOpenRepair, useRepairs } from '@/lib/repair'
import { useSpace } from '@/lib/space'
import { type Command, useCommands } from '@/shell/commands'
import { Page, Panes } from '@/shell/Page'
import { Button, ButtonLink, cx, Empty, Field, Problem, Skeleton } from '@/ui'
import styles from './repair.module.css'
import { RepairView } from './RepairView'
import { SafetyCheck } from './Safety'

export function Component() {
  return (
    <Routes>
      <Route index element={<RepairHome />} />
      <Route path="new" element={<RepairHome />} />
      <Route path=":id" element={<RepairHome />} />
      <Route path="*" element={<Navigate to="/repair" replace />} />
    </Routes>
  )
}

export function repairLine(r: Repair, them: string): string {
  if (r.pause_until && new Date(r.pause_until) > new Date()) return `Paused until ${clock(r.pause_until)}`
  if (r.status === 'closed') return `Finished ${ago(r.updated_at)}`
  if (r.status === 'settled') return r.turn === 'me' ? 'Time to look back' : 'You agreed on a step'
  if (r.turn === 'them') return `With ${them}`
  if (r.status === 'writing') return r.their_ready ? `${them} has written. Your side is next` : 'Write your side'
  if (r.status === 'listening') return 'Read, and say it back'
  return 'Agree on one step'
}
export const clock = (iso: string) => {
  const d = new Date(iso)
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(undefined, { weekday: 'long' })}, ${time}`
}

function RepairHome() {
  const { id } = useParams()
  const starting = useLocation().pathname === '/repair/new'
  const { partner } = useSpace()
  const { items, error, isPending, refetch } = useRepairs()
  const desktop = useFrame() === 'desktop'
  const navigate = useNavigate()
  useCommands(useMemo<Command[]>(() => [{ id: 'new-repair', label: 'Sort something out', about: 'Start a repair', keys: 'n', run: () => void navigate('/repair/new') }], [navigate]))
  const them = partner?.display_name ?? 'your partner'
  const open = items.filter((r) => r.status !== 'closed' && r.status !== 'settled')
  const settled = items.filter((r) => r.status === 'settled')
  const waiting = items.filter((r) => r.turn === 'me')
  const past = items.filter((r) => r.status === 'closed')
  const current = items.find((r) => r.id === id)

  const list = (
    <div className={styles.list}>
      {open.length > 0 && <List title="Open" items={open} them={them} current={id} />}
      {settled.length > 0 && <List title="Looking back" items={settled} them={them} current={id} />}
      {past.length > 0 && <List title="Finished" items={past} them={them} current={id} />}
      {desktop && !items.length && !isPending && <p className="body-m quiet">What you work through together is kept here. Only the two of you can see it.</p>}
    </div>
  )
  let main
  if (isPending) main = <Skeleton height={320} radius={28} />
  else if (error) main = <Problem error={error} retry={() => void refetch()} />
  else if (!partner) main = <Empty title="Repair needs the two of you" shape="cookie" action={<ButtonLink href="/pair" look="tonal">Invite your partner</ButtonLink>}>Once your partner is here, this is a calm way through a disagreement.</Empty>
  else if (starting) main = <Start />
  else if (id) main = current ? <RepairView key={id} repair={current} /> : <Empty title="This one is not here any more" shape="cookie" action={<ButtonLink href="/repair" look="tonal">Back to Repair</ButtonLink>} />
  else main = desktop ? waiting.length ? <Landing waiting={waiting} them={them} /> : <Intro /> : open.length + settled.length > 0 ? <>{list}<Intro /></> : <><Intro />{list}</>

  return (
    <Page title="Repair" back={!desktop ? (id || starting ? '/repair' : '/today') : undefined}
      actions={desktop && partner && (id || waiting.length > 0) && !starting && <Button size="s" icon={<Add />} onPress={() => navigate('/repair/new')}>Sort something out</Button>}>
      <Panes list={list} main={<div className={styles.main}>{main}</div>} />
    </Page>
  )
}

function List({ title, items, them, current }: { title: string; items: Repair[]; them: string; current?: string }) {
  return (
    <section className={cx('sheet', styles.group)}>
      <h2 className="title-m">{title}</h2>
      <ul>
        {items.map((r) => (
          <li key={r.id}>
            <Link href={`/repair/${r.id}`} className={styles.row} aria-current={r.id === current ? 'true' : undefined}>
              <span className={styles.dot} data-turn={r.turn === 'me' || undefined} aria-hidden />
              <span className={styles.words}><span className={r.turn === 'me' ? 'title-m' : 'body-l'}>{r.title}</span>
                <span className={cx('label-m', r.turn === 'me' ? styles.turn : 'quiet')}>{repairLine(r, them)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** On a computer, when something needs you: what it is, and one press to go on with it. */
function Landing({ waiting: [first, ...more], them }: { waiting: Repair[]; them: string }) {
  return (
    <Empty title={`“${first!.title}”`} shape="cookie" action={<ButtonLink href={`/repair/${first!.id}`} size="l">Go on with it</ButtonLink>}>
      {repairLine(first!, them)}.{more.length > 0 && ` ${more.length} more in the list ${more.length === 1 ? 'needs' : 'need'} you too.`}
    </Empty>
  )
}

const WAY = [
  ['Write', 'Each of you writes your side. Neither can read the other yet.'],
  ['Listen', 'Both sides open together. You each say back what you understood.'],
  ['Agree', 'You choose one next step that you both want.'],
  ['Look back', 'A week later you see how it went.'],
] as const

function Intro() {
  const { partner } = useSpace()
  return (
    <div className={styles.intro}>
      <section className={cx('tile', styles.lead)} data-tone="deep">
      <h2 className="display-s">Something between you?</h2>
      <p className="body-l quiet measure">Repair is a slower way to have the conversation. It gives you each room to finish a thought, and it keeps you to one small step at the end.</p>
      <ButtonLink href="/repair/new" size="l" className={styles.go}>Sort something out</ButtonLink>
      </section>
      <ol className={styles.way}>
        {WAY.map(([title, text], i) => <li key={title} className="tile"><span className={styles.nth} aria-hidden>{i + 1}</span><div><h3 className="title-m">{title}</h3><p className="body-m quiet">{text}</p></div></li>)}
      </ol>
      <p className={cx('body-m quiet', styles.fine)}>You can pause at any point, and so can {partner?.display_name ?? 'your partner'}. This is a structured conversation. It is not therapy, and it cannot take the place of someone trained to help.</p>
    </div>
  )
}

/** Safety first, then one line about what it is. Nothing is saved until that line is sent. */
function Start() {
  const [safe, setSafe] = useState(false)
  const [title, setTitle] = useState('')
  const { partner } = useSpace()
  const openRepair = useOpenRepair()
  const navigate = useNavigate()
  if (!safe) return <SafetyCheck onSafe={() => setSafe(true)} />
  const them = partner?.display_name ?? 'Your partner'
  return (
    <form className={cx('tile', styles.step)} onSubmit={(e) => { e.preventDefault(); if (title.trim()) void navigate(`/repair/${openRepair(title)}`, { replace: true, viewTransition: true }) }}>
      <h2 className="headline-l">What is it about?</h2>
      <p className="body-l quiet measure">A few words that you would both recognise. {them} sees this line as soon as you continue, so name the subject and leave the rest for your side.</p>
      <Field label="It is about" value={title} onChange={setTitle} maxLength={120} autoFocus placeholder="The weekend with my parents" />
      <div className={styles.actions}><Button type="submit" size="l" isDisabled={!title.trim()}>Continue</Button></div>
    </form>
  )
}
