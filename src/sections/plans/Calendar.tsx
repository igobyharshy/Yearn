import { type DragEvent, type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import { Button as Plain, Dialog, DialogTrigger, Popover } from 'react-aria-components'
import AddDate from '~icons/material-symbols/calendar-add-on-outline-rounded'
import AddTask from '~icons/material-symbols/add-task-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Next from '~icons/material-symbols/chevron-right-rounded'
import Previous from '~icons/material-symbols/chevron-left-rounded'
import { fromIsoDate, isoDate, today, useToday } from '@/lib/dates'
import type { ShapeName } from '@/design/shapes'
import { type Dated, type Interval, movedTo, type Task, useBusy, useDates, useTasks } from '@/lib/plans'
import { useSpace } from '@/lib/space'
import { Button, Choice, ContextMenu, cx, IconButton, Shape, snack } from '@/ui'
import type { EventDraft, TaskDraft } from './dialogs'
import { DRAG_EVENT, DRAG_TASK } from './drag'
import { titleOf } from './words'
import styles from './plans.module.css'

/** The first day of the week where this person lives. */
const FIRST = (() => {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }
    return (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1
  } catch { return 1 }
})() % 7
const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const weekStart = (d: Date) => plus(d, -((d.getDay() - FIRST + 7) % 7))
const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

export function CalendarView({ onOpen, onTask }: { onOpen: (e: EventDraft) => void; onTask: (t: TaskDraft) => void }) {
  const [view, setView] = useState<'month' | 'week'>(() => (localStorage.getItem('yearn.calendar') === 'week' ? 'week' : 'month'))
  const [cursor, setCursor] = useState(() => fromIsoDate(today()))
  const move = (by: number) => setCursor((c) => (view === 'month' ? new Date(c.getFullYear(), c.getMonth() + by, 1) : plus(c, by * 7)))
  const start = view === 'month' ? weekStart(new Date(cursor.getFullYear(), cursor.getMonth(), 1)) : weekStart(cursor)
  const label = view === 'month' ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' }).formatRange(start, plus(start, 6))
  const now = fromIsoDate(useToday())
  const here = view === 'month' ? cursor.getMonth() === now.getMonth() && cursor.getFullYear() === now.getFullYear() : start <= now && now < plus(start, 7)
  return (
    <div className={styles.calendar}>
      <header className={styles.calendarHead}>
        <h2 className="title-l" aria-live="polite">{label}</h2>
        <IconButton label={`Previous ${view}`} onPress={() => move(-1)}><Previous /></IconButton>
        <IconButton label={`Next ${view}`} onPress={() => move(1)}><Next /></IconButton>
        {!here && <Button look="text" size="s" onPress={() => setCursor(fromIsoDate(today()))}>Today</Button>}
        <Choice label="View" hideLabel value={view} onChange={(v) => { setView(v); localStorage.setItem('yearn.calendar', v) }} options={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }]} className={styles.viewPick} />
      </header>
      {view === 'month' ? <Month start={start} month={cursor.getMonth()} onOpen={onOpen} onTask={onTask} /> : <Week start={start} onOpen={onOpen} />}
    </div>
  )
}

const weekdays = (start: Date, style: 'short' | 'long' = 'short') => Array.from({ length: 7 }, (_, i) => plus(start, i).toLocaleDateString(undefined, { weekday: style }))

/** Drop a to-do or a date on a day to move it there. Everything it does can also be done in the dialog of the thing. */
function useDrop() {
  const dates = useDates()
  const tasks = useTasks()
  const [over, setOver] = useState<string | null>(null)
  const drop = (e: DragEvent, day: string) => {
    e.preventDefault()
    setOver(null)
    const said = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(fromIsoDate(day))
    const task = tasks.items.find((t) => t.id === e.dataTransfer.getData(DRAG_TASK))
    if (task && task.due_on !== day) {
      tasks.change(task.id, { due_on: day })
      snack(`Due ${said}.`, { label: 'Undo', run: () => tasks.change(task.id, { due_on: task.due_on }) })
    }
    const event = dates.items.find((x) => x.id === e.dataTransfer.getData(DRAG_EVENT))
    if (event) {
      const before = { on_date: event.on_date, starts_at: event.starts_at, ends_at: event.ends_at }
      const after = movedTo(event, day)
      if (after.on_date === before.on_date && (!after.starts_at || Date.parse(after.starts_at) === Date.parse(before.starts_at!))) return
      dates.change(event.id, after)
      snack(`Moved to ${said}.`, { label: 'Undo', run: () => dates.change(event.id, before) })
    }
  }
  return (day: string) => ({
    'data-over': over === day || undefined,
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.some((t) => t === DRAG_TASK || t === DRAG_EVENT)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (over !== day) setOver(day)
    },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null) },
    onDrop: (e: DragEvent) => drop(e, day),
  })
}

function Month({ start, month, onOpen, onTask }: { start: Date; month: number; onOpen: (e: EventDraft) => void; onTask: (t: TaskDraft) => void }) {
  const { between } = useDates()
  const { items: tasks } = useTasks()
  const dropOn = useDrop()
  const grid = useRef<HTMLDivElement>(null)
  // Five weeks when that is enough, so the days are as tall as they can be.
  const weeks = plus(start, 35).getMonth() === month ? 6 : 5
  const days = Array.from({ length: weeks * 7 }, (_, i) => plus(start, i))
  const from = isoDate(start)
  const to = isoDate(days.at(-1)!)
  const byDay = useMemo(() => Map.groupBy(between(from, to), (d) => d.date), [between, from, to])
  const due = useMemo(() => Map.groupBy(tasks.filter((t) => t.due_on && !t.done_at), (t) => t.due_on!), [tasks])
  const now = useToday()
  const focusable = from <= now && now <= to ? now : isoDate(days.find((d) => d.getMonth() === month)!)

  // Arrow keys move between days; only one day is a tab stop.
  const onKey = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-day]')
    if (!by || !cell || !(e.target as HTMLElement).matches('[data-number]')) return
    e.preventDefault()
    grid.current?.querySelector<HTMLElement>(`[data-day="${isoDate(plus(fromIsoDate(cell.dataset.day!), by))}"] [data-number]`)?.focus()
  }
  return (
    <div className={styles.month} ref={grid} onKeyDown={onKey}>
      <div className={styles.weekdays} aria-hidden>{weekdays(start).map((d) => <span key={d} className="label-m quiet">{d}</span>)}</div>
      <div className={styles.days} style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}>
        {days.map((d) => {
          const iso = isoDate(d)
          const dates = byDay.get(iso) ?? []
          const todos = due.get(iso) ?? []
          const all = [...dates.map((x) => <EventPill key={x.key} d={x} onOpen={onOpen} />), ...todos.map((t) => <TaskPill key={t.id} task={t} onOpen={onTask} />)]
          const total = all.length
          const said = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <ContextMenu key={iso} label={said} actions={[
              { id: 'date', label: 'New date', icon: <AddDate />, run: () => onOpen({ date: iso }) },
              { id: 'task', label: 'New to-do', icon: <AddTask />, run: () => onTask({ due_on: iso }) },
            ]}>
            <div data-day={iso} className={cx(styles.day, total === 1 && styles.single, total > 2 && styles.dense, d.getMonth() !== month && styles.outside, iso === now && styles.today)} {...dropOn(iso)}
              onDoubleClick={(e) => e.target === e.currentTarget && onOpen({ date: iso })}>
              <button type="button" data-number tabIndex={iso === focusable ? 0 : -1} className={styles.dayNumber} onClick={() => onOpen({ date: iso })}
                aria-label={`${said}${total ? `, ${total} ${total === 1 ? 'thing' : 'things'}` : ''}. Add a date`}>{d.getDate()}</button>
              {total > 3 ? all.slice(0, 2) : all}
              {total > 3 && <Rest day={said} count={total - 2}>{all}</Rest>}
            </div>
            </ContextMenu>
          )
        })}
      </div>
    </div>
  )
}

/** What did not fit on the day. */
function Rest({ day, count, children }: { day: string; count: number; children: ReactNode }) {
  return (
    <DialogTrigger>
      <Plain className={cx('label-m quiet', styles.more!)}>{count} more</Plain>
      <Popover className={styles.rest!} placement="bottom" offset={4}>
        <Dialog className={styles.restList!} aria-label={day}>{({ close }) => <><h3 className="title-m">{day}</h3><div onClick={close}>{children}</div></>}</Dialog>
      </Popover>
    </DialogTrigger>
  )
}

/** Deleting from a menu is undone with one press, so it does not ask first. */
export function useEventMenu(onOpen: (e: EventDraft) => void) {
  const { restore, remove } = useDates()
  return (d: Dated) => d.event ? [
    { id: 'edit', label: 'Edit', icon: <Edit />, run: () => onOpen({ event: d.event }) },
    { id: 'delete', label: 'Delete', icon: <Delete />, danger: true, run: () => {
      remove(d.event!.id)
      snack('Date deleted.', { label: 'Undo', run: () => restore(d.event!) })
    } },
  ] : []
}

function EventPill({ d, onOpen }: { d: Dated; onOpen: (e: EventDraft) => void }) {
  const menu = useEventMenu(onOpen)
  return (
    <ContextMenu label={titleOf(d)} actions={menu(d)}>
      <button type="button" className={styles.pill} data-kind={d.kind} disabled={!d.event} onClick={() => d.event && onOpen({ event: d.event })}
        draggable={!!d.event && !d.yearly} onDragStart={(e) => { e.dataTransfer.setData(DRAG_EVENT, d.event!.id); e.dataTransfer.effectAllowed = 'move' }}>
        <span className={styles.pillWords}>{d.start && <span className="nums">{time(d.start)} </span>}{titleOf(d)}</span>
      </button>
    </ContextMenu>
  )
}

/** A to-do on the day it is due, with the shape of whoever it belongs to. */
function TaskPill({ task: t, onOpen }: { task: Task; onOpen: (t: TaskDraft) => void }) {
  const { me, partner } = useSpace()
  const mine = t.owner_id === me.id
  return (
    <button type="button" className={cx(styles.pill, styles.pillTask)} onClick={() => onOpen(t)}
      draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_TASK, t.id); e.dataTransfer.effectAllowed = 'move' }}>
      <span className={styles.pillWords}>{t.owner_id && <span className={cx(styles.owner, mine ? styles.ownerYou : styles.ownerThem)}><Shape shape={((mine ? me : partner)?.shape as ShapeName) ?? 'circle'} size={12} /><span className="visually-hidden">{mine ? 'Yours: ' : `${partner?.display_name}: `}</span></span>}
      {t.title}</span>
    </button>
  )
}

const HOURS = 24
const HOUR = 48

const endOf = (x: Dated) => (x.end ?? new Date(x.start!.getTime() + 3_600_000)).getTime()
/** Things at the same time stand side by side instead of on top of each other. */
function lane(x: Dated, day: Dated[]): { left: string; right: string } | undefined {
  const together = day.filter((y) => y.start!.getTime() < endOf(x) && endOf(y) > x.start!.getTime())
  if (together.length < 2) return undefined
  const at = together.indexOf(x)
  return { left: `calc(${(at / together.length) * 100}% + 3px)`, right: `calc(${((together.length - at - 1) / together.length) * 100}% + 3px)` }
}

function Week({ start, onOpen }: { start: Date; onOpen: (e: EventDraft) => void }) {
  const { me, partner } = useSpace()
  const { between } = useDates()
  const busy = useBusy()
  const days = Array.from({ length: 7 }, (_, i) => plus(start, i))
  const from = isoDate(start)
  const to = isoDate(days[6]!)
  const all = useMemo(() => between(from, to), [between, from, to])
  const now = new Date()
  const place = (iv: Interval, day: Date) => {
    const open = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
    const a = Math.max(0, (iv.start.getTime() - open) / 3_600_000)
    const b = Math.min(HOURS, (iv.end.getTime() - open) / 3_600_000)
    return b > a ? { top: a * HOUR, height: Math.max(20, (b - a) * HOUR) } : null
  }
  const dropOn = useDrop()
  const menu = useEventMenu(onOpen)
  const hasBusy = busy.mine.length > 0 || busy.theirs.length > 0
  return (
    <div className={styles.week}>
      <div className={styles.weekHead}>
        <span />
        {days.map((d) => {
          const iso = isoDate(d)
          return (
            <div key={iso} className={cx(styles.weekDay, iso === today() && styles.today)}>
              <span className="label-m quiet">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <button type="button" className={styles.dayNumber} onClick={() => onOpen({ date: iso })} aria-label={`${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}. Add a date`}>{d.getDate()}</button>
              {all.filter((x) => x.date === iso && !x.start).map((x) => <EventPill key={x.key} d={x} onOpen={onOpen} />)}
            </div>
          )
        })}
      </div>
      <div className={styles.hours} ref={(el) => { if (el && !el.dataset.placed) { el.dataset.placed = '1'; el.scrollTop = 11 * HOUR } }}>
        <div className={styles.hourLabels} aria-hidden>{Array.from({ length: HOURS }, (_, h) => <span key={h} className="label-m quiet nums" style={{ height: HOUR }}>{h > 0 && new Date(2026, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' })}</span>)}</div>
        {days.map((d) => {
          const iso = isoDate(d)
          const timed = all.filter((x) => x.date === iso && x.start)
          return (
            <div key={iso} className={styles.column} {...dropOn(iso)} style={{ height: HOURS * HOUR, backgroundSize: `100% ${HOUR}px` }}
              onDoubleClick={(e) => {
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top
                const half = Math.floor((y / HOUR) * 2) / 2
                const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(half), (half % 1) * 60)
                onOpen({ start: s, end: new Date(s.getTime() + 2 * 3_600_000) })
              }}>
              {(['mine', 'theirs'] as const).map((side) => busy[side].map((b, i) => { const p = place(b, d); return p && <i key={`${side}${i}`} className={styles.busy} data-side={side} style={p} /> }))}
              {iso === today() && <i className={styles.nowLine} style={{ top: Math.max(0, (now.getHours() + now.getMinutes() / 60) * HOUR) }} />}
              {timed.map((x) => {
                const p = place({ start: x.start!, end: x.end ?? new Date(x.start!.getTime() + 3_600_000) }, d)
                return p && (
                  <ContextMenu key={x.key} label={x.title} actions={menu(x)}>
                    <button type="button" className={styles.block} style={{ ...p, ...lane(x, timed) }} onClick={() => onOpen({ event: x.event })}
                      draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_EVENT, x.event!.id); e.dataTransfer.effectAllowed = 'move' }}>
                      <span className="title-s">{x.title}</span><span className="body-s nums">{time(x.start!)}{x.place && `, ${x.place}`}</span>
                    </button>
                  </ContextMenu>
                )
              })}
            </div>
          )
        })}
      </div>
      <p className={cx('body-m quiet', styles.legend)}>
        {hasBusy ? <><span><i data-side="mine" />{me.display_name} is busy</span><span><i data-side="theirs" />{partner?.display_name ?? 'Your partner'} is busy</span></> : 'Connect your calendars and the times you are each busy show up here.'}
        <span className={styles.push}>Double-click a time to add a date</span>
      </p>
    </div>
  )
}
