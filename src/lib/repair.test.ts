import { expect, it } from 'vitest'
import { untilPauseEnds } from './repair'

const now = Date.parse('2026-12-24T12:00:00Z')

it('looks again when the first pause ends, and not at all without one', () => {
  expect(untilPauseEnds(undefined, now)).toBe(false)
  expect(untilPauseEnds([{ pause_until: null }, { pause_until: '2026-12-24T11:00:00Z' }], now)).toBe(false)
  expect(untilPauseEnds([{ pause_until: '2026-12-24T14:00:00Z' }, { pause_until: '2026-12-24T12:20:00Z' }], now)).toBe(20 * 60_000 + 1000)
  // A timer cannot hold a very long wait, so it never asks for more than a day.
  expect(untilPauseEnds([{ pause_until: '2027-03-01T12:00:00Z' }], now)).toBe(24 * 3600_000)
})
