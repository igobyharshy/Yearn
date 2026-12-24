import { useSyncExternalStore } from 'react'

/** Today as YYYY-MM-DD on this device. A day ends at 3 am, so a late answer still belongs to the evening before. */
export function today(now = new Date()): string {
  return isoDate(new Date(now.getTime() - 3 * 3600_000))
}

/** `today()` for a screen. An app left open overnight moves on to the new day by itself. */
export const useToday = () => useSyncExternalStore(watchDay, () => today())
function watchDay(changed: () => void) {
  const timer = setInterval(changed, 30_000)
  document.addEventListener('visibilitychange', changed)
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', changed) }
}

/** The date on the wall, which is not `today()` between midnight and 3 am. For the limits of a date field. */
export const calendarDay = () => isoDate(new Date())

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Reads YYYY-MM-DD as a local date. `new Date('2026-01-02')` would read it as UTC and can land on the day before. */
export function fromIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export const longDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' })
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000)
  if (Math.abs(minutes) < 1) return 'just now'
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute')
  if (Math.abs(minutes) < 60 * 24) return relative.format(Math.round(minutes / 60), 'hour')
  if (Math.abs(minutes) < 60 * 24 * 7) return relative.format(Math.round(minutes / 1440), 'day')
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
