/**
 * Opening a link that somebody typed. Only the calendar services people really use are allowed, by name, and the check
 * runs again on every redirect. So a link can never be pointed at an address inside Supabase or anyone's network.
 */
const HOSTS = [
  'calendar.google.com',
  'outlook.live.com', 'outlook.office365.com', 'outlook.office.com',
  'calendar.yahoo.com', 'calendars.icloud.com', 'user.fm', 'www.fastmail.com', 'app.fastmail.com',
  'calendar.proton.me',
]
const ICLOUD = /^p\d{1,4}-(caldav|calendars|calendarws)\.icloud\.com$/

const MAX_BYTES = 12 * 1024 * 1024
const TIMEOUT = 20_000

export class Refused extends Error {
  readonly code: string
  constructor(code: string) { super(code); this.code = code }
}

export function allowedAddress(link: string): URL {
  let url: URL
  try { url = new URL(link) } catch { throw new Refused('host') }
  const known = HOSTS.includes(url.hostname) || ICLOUD.test(url.hostname)
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !known) throw new Refused('host')
  return url
}

export async function readCalendar(link: string, get: typeof fetch = fetch): Promise<string> {
  let url = allowedAddress(link)
  const signal = AbortSignal.timeout(TIMEOUT)
  for (let hop = 0; hop < 4; hop++) {
    const response = await get(url, { redirect: 'manual', signal, headers: { Accept: 'text/calendar', 'User-Agent': 'calendar-reader' } })
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel()
      const next = response.headers.get('location')
      if (!next) throw new Refused('not_found')
      url = allowedAddress(new URL(next, url).toString())
      continue
    }
    if (!response.ok) {
      await response.body?.cancel()
      throw new Refused(response.status >= 500 || response.status === 429 ? 'unreachable' : 'not_found')
    }
    const text = await limited(response)
    if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new Refused('not_calendar')
    return text.replace(/^\uFEFF/, '')
  }
  throw new Refused('not_found')
}

async function limited(response: Response): Promise<string> {
  const reader = response.body!.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw new Refused('too_large')
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const p of parts) { all.set(p, at); at += p.byteLength }
  return new TextDecoder().decode(all)
}
