import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { fromIsoDate, isoDate, useToday } from './dates'
import { enqueue, type Job, onSent, registerSender, useOutbox } from './outbox'
import { problemOf, queryClient } from './query'
import { useHeld } from './held'
import { type Listed, useList, useListActions } from './rows'
import { useSpace } from './space'
import { must, supabase, type Tables } from './supabase'

export type Memory = Listed<'memories'>
export type Wish = Listed<'bucket_items'>
export type Checkin = Tables['checkins']['Row']

// Memories and wishes -------------------------------------------------------

/** Newest first, in months. */
export function byMonth(memories: Memory[]): { month: string; memories: Memory[] }[] {
  const sorted = [...memories].sort((a, b) => b.happened_on.localeCompare(a.happened_on) || b.created_at.localeCompare(a.created_at))
  const months: { month: string; memories: Memory[] }[] = []
  for (const m of sorted) {
    const month = m.happened_on.slice(0, 7)
    if (months.at(-1)?.month !== month) months.push({ month, memories: [] })
    months.at(-1)!.memories.push(m)
  }
  return months
}

/** A memory from this day in an earlier year. The latest one, if there are more. */
export const onThisDay = (memories: Memory[], day: string): Memory | undefined =>
  memories.filter((m) => m.happened_on.slice(5) === day.slice(5) && m.happened_on < day.slice(0, 4))
    .sort((a, b) => b.happened_on.localeCompare(a.happened_on))[0]

export function useMemories() {
  const list = useList('memories')
  const months = useMemo(() => byMonth(list.items), [list.items])
  return { ...list, months, ...useListActions('memories') }
}

export function useWishes() {
  const list = useList('bucket_items')
  const actions = useListActions('bucket_items')
  const [held, hold] = useHeld()
  const { open, done } = useMemo(() => ({
    open: list.items.filter((w) => !w.done_at || held.has(w.id)).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    done: list.items.filter((w) => w.done_at && !held.has(w.id)).sort((a, b) => b.done_at!.localeCompare(a.done_at!)),
  }), [list.items, held])
  return { ...list, open, done, hold, ...actions }
}

// The weekly check-in -------------------------------------------------------

export const CLOSENESS = ['Far apart', 'A little distant', 'All right', 'Close', 'Very close'] as const
export const ENERGY = ['Running on empty', 'Low', 'All right', 'Good', 'Full'] as const

/** The Monday a day belongs to. */
export function weekOf(day: string): string {
  const d = fromIsoDate(day)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return isoDate(d)
}

export interface Week { week: string; mine: Checkin | null; theirs: Checkin | null }
export type CheckinDraft = Pick<Checkin, 'closeness' | 'energy' | 'went_well' | 'want_more'>

registerSender<CheckinDraft & { week: string }>('checkin', async ({ coupleId, userId, payload }) => {
  const { week, ...values } = payload
  const added = await supabase.from('checkins').insert({ couple_id: coupleId, user_id: userId, week, ...values })
  if (!added.error) return
  if (added.error.code !== '23505') must({ ...added, data: true })
  must({ ...(await supabase.from('checkins').update(values).eq('couple_id', coupleId).eq('user_id', userId).eq('week', week)), data: true })
})
onSent((job) => { if (job.kind === 'checkin') void queryClient.invalidateQueries({ queryKey: ['us', job.coupleId] }) })

/** Every check-in this person may read. Their partner's is only in here for weeks they did themselves. */
export function useCheckins() {
  const { me, couple } = useSpace()
  const outbox = useOutbox()
  const thisWeek = weekOf(useToday())
  const query = useQuery({
    queryKey: ['us', couple?.id, 'checkins'],
    queryFn: async () => must(await supabase.from('checkins').select('*').eq('couple_id', couple!.id).order('week', { ascending: false })),
    enabled: !!couple,
  })
  const status = useQuery({
    queryKey: ['us', couple?.id, 'checkin-status', thisWeek],
    queryFn: async () => must(await supabase.rpc('checkin_status', { p_week: thisWeek }))[0]!,
    enabled: !!couple,
  })
  const job = outbox.find((j) => j.kind === 'checkin') as Job<CheckinDraft & { week: string }> | undefined
  const weeks = useMemo(() => {
    const found = new Map<string, Week>()
    const at = (week: string) => found.get(week) ?? found.set(week, { week, mine: null, theirs: null }).get(week)!
    for (const c of query.data ?? []) at(c.week)[c.user_id === me.id ? 'mine' : 'theirs'] = c
    if (job) at(job.payload.week).mine = { couple_id: job.coupleId, user_id: me.id, created_at: job.createdAt, ...job.payload }
    return [...found.values()].sort((a, b) => b.week.localeCompare(a.week))
  }, [query.data, job, me.id])
  const send = useCallback((week: string, draft: CheckinDraft) =>
    void enqueue({ id: crypto.randomUUID(), kind: 'checkin', userId: me.id, coupleId: couple!.id, payload: { week, ...draft } },
      (j) => j.kind === 'checkin' && (j.payload as { week: string }).week === week), [me.id, couple])
  const current = weeks.find((w) => w.week === thisWeek) ?? { week: thisWeek, mine: null, theirs: null }
  const error = problemOf(query)
  return {
    weeks, current, thisWeek, send, error, isPending: query.isPending && !error, refetch: () => { void query.refetch(); void status.refetch() },
    job, theyAreDone: !!status.data?.theirs || !!current.theirs,
  }
}

export interface Point { week: string; value: number }
const MORE = { closeness: ['closer', 'further apart'], energy: ['more energy', 'less energy'] } as const
/** How the latest week compares with about two before it, in words. A difference of less than half a mark is no difference. */
export function compared(points: Point[], what: 'closeness' | 'energy'): string {
  const now = points.at(-1)!
  const then = points.at(-3)!
  const weeks = Math.round((fromIsoDate(now.week).getTime() - fromIsoDate(then.week).getTime()) / (7 * 24 * 3_600_000))
  const ago = weeks === 2 ? 'two weeks ago' : `${weeks} weeks ago`
  const by = now.value - then.value
  if (Math.abs(by) < 0.5) return `About the same as ${ago}`
  return `${Math.abs(by) < 1.5 ? 'A little' : 'Much'} ${MORE[what][by > 0 ? 0 : 1]} than ${ago}`
}
/** One line for the two of you: the middle of your two marks, for weeks you both did. It never sets one against the other. */
export const trend = (weeks: Week[], what: 'closeness' | 'energy'): Point[] =>
  weeks.filter((w) => w.mine && w.theirs).map((w) => ({ week: w.week, value: (w.mine![what] + w.theirs![what]) / 2 })).reverse()
