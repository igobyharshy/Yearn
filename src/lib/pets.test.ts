import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { IN_WATER, KINDS, LOOKS, petPixels, SIZE } from '@/pets/sprites'
import { FOODS, OUTFITS } from '@/pets/extras'
import { FIRST_TANK, homeOf, HOMES, ORNAMENTS, PLANTS, SANDS, tankOf, WATERS } from '@/pets/scenes'
import { ACTIVITIES } from '@/pets/activities'
import { bedOf, Life } from '@/pets/life'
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
  const base = { things: [] as string[], places: {}, prices: { pet: 60, tank: 80 } }
  const one = [{ kind: 'cat' }] as Pet[]
  it('is nothing for the first, with its tank', () => expect(costOf('fish', { ...base, pets: [] })).toEqual({ pet: 0, tank: 0 }))
  it('has a tank in it when they need one', () => expect(costOf('fish', { ...base, pets: one })).toEqual({ pet: 60, tank: 80 }))
  it('and otherwise not', () => {
    expect(costOf('fish', { ...base, pets: one, things: ['tank'] }).tank).toBe(0)
    expect(costOf('fox', { ...base, pets: one }).tank).toBe(0)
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
  it('has one for everything in the shop, and no others', () => {
    const file = readdirSync('supabase/migrations').find((f) => f.endsWith('_pets.sql'))!
    const sold = [...readFileSync(`supabase/migrations/${file}`, 'utf8').matchAll(/\('([a-z]+:[a-z]+)', '([a-z]+)', \d+\)/g)].map((m) => `${m[2]} ${m[1]}`)
    const drawn = [
      ...Object.entries(OUTFITS).map(([id, o]) => `${o.on} ${o.on}:${id}`),
      ...Object.entries({ food: FOODS, home: HOMES, water: WATERS, sand: SANDS, plants: PLANTS, ornament: ORNAMENTS }).flatMap(([spot, all]) => Object.keys(all).map((id) => `${spot} ${spot}:${id}`)),
    ]
    expect(drawn.sort()).toEqual(sold.sort())
  })
  it('falls back to what everybody has', () => {
    expect(homeOf('castle-in-the-sky')).toBe('room')
    expect(tankOf({})).toEqual(FIRST_TANK)
    expect(tankOf({ water: 'lava', plants: null, right: 'duck' })).toEqual({ ...FIRST_TANK, plants: null, right: 'duck' })
  })
})

describe('what pets do', () => {
  it('gives every kind something of its own, with ids that differ', () => {
    for (const kind of KINDS) {
      const ids = ACTIVITIES[kind].map((a) => a.id)
      expect(ids.length, kind).toBeGreaterThanOrEqual(2)
      expect(new Set(ids).size, kind).toBe(ids.length)
    }
  })
  it('has a bed for each of ten, inside the picture', () => {
    for (let n = 1; n <= 10; n++) {
      const beds = Array.from({ length: n }, (_, i) => bedOf(i, n))
      expect(new Set(beds.map((b) => `${b.x} ${b.back}`)).size).toBe(n)
      expect(beds.every((b) => b.x >= 16 && b.x <= 152)).toBe(true)
    }
  })
  it('walks to bed and sleeps, and wakes when called', () => {
    const modes: string[] = []
    const pet = new Life('dog', 'golden', 84, 0, () => {}, (m) => modes.push(m))
    pet.bed = bedOf(0, 1)
    pet.sleep(0)
    for (let t = 0; t < 5; t += 0.05) pet.step(t)
    expect([pet.mode, pet.x]).toEqual(['sleep', pet.bed.x])
    pet.call(5)
    for (let t = 5; t < 6.5; t += 0.05) pet.step(t)
    expect(modes.slice(0, 4)).toEqual(['tobed', 'sleep', 'speak', 'idle'])
  })
})
