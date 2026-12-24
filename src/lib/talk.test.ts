import { expect, it } from 'vitest'
import { restDay } from './talk'

const week = (done: string) => [...done].map((d, i) => ({ day: `2026-12-${18 + i}`, done: d === 'x' })) // Friday the 18th to Thursday the 24th
const today = '2026-12-24'

it('marks the day off only when it carried a run', () => {
  expect(restDay({ current: 5, rest_available: false, week: week('xxx.xx.') }, today)).toBe('2026-12-21')
  expect(restDay({ current: 6, rest_available: true, week: week('xxxxxx.') }, today)).toBeUndefined()
  // Nothing before the missed day, so there was no run to carry.
  expect(restDay({ current: 1, rest_available: false, week: week('.....x.') }, today)).toBeUndefined()
})
