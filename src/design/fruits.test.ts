import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FACES, FRUIT_COLORS, FRUITS, fruitOf, suggestFruit } from './fruits'

describe('fruits', () => {
  it('has the same ones the database allows', () => {
    const file = readdirSync('supabase/migrations').find((f) => f.endsWith('_fruits.sql'))!
    const sql = readFileSync(`supabase/migrations/${file}`, 'utf8')
    for (const [column, list] of [['fruit', FRUITS], ['face', FACES], ['fruit_color', FRUIT_COLORS]] as const) {
      const allowed = sql.match(new RegExp(`check \\(${column} in \\(([^)]*)\\)`))![1]!.match(/\w+/g)
      expect(allowed).toEqual(list.map((x) => x.id))
    }
  })
  it('shows a fruit for a profile kept from before, or from a newer version', () => {
    expect(fruitOf({})).toEqual({ fruit: 'peach', face: 'happy', color: 'peach' })
    expect(fruitOf({ fruit: 'durian', face: 'wink', fruit_color: 'blue' })).toEqual({ fruit: 'peach', face: 'wink', color: 'blue' })
  })
  it('always suggests the same fruit to the same person', () => {
    const id = '3f2b8c1d-0000-4000-8000-000000000000'
    expect(suggestFruit(id)).toEqual(suggestFruit(id))
    expect(new Set(Array.from({ length: 64 }, (_, i) => JSON.stringify(suggestFruit(i.toString(16).padStart(8, '0'))))).size).toBe(64)
  })
})
