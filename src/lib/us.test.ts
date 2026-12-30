import { describe, expect, it } from 'vitest'
import { byMonth, type Checkin, compared, type Memory, onThisDay, trend, weekOf } from './us'

const memory = (happened_on: string, id = happened_on) => ({ id, happened_on, created_at: `${happened_on}T10:00:00Z` }) as Memory
const checkin = (closeness: number) => ({ closeness, energy: 3 }) as Checkin

describe('weeks', () => {
  it('starts on Monday, also from a Sunday', () => {
    expect(weekOf('2026-12-24')).toBe('2026-12-21')
    expect(weekOf('2026-12-21')).toBe('2026-12-21')
    expect(weekOf('2026-12-27')).toBe('2026-12-21')
    expect(weekOf('2027-01-02')).toBe('2026-12-28')
  })
})

describe('memories', () => {
  it('groups by month, newest first', () => {
    const months = byMonth([memory('2026-11-02'), memory('2026-12-01'), memory('2026-11-20')])
    expect(months.map((m) => [m.month, m.memories.map((x) => x.id)])).toEqual([['2026-12', ['2026-12-01']], ['2026-11', ['2026-11-20', '2026-11-02']]])
  })
  it('finds the same day in an earlier year, never today itself', () => {
    const all = [memory('2024-12-24'), memory('2025-12-24'), memory('2026-12-24'), memory('2025-12-23')]
    expect(onThisDay(all, '2026-12-24')?.id).toBe('2025-12-24')
    expect(onThisDay([memory('2026-12-24')], '2026-12-24')).toBeUndefined()
  })
})

describe('trend', () => {
  it('uses only weeks both people did, oldest first', () => {
    const weeks = [
      { week: '2026-12-21', mine: checkin(4), theirs: null },
      { week: '2026-12-14', mine: checkin(4), theirs: checkin(5) },
      { week: '2026-12-07', mine: checkin(2), theirs: checkin(2) },
    ]
    expect(trend(weeks, 'closeness')).toEqual([{ week: '2026-12-07', value: 2 }, { week: '2026-12-14', value: 4.5 }])
  })
  it('says how you compare with a while ago', () => {
    const at = (week: string, value: number) => ({ week, value })
    expect(compared([at('2026-12-07', 3), at('2026-12-14', 2), at('2026-12-21', 4)], 'closeness')).toBe('A little closer than two weeks ago')
    expect(compared([at('2026-11-23', 4), at('2026-12-14', 2), at('2026-12-21', 2)], 'energy')).toBe('Much less energy than 4 weeks ago')
    expect(compared([at('2026-12-07', 3), at('2026-12-14', 5), at('2026-12-21', 3)], 'closeness')).toBe('About the same as two weeks ago')
  })
})
