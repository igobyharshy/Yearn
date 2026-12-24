import { fromIsoDate, today } from './dates'
import { inDays, type Task, useTasks } from './plans'
import { type Repair, useRepairs } from './repair'
import { useSpace } from './space'
import { type Conversation, conversations, needsYou, useInbox } from './talk'
import { useCheckins } from './us'

export type NeedKind = 'repair' | 'talk' | 'checkin' | 'task'
export interface Need { id: string; kind: NeedKind; title: string; note: string; href: string }

interface From {
  day: string; name: string; repairs: Repair[]; talks: Conversation[]; tasks: Task[]
  checkin: { mine: boolean; theirs: boolean } | null
}

/** One line however many there are, and never what they are about: Today is the screen other people see over your shoulder. */
function repairNeed([first, ...more]: Repair[]): Need[] {
  if (!first) return []
  if (more.length) return [{ id: 'repair', kind: 'repair', title: 'Repair', note: `${more.length + 1} waiting for you`, href: '/repair' }]
  const note = { settled: 'Time to look back', writing: 'Write your side', listening: 'Read, and say it back', agreeing: 'Agree on one step', closed: '' }[first.status]
  return [{ id: first.id, kind: 'repair', title: 'Repair', note, href: `/repair/${first.id}` }]
}

/**
 * Everything waiting for you, most tender first. It only collects: whose turn it is was decided by the database, and a
 * day by whoever set it.
 */
export function needs({ day, name, repairs, talks, tasks, checkin }: From): Need[] {
  const weekend = [5, 6, 0].includes(fromIsoDate(day).getDay())
  return [
    ...repairNeed(repairs.filter((r) => r.turn === 'me')),
    ...(checkin && !checkin.mine && (checkin.theirs || weekend)
      ? [{ id: 'checkin', kind: 'checkin', title: 'How was your week?', note: checkin.theirs ? `${name} has checked in` : 'Weekly check-in', href: '/us/check-in' } satisfies Need] : []),
    ...talks.filter(needsYou).map((c): Need => ({
      id: c.id, kind: 'talk', title: c.title, href: c.href, note: c.status === 'your_turn' ? `${name} has answered` : c.unread > 1 ? `${c.unread} new` : 'New for you',
    })),
    ...tasks.map((t): Need => ({
      id: t.id, kind: 'task', title: t.title, href: '/plans',
      note: t.due_on && t.due_on <= day ? (t.due_on === day ? 'Due today' : `Was due ${inDays(t.due_on, day).toLowerCase()}`) : 'How did it go?',
    })),
  ]
}

export function useNeeds(): Need[] {
  const { me, partner } = useSpace()
  const day = today()
  const inbox = useInbox()
  const repairs = useRepairs()
  const checkins = useCheckins()
  const { groups } = useTasks()
  return needs({
    day, name: partner?.display_name ?? 'Your partner',
    repairs: repairs.items,
    // Today's question is already on the screen.
    talks: conversations(inbox.items.filter((i) => !(i.source === 'daily' && i.day === day))),
    tasks: groups.due.filter((t) => t.owner_id !== partner?.id || t.owner_id === me.id || !partner),
    checkin: checkins.isPending || checkins.error || !partner ? null : { mine: !!checkins.current.mine, theirs: checkins.theyAreDone },
  })
}
