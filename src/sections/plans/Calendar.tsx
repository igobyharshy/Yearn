import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import Next from '~icons/material-symbols/chevron-right-rounded'
import Previous from '~icons/material-symbols/chevron-left-rounded'
import { fromIsoDate, isoDate, today } from '@/lib/dates'
import { type Dated, type Interval, type Task, useBusy, useDates, useTasks } from '@/lib/plans'
import { useSpace } from '@/lib/space'
import { Button, Chips, cx, IconButton } from '@/ui'
import type { EventDraft } from './dialogs'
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

export function CalendarView({ onOpen, onTask }: { onOpen: (e: EventDraft) => void; onTask: (t: Task) => void }) {
  const [view, setView] = useState<'month' | 'week'>(() => (localStorage.getItem('yearn.calendar') === 'week' ? 'week' : 'month'))
  const [cursor, setCursor] = useState(() => fromIsoDate(today()))
  const move = (by: number) => setCursor((c) => (view === 'month' ? new Date(c.getFullYear(), c.getMonth() + by, 1) : plus(c, by * 7)))
  const start = view === 'month' ? weekStart(new Date(cursor.getFullYear(), cursor.getMonth(), 1)) : weekStart(cursor)
  const label = view === 'month' ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' }).formatRange(start, plus(start, 6))
  return (
    <div className={styles.calendar}>
      <header className={styles.calendarHead}>
        <h2 className="title-l" aria-live="polite">{label}</h2>
        <IconButton label={`Previous ${view}`} onPress={() => move(-1)}><Previous /></IconButton>
        <IconButton label={`Next ${view}`} onPress={() => move(1)}><Next /></IconButton>
        <Button look="text" size="s" onPress={() => setCursor(fromIsoDate(today()))}>Today</Button>
        <Chips label="View" value={view} onChange={(v) => { setView(v); localStorage.setItem('yearn.calendar', v) }} options={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }]} className={styles.viewPick} />
      </header>
      {view === 'month' ? <Month start={start} month={cursor.getMonth()} onOpen={onOpen} onTask={onTask} /> : <Week start={start} onOpen={onOpen} />}
    </div>
  )
}

const weekdays = (start: Date, style: 'short' | 'long' = 'short') => Array.from({ length: 7 }, (_, i) => plus(start, i).toLocaleDateString(undefined, { weekday: style }))

function Month({ start, month, onOpen, onTask }: { start: Date; month: number; onOpen: (e: EventDraft) => void; onTask: (t: Task) => void }) {
  const { between } = useDates()
  const { items: tasks } = useTasks()
  const grid = useRef<HTMLDivElement>(null)
  // Five weeks when that is enough, so the days are as tall as they can be.
  const weeks = plus(start, 35).getMonth() === month ? 6 : 5
  const days = Array.from({ length: weeks * 7 }, (_, i) => plus(start, i))
  const from = isoDate(start)
  const to = isoDate(days.at(-1)!)
  const byDay = useMemo(() => Map.groupBy(between(from, to), (d) => d.date), [between, from, to])
  const due = useMemo(() => Map.groupBy(tasks.filter((t) => t.due_on && !t.done_at), (t) => t.due_on!), [tasks])
  const now = today()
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
          const total = dates.length + todos.length
          return (
            <div key={iso} data-day={iso} className={cx(styles.day, d.getMonth() !== month && styles.outside, iso === now && styles.today)}
              onDoubleClick={(e) => e.target === e.currentTarget && onOpen({ date: iso })}>
              <button type="button" data-number tabIndex={iso === focusable ? 0 : -1} className={styles.dayNumber} onClick={() => onOpen({ date: iso })}
                aria-label={`${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}${total ? `, ${total} ${total === 1 ? 'thing' : 'things'}` : ''}. Add a date`}>{d.getDate()}</button>
              {dates.slice(0, total > 3 ? 2 : 3).map((x) => <EventPill key={x.key} d={x} onOpen={onOpen} />)}
              {todos.slice(0, Math.max(0, (total > 3 ? 2 : 3) - dates.length)).map((t) => <button type="button" key={t.id} className={cx(styles.pill, styles.pillTask)} onClick={() => onTask(t)}>{t.title}</button>)}
              {total > 3 && <span className={cx('label-m quiet', styles.more)}>{total - 2} more</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function EventPill({ d, onOpen }: { d: Dated; onOpen: (e: EventDraft) => void }) {
  return (
    <button type="button" className={styles.pill} data-kind={d.kind} disabled={!d.event} onClick={() => d.event && onOpen({ event: d.event })}>
      {titleOf(d)}{d.start && <span className="nums"> {time(d.start)}</span>}
    </button>
  )
}

const OPEN = 7
const HOURS = 17 // 7:00 to midnight
const HOUR = 48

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
    const open = new Date(day.getFullYear(), day.getMonth(), day.getDate(), OPEN).getTime()
    const a = Math.max(0, (iv.start.getTime() - open) / 3_600_000)
    const b = Math.min(HOURS, (iv.end.getTime() - open) / 3_600_000)
    return b > a ? { top: a * HOUR, height: Math.max(20, (b - a) * HOUR) } : null
  }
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
      <div className={styles.hours} ref={(el) => { if (el && !el.dataset.placed) { el.dataset.placed = '1'; el.scrollTop = 10 * HOUR } }}>
        <div className={styles.hourLabels} aria-hidden>{Array.from({ length: HOURS }, (_, h) => <span key={h} className="label-m quiet nums" style={{ height: HOUR }}>{h > 0 && new Date(2026, 0, 1, OPEN + h).toLocaleTimeString(undefined, { hour: 'numeric' })}</span>)}</div>
        {days.map((d) => {
          const iso = isoDate(d)
          return (
            <div key={iso} className={styles.column} style={{ height: HOURS * HOUR, backgroundSize: `100% ${HOUR}px` }}
              onDoubleClick={(e) => {
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top
                const half = Math.floor((y / HOUR) * 2) / 2
                const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), OPEN + Math.floor(half), (half % 1) * 60)
                onOpen({ start: s, end: new Date(s.getTime() + 2 * 3_600_000) })
              }}>
              {(['mine', 'theirs'] as const).map((side) => busy[side].map((b, i) => { const p = place(b, d); return p && <i key={`${side}${i}`} className={styles.busy} data-side={side} style={p} /> }))}
              {iso === today() && <i className={styles.nowLine} style={{ top: Math.max(0, (now.getHours() + now.getMinutes() / 60 - OPEN) * HOUR) }} />}
              {all.filter((x) => x.date === iso && x.start).map((x) => {
                const p = place({ start: x.start!, end: x.end ?? new Date(x.start!.getTime() + 3_600_000) }, d)
                return p && <button key={x.key} type="button" className={styles.block} style={p} onClick={() => onOpen({ event: x.event })}><span className="title-s">{x.title}</span><span className="body-s nums">{time(x.start!)}{x.place && `, ${x.place}`}</span></button>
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
