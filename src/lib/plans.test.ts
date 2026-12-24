import { expect, test } from 'vitest'
import { type Event, datesBetween, freeTimes, groupTasks, inYear, movedTo, type Task } from './plans'

const event = (v: Partial<Event>) => ({ id: 'e', kind: 'other', title: 'T', place: null, on_date: null, starts_at: null, ends_at: null, yearly: false, ...v }) as Event

test('a yearly day comes back every year and counts up, but not before it first happened', () => {
  const wedding = event({ on_date: '2020-06-14', yearly: true, kind: 'special_day' })
  expect(datesBetween([wedding], [], '2026-06-01', '2027-06-30').map((d) => [d.date, d.years])).toEqual([['2026-06-14', 6], ['2027-06-14', 7]])
  expect(datesBetween([wedding], [], '2019-01-01', '2020-12-31').map((d) => [d.date, d.years])).toEqual([['2020-06-14', undefined]])
})

test('29 February still happens in other years', () => {
  expect(inYear('2024-02-29', 2027)).toBe('2027-02-28')
  expect(inYear('2024-02-29', 2028)).toBe('2028-02-29')
})

test('to-dos fall into due, soon, someday and done', () => {
  const task = (v: Partial<Task>) => ({ id: 't', created_at: '2026-01-01', due_on: null, check_in_on: null, done_at: null, ...v }) as Task
  const g = groupTasks([task({ id: 'late', due_on: '2026-05-01' }), task({ id: 'check', due_on: '2026-07-01', check_in_on: '2026-06-01' }), task({ id: 'next', due_on: '2026-06-02' }), task({ id: 'some' }), task({ id: 'done', due_on: '2026-05-01', done_at: '2026-05-02' })], '2026-06-01')
  expect(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, (v as Task[]).map((t) => t.id)]))).toEqual({ due: ['late', 'check'], soon: ['next'], someday: ['some'], done: ['done'] })
})

test('free time is the longest stretch neither of you is busy', () => {
  const monday = new Date(2026, 5, 1, 9, 0)
  const at = (h: number, m = 0) => new Date(2026, 5, 1, h, m)
  expect(freeTimes([], { now: monday, days: 1 })).toEqual([{ start: at(18), end: at(22, 30) }])
  expect(freeTimes([{ start: at(19), end: at(19, 30) }], { now: monday, days: 1 })).toEqual([{ start: at(19, 30), end: at(22, 30) }])
  expect(freeTimes([{ start: at(19), end: at(21, 30) }], { now: monday, days: 1 }), 'an hour is too short').toEqual([])
  expect(freeTimes([], { now: at(21, 30), days: 1 }), 'the evening is nearly over').toEqual([])
})

test('free time is a waking hour for a partner far away', () => {
  const saturday = new Date(2026, 5, 6, 0, 0)
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone
  const all = freeTimes([], { now: saturday, days: 1, theirTimezone: here })
  expect(all[0]!.start.getHours()).toBe(10)
  for (const t of freeTimes([], { now: saturday, days: 1, theirTimezone: 'Pacific/Auckland' })) {
    const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Pacific/Auckland' }).format(t.start))
    expect(h).toBeGreaterThanOrEqual(8)
  }
})

test('moves a date to another day and keeps its time and length', () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 0, d, h, m).toISOString()
  expect(movedTo({ on_date: null, starts_at: at(5, 19, 30), ends_at: at(5, 22) }, '2026-01-09')).toEqual({ on_date: null, starts_at: at(9, 19, 30), ends_at: at(9, 22) })
  expect(movedTo({ on_date: '2026-01-05', starts_at: null, ends_at: null }, '2026-01-09')).toEqual({ on_date: '2026-01-09', starts_at: null, ends_at: null })
})
