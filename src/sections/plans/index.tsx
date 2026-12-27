import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-aria-components'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import Add from '~icons/material-symbols/add-rounded'
import AddDate from '~icons/material-symbols/calendar-add-on-outline-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Done from '~icons/material-symbols/check-circle-outline-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Repair from '~icons/material-symbols/handshake-outline-rounded'
import Talk from '~icons/material-symbols/forum-outline-rounded'
import { AnimatePresence, motion } from 'motion/react'
import type { ShapeName } from '@/design/shapes'
import { leave, springs } from '@/design/motion'
import { fromIsoDate, today } from '@/lib/dates'
import { clockIn, type Dated, daysUntil, inDays, readCalendars, sameClock, type Task, useCalendarsConnected, useDates, useFreeTimes, useTasks } from '@/lib/plans'
import { useFrame } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { type Command, useCommands } from '@/shell/commands'
import { Page, Panes } from '@/shell/Page'
import { Button, ButtonLink, Choice, ContextMenu, cx, Empty, IconButton, Pair, Person, Problem, Shape, Skeleton, snack, Tick } from '@/ui'
import { CalendarView } from './Calendar'
import { DRAG_TASK } from './drag'
import { Calendars } from './Calendars'
import { EventDialog, type EventDraft, TaskDialog, type TaskDraft } from './dialogs'
import styles from './plans.module.css'
import { time, titleOf, whenLine } from './words'

export function Component() {
  return (
    <Routes>
      <Route index element={<Plans tab="todo" />} />
      <Route path="dates" element={<Plans tab="dates" />} />
      <Route path="free" element={<Plans tab="free" />} />
      <Route path="calendars" element={<Calendars />} />
      <Route path="*" element={<Navigate to="/plans" replace />} />
    </Routes>
  )
}

type Tab = 'todo' | 'dates' | 'free'

function Plans({ tab }: { tab: Tab }) {
  const desktop = useFrame() === 'desktop'
  const navigate = useNavigate()
  const { state } = useLocation()
  const [task, setTask] = useState<TaskDraft | null>(null)
  const [event, setEvent] = useState<EventDraft | null>(null)

  // Another screen can ask for a dialog, such as a date for a wish.
  useEffect(() => {
    const s = state as { event?: EventDraft } | null
    if (s?.event) { setEvent(s.event); void navigate('.', { replace: true, state: null }) }
  }, [state, navigate])
  // Calendars are read again in the background when you come here and they are more than a few hours old.
  const calendars = useCalendarsConnected().data
  const connected = !!calendars && calendars.mine + calendars.theirs > 0
  useEffect(() => { if (connected) void readCalendars().catch(() => undefined) }, [connected])
  useCommands(useMemo<Command[]>(() => [
    { id: 'new-task', label: 'New to-do', keys: 'n', run: () => setTask({}) },
    { id: 'new-date', label: 'New date', keys: 'd', run: () => setEvent({}) },
  ], []))

  const { ahead } = useDates()
  const add = (e: EventDraft) => setEvent(e)
  const todo = <Todo onEdit={setTask} />
  const dialogs = <>
    <TaskDialog open={!!task} draft={task ?? undefined} onClose={() => setTask(null)} />
    <EventDialog open={!!event} draft={event ?? undefined} onClose={() => setEvent(null)} />
  </>

  if (desktop) {
    return (
      <Page title="Plans" actions={<Button size="s" icon={<AddDate />} onPress={() => setEvent({})}>New date</Button>}>
        <Panes list={<div className={styles.todoPane}>{todo}</div>} solid main={<CalendarView onOpen={add} onTask={setTask} />}
          side={<div className={styles.side}><Ahead onOpen={add} /><Free onOpen={add} /></div>} />
        {dialogs}
      </Page>
    )
  }
  return (
    <Page title="Plans" fab={tab !== 'dates' || !ahead.length ? undefined : { label: 'New date', icon: <AddDate />, run: () => setEvent({}) }}>
      <div className={styles.touch}>
        <Choice<Tab> label="Plans" hideLabel value={tab} onChange={(t) => void navigate(t === 'todo' ? '/plans' : `/plans/${t}`, { replace: true })}
          options={[{ id: 'todo', label: 'To-dos' }, { id: 'dates', label: 'Dates' }, { id: 'free', label: 'Free time' }]} />
        {tab === 'todo' ? todo : tab === 'dates' ? <Ahead full onOpen={add} /> : <Free full onOpen={add} />}
      </div>
      {dialogs}
    </Page>
  )
}

function Todo({ onEdit }: { onEdit: (t: TaskDraft) => void }) {
  const { groups, items, add, hold, isPending, error, refetch } = useTasks()
  const [text, setText] = useState('')
  const [showDone, setShowDone] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    add({ title: text.trim().slice(0, 200), note: null, owner_id: null, due_on: null, check_in_on: null, done_at: null, done_by: null, thread_id: null, repair_id: null })
    setText('')
  }
  if (isPending) return <Skeleton height={280} />
  if (error) return <Problem error={error} retry={() => void refetch()} />
  const section = (title: string, tasks: Task[]) => tasks.length > 0 && (
    <motion.section key={title} layout="position" exit={leave} transition={springs.spatialFast} className={cx('sheet', styles.group)} aria-label={title}>
      <h2 className="title-m">{title}</h2>
      <ul><AnimatePresence initial={false}>{tasks.map((t) => <TaskRow key={t.id} task={t} onHold={() => hold(t.id)} onEdit={() => onEdit(t)} />)}</AnimatePresence></ul>
    </motion.section>
  )
  return (
    <div className={styles.todo}>
      <form onSubmit={submit} className={styles.quickAdd}>
        <input aria-label="Add a to-do" placeholder="Add a to-do" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
        <IconButton label="Add" type="submit" look={text.trim() ? 'filled' : 'plain'} isDisabled={!text.trim()}><Add /></IconButton>
      </form>
      {items.length === 0 && <Empty title="Nothing to do" shape="sunny">Add something small. You can also turn any answer in Talk into a plan.</Empty>}
      <AnimatePresence initial={false}>
        {section('Now', groups.due)}
        {section('Coming up', groups.soon)}
        {section('Some day', groups.someday)}
      </AnimatePresence>
      {groups.done.length > 0 && <Button look="text" size="s" className={styles.showDone} onPress={() => setShowDone((v) => !v)}>{showDone ? 'Hide done' : `Show ${groups.done.length} done`}</Button>}
      {showDone && section('Done', groups.done.slice(0, 100))}
    </div>
  )
}

function TaskRow({ task: t, onEdit, onHold }: { task: Task; onEdit: () => void; onHold: () => void }) {
  const { me, partner } = useSpace()
  const { setDone, restore, remove } = useTasks()
  const desktop = useFrame() === 'desktop'
  const done = !!t.done_at
  const owner = t.owner_id === me.id ? 'you' : t.owner_id ? 'them' : 'both'
  const late = t.due_on && t.due_on < today() && !done
  const check = !done && t.check_in_on && t.check_in_on <= today()
  const shape = (owner === 'them' ? partner?.shape : me.shape) as ShapeName | undefined
  const edit = { id: 'edit', label: 'Edit', icon: <Edit />, run: onEdit }
  const tick = () => { if (!done) onHold(); setDone(t, !done); if (!done) snack('Done.', { label: 'Undo', run: () => setDone(t, false) }) }
  const drop = () => {
    remove(t.id)
    snack('To-do deleted.', { label: 'Undo', run: () => restore(t) })
  }
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={leave} transition={{ default: springs.spatialFast, opacity: springs.effects }}>
    <ContextMenu label={t.title} actions={[{ id: 'done', label: done ? 'Not done after all' : 'Mark as done', icon: <Done />, run: tick }, edit, { id: 'delete', label: 'Delete', icon: <Delete />, danger: true, run: drop }]}>
    <div className={cx(styles.task, done && styles.done)} draggable={desktop && !done} onDragStart={(e) => { e.dataTransfer.setData(DRAG_TASK, t.id); e.dataTransfer.effectAllowed = 'move' }}>
      <Tick label={`${t.title}: ${done ? 'done' : 'not done'}`} on={done} shape={shape} onChange={tick} />
      <button type="button" className={styles.taskWords} onClick={onEdit}>
        <span className="body-l">{t.title}</span>
        <span className={cx('label-m', late ? styles.late : check ? undefined : 'quiet')}>
          {[t.due_on && (late ? `Was due ${short(t.due_on)}` : inDays(t.due_on)), check ? 'How did it go?' : t.check_in_on && !done && !t.due_on && `Look back ${inDays(t.check_in_on).toLowerCase()}`, t.unsent && 'Not sent yet'].filter(Boolean).join(' · ')}
        </span>
      </button>
      {t.thread_id && <Link href={`/talk/${t.thread_id}`} className={styles.from} aria-label="Open the conversation it came from"><Talk /></Link>}
      {t.repair_id && <Link href={`/repair/${t.repair_id}`} className={styles.from} aria-label="Open the repair it came from"><Repair /></Link>}
      {owner === 'both' ? <Pair me={me} partner={partner} size={24} /> : <Person profile={owner === 'you' ? me : partner} who={owner} size={24} />}
    </div>
    </ContextMenu>
    </motion.li>
  )
}

const short = (iso: string) => fromIsoDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function Ahead({ full, onOpen }: { full?: boolean; onOpen: (e: EventDraft) => void }) {
  const { ahead, error, isPending, refetch } = useDates()
  const { me, partner } = useSpace()
  if (isPending) return <Skeleton height={200} radius={24} />
  if (error) return <Problem error={error} retry={() => void refetch()} />
  const [next, ...rest] = ahead
  const away = partner && !sameClock(me.timezone, partner.timezone)
  const open = (d: Dated) => d.event && onOpen({ event: d.event })
  return (
    <section className={styles.ahead} aria-label="Dates coming up">
      {next ? (
        <button type="button" className={cx('tile', styles.countdown)} data-tone="deep" onClick={() => open(next)} disabled={!next.event}>
          <Shape shape="sunny" className={styles.sun} />
          <span className="title-l">{titleOf(next)}</span>
          {daysUntil(next.date) > 1
            ? <span className={styles.big}><span className="number">{daysUntil(next.date)}</span> <span className="title-l">days</span></span>
            : <span className="headline-l">{inDays(next.date)}</span>}
          <span className="body-m quiet">{whenLine(next)}{next.place && `, ${next.place}`}</span>
        </button>
      ) : (
        <div className="tile"><Empty title="No dates yet" shape="heart" action={<Button look="tonal" onPress={() => onOpen({})}>Add a date</Button>}>A dinner, a visit, an anniversary. The next one counts down here.</Empty></div>
      )}
      {away && (
        <dl className={styles.clocks}>
          <div className="tile"><dt><Person profile={me} who="you" size={24} />You</dt><dd className="title-l nums">{clockIn(me.timezone)}</dd></div>
          <div className="tile"><dt><Person profile={partner} who="them" size={24} />{partner.display_name}</dt><dd className="title-l nums">{clockIn(partner.timezone)}</dd></div>
        </dl>
      )}
      {rest.length > 0 && (
        <ul className={cx('tile', styles.agenda)}>
          {rest.slice(0, full ? 60 : 6).map((d) => (
            <li key={d.key}>
              <button type="button" className={styles.agendaRow} onClick={() => open(d)} disabled={!d.event}>
                <span className={styles.dayTile}><span className="title-l nums">{fromIsoDate(d.date).getDate()}</span><span className="label-m">{fromIsoDate(d.date).toLocaleDateString(undefined, { month: 'short' })}</span></span>
                <span><span className="title-m">{titleOf(d)}{d.years && d.kind !== 'anniversary' ? `, ${d.years} years` : ''}</span><span className="body-m quiet">{[d.start ? `${fromIsoDate(d.date).toLocaleDateString(undefined, { weekday: 'long' })}, ${time(d.start)}` : fromIsoDate(d.date).toLocaleDateString(undefined, { weekday: 'long' }), d.place, inDays(d.date)].filter(Boolean).join(' · ')}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Free({ full, onOpen }: { full?: boolean; onOpen: (e: EventDraft) => void }) {
  const { me, partner } = useSpace()
  const free = useFreeTimes()
  const connected = useCalendarsConnected().data
  const theirs = partner?.display_name ?? 'your partner'
  const away = partner && !sameClock(me.timezone, partner.timezone)
  const basis = !connected ? '' : connected.mine && connected.theirs ? 'From both your calendars and your dates here.'
    : connected.mine ? `From your calendar and your dates here. ${theirs} has not connected one.`
      : connected.theirs ? `From ${theirs}'s calendar and your dates here. Connect yours to make it exact.`
        : 'From your dates here. Connect your calendars and it knows when you are each busy.'
  // Without both calendars Yearn knows of your dates here and nothing else, so it does not promise that you are free.
  const heading = connected?.mine && connected.theirs ? 'When you are both free' : 'Times with nothing planned'
  return (
    <section className={cx('tile', styles.free)} aria-label={heading}>
      <header><h2 className="title-l">{heading}</h2><p className="body-m quiet">{basis}</p></header>
      {free.length === 0 ? <p className="body-l">Nothing in the next two weeks. One of you may have to move something.</p> : (
        <ul className={styles.slots}>
          {free.slice(0, full ? 14 : 4).map((f) => (
            <li key={f.start.getTime()}>
              <button type="button" className={styles.slot} onClick={() => onOpen({ start: f.start, end: f.end, kind: 'date_night' })}>
                <span><span className="title-m">{f.start.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                  <span className="body-m quiet">{time(f.start)}–{time(f.end)}{away && `, ${clockIn(partner.timezone, f.start)} for ${theirs}`}</span></span>
                <AddDate />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href="/plans/calendars" look={connected?.mine ? 'text' : 'tonal'} size="s" className={styles.connect}>{connected?.mine ? 'Your calendars' : 'Connect your calendar'}</ButtonLink>
    </section>
  )
}
