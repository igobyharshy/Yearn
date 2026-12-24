import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fromIsoDate, isoDate, today, useToday } from './dates'
import { problemOf } from './query'
import { useHeld } from './held'
import { type Listed, useList, useListActions } from './rows'
import { useSpace } from './space'
import { must, supabase, toYearnError, type Tables, YearnError } from './supabase'

export type Task = Listed<'tasks'>
export type Event = Listed<'events'>
export type EventKind = 'date_night' | 'check_in' | 'visit' | 'special_day' | 'other'

// To-dos --------------------------------------------------------------------

export interface TaskGroups { due: Task[]; soon: Task[]; someday: Task[]; done: Task[] }

/** Due now, coming up, no date, and done. "Due" includes a check-in whose day has come. */
/** `held` stay in the group they were in, though they are done. */
export function groupTasks(tasks: Task[], day: string, held?: ReadonlySet<string>): TaskGroups {
  const groups: TaskGroups = { due: [], soon: [], someday: [], done: [] }
  for (const t of tasks) {
    if (t.done_at && !held?.has(t.id)) groups.done.push(t)
    else if ((t.due_on && t.due_on <= day) || (t.check_in_on && t.check_in_on <= day)) groups.due.push(t)
    else if (t.due_on || t.check_in_on) groups.soon.push(t)
    else groups.someday.push(t)
  }
  const when = (t: Task) => [t.due_on, t.check_in_on].filter(Boolean).sort()[0] ?? ''
  groups.due.sort((a, b) => when(a).localeCompare(when(b)))
  groups.soon.sort((a, b) => when(a).localeCompare(when(b)))
  groups.someday.sort((a, b) => b.created_at.localeCompare(a.created_at))
  groups.done.sort((a, b) => b.done_at!.localeCompare(a.done_at!))
  return groups
}

export function useTasks() {
  const { me } = useSpace()
  const list = useList('tasks')
  const actions = useListActions('tasks')
  const day = useToday()
  const [held, hold] = useHeld()
  const groups = useMemo(() => groupTasks(list.items, day, held), [list.items, day, held])
  return {
    ...list, groups, hold, ...actions,
    setDone: (t: Task, done: boolean) => actions.change(t.id, { done_at: done ? new Date().toISOString() : null, done_by: done ? me.id : null }),
  }
}

// Dates ---------------------------------------------------------------------

/** One thing on one day. Birthdays and your anniversary come from your profiles, so nobody has to type them in. */
export interface Dated {
  key: string
  kind: EventKind | 'birthday' | 'anniversary'
  title: string
  place?: string | null
  date: string
  start?: Date
  end?: Date
  yearly: boolean
  /** How many years, for a yearly day that has a beginning. */
  years?: number
  event?: Event
}

const pad = (n: number) => String(n).padStart(2, '0')
/** The same day in another year. 29 February becomes the 28th when there is no 29th. */
export function inYear(iso: string, year: number): string {
  const [, m, d] = iso.split('-').map(Number) as [number, number, number]
  const last = new Date(year, m, 0).getDate()
  return `${year}-${pad(m)}-${pad(Math.min(d, last))}`
}

interface Yearly { key: string; kind: Dated['kind']; title: string; from: string; counts: boolean; event?: Event }

export function datesBetween(events: Event[], extra: Yearly[], from: string, to: string): Dated[] {
  const found: Dated[] = []
  const yearly: Yearly[] = [...extra]
  for (const e of events) {
    if (e.starts_at) {
      const start = new Date(e.starts_at)
      const date = isoDate(start)
      if (date >= from && date <= to) {
        found.push({ key: e.id, kind: e.kind as EventKind, title: e.title, place: e.place, date, start, end: e.ends_at ? new Date(e.ends_at) : undefined, yearly: false, event: e })
      }
    } else if (e.on_date && e.yearly) yearly.push({ key: e.id, kind: e.kind as EventKind, title: e.title, from: e.on_date, counts: true, event: e })
    else if (e.on_date && e.on_date >= from && e.on_date <= to) found.push({ key: e.id, kind: e.kind as EventKind, title: e.title, place: e.place, date: e.on_date, yearly: false, event: e })
  }
  for (const y of yearly) {
    const began = Number(y.from.slice(0, 4))
    for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
      const date = inYear(y.from, year)
      if (date < from || date > to || date < y.from) continue
      found.push({ key: `${y.key}-${year}`, kind: y.kind, title: y.title, place: y.event?.place, date, yearly: true, years: y.counts && year > began ? year - began : undefined, event: y.event })
    }
  }
  return found.sort((a, b) => a.date.localeCompare(b.date) || (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0))
}

export function useDates() {
  const { me, partner, couple } = useSpace()
  const list = useList('events')
  const actions = useListActions('events')
  const extra = useMemo<Yearly[]>(() => [
    ...(me.birthday ? [{ key: 'my-birthday', kind: 'birthday' as const, title: 'Your birthday', from: me.birthday, counts: false }] : []),
    ...(partner?.birthday ? [{ key: 'their-birthday', kind: 'birthday' as const, title: `${partner.display_name}'s birthday`, from: partner.birthday, counts: false }] : []),
    ...(couple?.together_since ? [{ key: 'together', kind: 'anniversary' as const, title: 'Together', from: couple.together_since, counts: true }] : []),
  ], [me.birthday, partner, couple?.together_since])
  const between = useMemo(() => (from: string, to: string) => datesBetween(list.items, extra, from, to), [list.items, extra])
  const day = useToday()
  const ahead = useMemo(() => between(day, isoDate(new Date(Date.now() + 366 * 86_400_000))), [between, day])
  return { ...list, ...actions, between, ahead }
}

/** The same thing on another day, at the same time by the clock. */
export function movedTo(e: Pick<Event, 'on_date' | 'starts_at' | 'ends_at'>, day: string): Pick<Event, 'on_date' | 'starts_at' | 'ends_at'> {
  if (!e.starts_at) return { on_date: day, starts_at: null, ends_at: null }
  const from = new Date(e.starts_at)
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const start = new Date(y, m - 1, d, from.getHours(), from.getMinutes())
  const length = e.ends_at ? new Date(e.ends_at).getTime() - from.getTime() : null
  return { on_date: null, starts_at: start.toISOString(), ends_at: length === null ? null : new Date(start.getTime() + length).toISOString() }
}

export const daysUntil = (iso: string, from = today()) => Math.round((fromIsoDate(iso).getTime() - fromIsoDate(from).getTime()) / 86_400_000)

export function inDays(iso: string, from = today()): string {
  const n = daysUntil(iso, from)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n < 0 ? `${-n} days ago` : `In ${n} days`
}

/** The clock where someone is. */
export const clockIn = (timezone: string, at = new Date()) => {
  try { return at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: timezone }) } catch { return '' }
}
const hourIn = (timezone: string, at: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  return get('hour') + get('minute') / 60
}
export const sameClock = (a: string, b: string, at = new Date()) => a === b || hourIn(a, at) === hourIn(b, at)

// Free time -----------------------------------------------------------------

export interface Interval { start: Date; end: Date }
const SLOT = 30 * 60_000

/**
 * Stretches when neither of you has anything on: evenings in the week, most of the day at weekends, by the clock on this
 * device. If your partner is in another time zone, it also has to be a waking hour for them.
 */
export function freeTimes(busy: Interval[], options: { now: Date; days: number; theirTimezone?: string; shortest?: number }): Interval[] {
  const { now, days, theirTimezone, shortest = 90 } = options
  const found: Interval[] = []
  for (let n = 0; n < days; n++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n)
    const weekend = [0, 6].includes(day.getDay())
    const at = (h: number, m = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
    let run: Interval | null = null
    let best: Interval | null = null
    const close = () => {
      if (run && (!best || run.end.getTime() - run.start.getTime() > best.end.getTime() - best.start.getTime())) best = run
      run = null
    }
    for (let t = at(weekend ? 10 : 18).getTime(); t < at(22, 30).getTime(); t += SLOT) {
      const slot = { start: new Date(t), end: new Date(t + SLOT) }
      const hour = theirTimezone ? hourIn(theirTimezone, slot.start) : 12
      const free = slot.start >= now && hour >= 8 && hour < 22.5 && !busy.some((b) => b.start < slot.end && b.end > slot.start)
      if (!free) close()
      else if (run) run = { start: (run as Interval).start, end: slot.end }
      else run = slot
    }
    close()
    if (best && (best as Interval).end.getTime() - (best as Interval).start.getTime() >= shortest * 60_000) found.push(best)
  }
  return found
}

type BusyBlock = Tables['busy_blocks']['Row']

/** When each of you is busy, from connected calendars. Times only: the app never receives what a calendar entry is called. */
export function useBusy() {
  const { me, partner, couple } = useSpace()
  const query = useQuery({
    queryKey: ['plans', couple?.id, 'busy'],
    queryFn: async () => must(await supabase.from('busy_blocks').select('*').gte('ends_at', new Date(Date.now() - 7 * 86_400_000).toISOString()).order('starts_at').limit(1000)) as BusyBlock[],
    enabled: !!couple,
  })
  return useMemo(() => {
    const own = (id?: string) => (query.data ?? []).filter((b) => b.user_id === id).map((b) => ({ start: new Date(b.starts_at), end: new Date(b.ends_at) }))
    return { mine: own(me.id), theirs: own(partner?.id), isPending: query.isPending, error: problemOf(query) }
  }, [query, me.id, partner?.id])
}

export function useCalendarsConnected() {
  const { couple } = useSpace()
  return useQuery({
    queryKey: ['plans', couple?.id, 'connected'],
    queryFn: async () => must(await supabase.rpc('calendars_connected'))[0] as { mine: number; theirs: number; read_at: string | null },
    enabled: !!couple,
  })
}

export function useFreeTimes() {
  const { me, partner } = useSpace()
  const busy = useBusy()
  const { items } = useList('events')
  return useMemo(() => {
    const ours = items.flatMap((e) => (e.starts_at ? [{ start: new Date(e.starts_at), end: e.ends_at ? new Date(e.ends_at) : new Date(new Date(e.starts_at).getTime() + 2 * 3_600_000) }] : []))
    const away = partner && !sameClock(me.timezone, partner.timezone)
    return freeTimes([...busy.mine, ...busy.theirs, ...ours], { now: new Date(), days: 14, theirTimezone: away ? partner.timezone : undefined })
  }, [busy, items, me.timezone, partner])
}

// Calendars -----------------------------------------------------------------

export type Calendar = Tables['calendar_sources']['Row']

export function useCalendars() {
  const { couple } = useSpace()
  const query = useQuery({
    queryKey: ['plans', couple?.id, 'calendars'],
    queryFn: async () => must(await supabase.from('calendar_sources').select('*').order('created_at')) as Calendar[],
    enabled: !!couple,
  })
  return { ...query, error: problemOf(query) }
}

const CALENDAR_PROBLEMS: Record<string, string> = {
  host: 'Yearn can read private links from Google, Apple, Outlook, Fastmail, Proton and Yahoo calendars.',
  not_found: 'That link does not open a calendar any more. Copy it again from your calendar.',
  not_calendar: 'That link opens a web page, not a calendar. Look for one that ends in .ics.',
  too_large: 'That calendar is too large to read.',
  unreachable: 'That calendar did not answer. Yearn will try again later.',
}
export const calendarProblem = (code: string | null) => (code ? CALENDAR_PROBLEMS[code] ?? CALENDAR_PROBLEMS.unreachable! : null)

/** Asks the server to read both people's calendars. It answers with nothing but whether it worked. */
export async function readCalendars(force = false) {
  const { data, error } = await supabase.functions.invoke('calendar-sync', { body: { force } })
  if (error) throw error.name === 'FunctionsFetchError' ? toYearnError(error) : new YearnError('Your calendar could not be read just now. Try again in a moment.', 'server', true)
  return data as { read: number }
}

/** The link as the server will read it. Phones like to copy calendar links as `webcal:`. */
export function calendarLink(text: string): string | null {
  try {
    const url = new URL(text.trim().replace(/^webcals?:/i, 'https:'))
    return url.protocol === 'https:' ? url.toString() : null
  } catch { return null }
}

export function useCalendarActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: ['plans'] })
  const add = useMutation({
    mutationFn: async (v: { label: string; url: string }) => {
      must({ ...(await supabase.from('calendar_sources').insert(v)), data: true })
      await readCalendars(true)
    },
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => must({ ...(await supabase.from('calendar_sources').delete().eq('id', id)), data: true }),
    onSettled: refresh,
  })
  const read = useMutation({ mutationFn: () => readCalendars(true), onSettled: refresh })
  return { add, remove, read }
}
