import { fromIsoDate } from '@/lib/dates'
import type { Dated } from '@/lib/plans'

export const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

export function whenLine(d: Dated): string {
  const day = fromIsoDate(d.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' })
  return d.start ? `${day}, ${time(d.start)}${d.end ? `–${time(d.end)}` : ''}` : day
}

/** "Together" on its own says little, so a yearly day carries its count. */
export const titleOf = (d: Dated) => (d.kind === 'anniversary' ? (d.years ? `${d.years} ${d.years === 1 ? 'year' : 'years'} together` : 'The day you began') : d.title)
