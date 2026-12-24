import { expect, test } from 'vitest'
import { busyTimes } from './busy'
import { allowedAddress, readCalendar, Refused } from './fetch'

const calendar = (...events: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//EN',
  'BEGIN:VTIMEZONE', 'TZID:Europe/Lisbon',
  'BEGIN:STANDARD', 'DTSTART:19701025T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'END:STANDARD',
  'BEGIN:DAYLIGHT', 'DTSTART:19700329T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'END:DAYLIGHT',
  'END:VTIMEZONE', ...events, 'END:VCALENDAR'].join('\r\n')
const event = (uid: string, ...lines: string[]) => ['BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20260101T000000Z', 'SUMMARY:Secret title', ...lines, 'END:VEVENT'].join('\r\n')
const read = (from: string, to: string, ...events: string[]) =>
  busyTimes(calendar(...events), new Date(from), new Date(to)).map((b) => `${b.start.toISOString().slice(0, 16)}/${b.end.toISOString().slice(11, 16)}`)

test('a repeating event follows its own time zone, across the clock change', () => {
  expect(read('2026-03-23T00:00Z', '2026-04-06T00:00Z', event('a', 'DTSTART;TZID=Europe/Lisbon:20260325T180000', 'DTEND;TZID=Europe/Lisbon:20260325T190000', 'RRULE:FREQ=WEEKLY')))
    .toEqual(['2026-03-25T18:00/19:00', '2026-04-01T17:00/18:00'])
})

test('moved, skipped and cancelled days are respected', () => {
  expect(read('2026-06-01T00:00Z', '2026-06-06T00:00Z',
    event('b', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z', 'RRULE:FREQ=DAILY;COUNT=5', 'EXDATE:20260602T090000Z'),
    event('b', 'RECURRENCE-ID:20260603T090000Z', 'DTSTART:20260603T150000Z', 'DTEND:20260603T160000Z'),
    event('b', 'RECURRENCE-ID:20260604T090000Z', 'DTSTART:20260604T090000Z', 'DTEND:20260604T100000Z', 'STATUS:CANCELLED')))
    .toEqual(['2026-06-01T09:00/10:00', '2026-06-03T15:00/16:00', '2026-06-05T09:00/10:00'])
})

test('free entries and all-day birthdays do not block an evening, a day marked busy does', () => {
  expect(read('2026-06-01T00:00Z', '2026-06-30T00:00Z',
    event('c', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z', 'TRANSP:TRANSPARENT'),
    event('d', 'DTSTART;VALUE=DATE:20260602', 'DTEND;VALUE=DATE:20260603'))).toEqual([])
  expect(read('2026-06-01T00:00Z', '2026-06-30T00:00Z', event('e', 'DTSTART;VALUE=DATE:20260602', 'DTEND;VALUE=DATE:20260603', 'TRANSP:OPAQUE'))).toHaveLength(1)
})

test('overlapping times become one block, and an endless daily event stays within the window', () => {
  expect(read('2026-06-01T00:00Z', '2026-06-02T00:00Z',
    event('f', 'DTSTART:20260601T090000Z', 'DTEND:20260601T103000Z'), event('g', 'DTSTART:20260601T100000Z', 'DTEND:20260601T110000Z'))).toEqual(['2026-06-01T09:00/11:00'])
  expect(read('2026-06-01T00:00Z', '2026-06-04T00:00Z', event('h', 'DTSTART:20200101T090000Z', 'DTEND:20200101T100000Z', 'RRULE:FREQ=DAILY'))).toHaveLength(3)
})

test('only calendar services can be opened', () => {
  expect(allowedAddress('https://calendar.google.com/calendar/ical/x/basic.ics').hostname).toBe('calendar.google.com')
  expect(allowedAddress('https://p72-caldav.icloud.com/published/2/x').hostname).toBe('p72-caldav.icloud.com')
  for (const bad of ['http://calendar.google.com/x', 'https://127.0.0.1/x', 'https://169.254.169.254/latest', 'https://calendar.google.com.evil.test/x', 'https://evil.test/?calendar.google.com',
    'https://user:pass@calendar.google.com/x', 'https://calendar.google.com:8443/x', 'https://p1-caldav.icloud.com.evil.test/', 'file:///etc/passwd', 'nonsense']) {
    expect(() => allowedAddress(bad), bad).toThrow(Refused)
  }
})

test('a redirect is checked again, and a web page is not taken for a calendar', async () => {
  const link = 'https://calendar.google.com/x.ics'
  const asked: string[] = []
  const to = (location: string) => (async (u: URL) => { asked.push(String(u)); return new Response(null, { status: 302, headers: { location } }) }) as unknown as typeof fetch
  await expect(readCalendar(link, to('http://169.254.169.254/'))).rejects.toMatchObject({ code: 'host' })
  expect(asked).toEqual([link])
  await expect(readCalendar(link, to('/x.ics'))).rejects.toMatchObject({ code: 'not_found' })
  await expect(readCalendar(link, (async () => new Response('<html>')) as unknown as typeof fetch)).rejects.toMatchObject({ code: 'not_calendar' })
  await expect(readCalendar(link, (async () => new Response('no', { status: 404 })) as unknown as typeof fetch)).rejects.toMatchObject({ code: 'not_found' })
  const big = new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(1024 * 1024).fill(65)) } })
  await expect(readCalendar(link, (async () => new Response(big)) as unknown as typeof fetch)).rejects.toMatchObject({ code: 'too_large' })
})
