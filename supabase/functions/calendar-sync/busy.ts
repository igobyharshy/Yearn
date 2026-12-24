import ICAL from 'ical.js'

export interface Block { start: Date; end: Date }

const MAX_BLOCKS = 1500
const MAX_REPEATS = 20_000

/**
 * The busy times in a calendar file between two moments, joined where they touch. It reads start, end and whether the
 * entry blocks time. It never looks at a title, a place or a guest, so none of that can be stored or logged by mistake.
 */
export function busyTimes(text: string, from: Date, to: Date): Block[] {
  const calendar = new ICAL.Component(ICAL.parse(text))
  if (calendar.name !== 'vcalendar') throw new Error('not a calendar')
  for (const zone of calendar.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(zone)

  const found: Block[] = []
  const add = (start: Date, end: Date) => {
    if (end > start && end > from && start < to) found.push({ start: start < from ? from : start, end: end > to ? to : end })
  }
  const all = calendar.getAllSubcomponents('vevent')
  const changed = new Map<string, InstanceType<typeof ICAL.Component>[]>()
  for (const e of all) {
    if (!e.hasProperty('recurrence-id')) continue
    const id = String(e.getFirstPropertyValue('uid'))
    changed.set(id, [...(changed.get(id) ?? []), e])
  }

  let steps = 0
  for (const component of all) {
    if (component.hasProperty('recurrence-id')) continue
    try {
      const event = new ICAL.Event(component, { strictExceptions: false, exceptions: [] })
      for (const c of changed.get(event.uid) ?? []) event.relateException(new ICAL.Event(c))
      if (!event.isRecurring()) {
        if (blocks(component, event)) add(event.startDate.toJSDate(), event.endDate.toJSDate())
        continue
      }
      const times = event.iterator()
      for (let next = times.next(); next; next = times.next()) {
        if (++steps > MAX_REPEATS) break
        const day = event.getOccurrenceDetails(next)
        const start = day.startDate.toJSDate()
        if (start >= to) break
        if (blocks(day.item.component, day.item)) add(start, day.endDate.toJSDate())
      }
    } catch {
      // One entry this library cannot read should not lose the rest of the calendar.
    }
  }
  return join(found).slice(0, MAX_BLOCKS)
}

function blocks(component: InstanceType<typeof ICAL.Component>, event: InstanceType<typeof ICAL.Event>): boolean {
  if (String(component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED') return false
  const shows = component.getFirstPropertyValue('transp')
  if (String(shows ?? '').toUpperCase() === 'TRANSPARENT') return false
  // Birthdays and holidays last all day and rarely take the evening. They count only when marked as busy.
  if (event.startDate?.isDate) return String(shows ?? '').toUpperCase() === 'OPAQUE'
  return true
}

export function join(list: Block[]): Block[] {
  const sorted = [...list].sort((a, b) => a.start.getTime() - b.start.getTime())
  const out: Block[] = []
  for (const b of sorted) {
    const last = out.at(-1)
    if (last && b.start <= last.end) last.end = b.end > last.end ? b.end : last.end
    else out.push({ ...b })
  }
  return out
}
