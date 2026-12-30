import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { IN_WATER, KINDS, LOOKS, petPixels, SIZE } from '@/pets/sprites'
import { costOf, type Pet, wellbeing } from './pets'

const hour = 3_600_000
const now = Date.parse('2026-12-30T12:00:00Z')
const ago = (h: number) => new Date(now - h * hour).toISOString()

describe('how a pet is doing', () => {
  const pet = (at: string | null) => ({ fed_at: at, petted_at: at, cleaned_at: at })
  it('is full after eating, and hungry a day later', () => {
    expect(wellbeing(pet(ago(0)), 'feed', now)).toMatchObject({ level: 1, words: 'Full' })
    expect(wellbeing(pet(ago(13)), 'feed', now).words).toBe('Could eat')
    expect(wellbeing(pet(ago(25)), 'feed', now).words).toBe('Hungry')
  })
  it('never gets worse than that, however long it takes', () => expect(wellbeing(pet(ago(9999)), 'clean', now)).toMatchObject({ level: 0.1, words: 'Ready for a bath' }))
  it('likes everything on its first day', () => expect(wellbeing(pet(null), 'pet', now)).toMatchObject({ level: 0.1, words: 'Would love a cuddle' }))
  it('is fine when a clock runs behind', () => expect(wellbeing(pet(ago(-1)), 'feed', now).level).toBe(1))
})

describe('what a pet costs', () => {
  const prices = { pet: 60, tank: 80 }
  const one = [{ kind: 'cat' }] as Pet[]
  it('is nothing for the first, with its tank', () => expect(costOf('fish', { pets: [], tank: false, prices })).toEqual({ pet: 0, tank: 0 }))
  it('has a tank in it when they need one', () => expect(costOf('fish', { pets: one, tank: false, prices })).toEqual({ pet: 60, tank: 80 }))
  it('and otherwise not', () => {
    expect(costOf('fish', { pets: one, tank: true, prices }).tank).toBe(0)
    expect(costOf('fox', { pets: one, tank: false, prices }).tank).toBe(0)
  })
})

describe('the pictures', () => {
  it('has one for every type the database knows, and no others', () => {
    const file = readdirSync('supabase/migrations').find((f) => f.endsWith('_pets.sql'))!
    const known = [...readFileSync(`supabase/migrations/${file}`, 'utf8').matchAll(/\('([a-z]+)', '([a-z-]+)', (true|false)\)/g)].map((m) => m.slice(1).join())
    expect(KINDS.flatMap((k) => LOOKS[k].map((l) => [k, l.id, IN_WATER.has(k)].join())).sort()).toEqual(known.sort())
  })
  it('stays inside its frame, and every type looks different', () => {
    const seen = new Set<string>()
    for (const kind of KINDS) for (const { id } of LOOKS[kind]) {
      const pixels = petPixels(kind, id)
      expect(pixels.every(([x, y]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE)).toBe(true)
      expect(petPixels(kind, id, true), 'its eyes can close').not.toEqual(pixels)
      seen.add(JSON.stringify(pixels))
    }
    expect(seen.size).toBe(70)
  })
})
