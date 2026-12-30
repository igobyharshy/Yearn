import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { WearSpot } from '@/pets/extras'
import { homeOf, type Tank, tankOf } from '@/pets/scenes'
import { IN_WATER, isKind, type PetKind } from '@/pets/sprites'
import { problemOf, queryClient } from './query'
import { useSpace } from './space'
import { must, supabase, type Tables } from './supabase'

export type Pet = Omit<Tables['pets']['Row'], 'kind'> & { kind: PetKind }
export type Care = 'feed' | 'pet' | 'clean'
export const MOST_PETS = 10
export const NAME_LENGTH = 20

const AT = { feed: 'fed_at', pet: 'petted_at', clean: 'cleaned_at' } as const
/** Hours until a pet would like it again. Nothing happens to one that has to wait. */
const LASTS: Record<Care, number> = { feed: 24, pet: 18, clean: 72 }
const WORDS: Record<Care, readonly [string, string, string]> = {
  feed: ['Full', 'Could eat', 'Hungry'],
  pet: ['Happy', 'Likes company', 'Would love a cuddle'],
  clean: ['Clean', 'A little dusty', 'Ready for a bath'],
}

/** How a pet is doing in one way: a level from 0.1 to 1, and the same in words. */
export function wellbeing(pet: Pick<Pet, 'fed_at' | 'petted_at' | 'cleaned_at'>, how: Care, now: number) {
  const at = pet[AT[how]]
  const gone = at ? Math.max(0, now - Date.parse(at)) / 3_600_000 / LASTS[how] : 1
  return { at, level: Math.max(0.1, 1 - gone), words: WORDS[how][gone < 0.5 ? 0 : gone < 1 ? 1 : 2] }
}

/** A shop id is a spot and a name, such as `head:crown`. */
const nameOf = (id: string | null) => id && id.slice(id.indexOf(':') + 1)
export type Place = 'home' | keyof Tank
export interface Home {
  pets: Pet[]
  /** What they have bought. What costs nothing is not in here, and is theirs too. */
  things: string[]
  prices: Record<string, number>
  places: Partial<Record<Place, string | null>>
}
export const hasTank = (h: Home) => h.things.includes('tank')
export const owns = (h: Home, id: string) => h.prices[id] === 0 || h.things.includes(id)
export const homeIn = (h: Home) => homeOf(nameOf(h.places.home ?? null))
export const tankIn = (h: Home) => tankOf(Object.fromEntries(Object.entries(h.places).map(([spot, id]) => [spot, nameOf(id)])))
const worn = new WeakMap<object, Partial<Record<WearSpot, string | null>>>()
/** What a pet has on. The same object for the same pet, so a picture is only drawn again when something changed. */
export function wornBy(p: Pick<Pet, WearSpot>) {
  let on = worn.get(p)
  if (!on) worn.set(p, (on = { head: nameOf(p.head), neck: nameOf(p.neck), eyes: nameOf(p.eyes) }))
  return on
}

/** What bringing this kind home costs now. The first pet is free, and so is its tank. The database checks the same. */
export function costOf(kind: PetKind, home: Home): { pet: number; tank: number } {
  const { pets, prices } = home
  if (!pets.length) return { pet: 0, tank: 0 }
  return { pet: prices.pet ?? 0, tank: IN_WATER.has(kind) && !hasTank(home) ? prices.tank ?? 0 : 0 }
}

/** The pets, the tank and the coins the two of you share. */
export function usePets() {
  const { couple } = useSpace()
  const home = useQuery({
    queryKey: ['pets', couple?.id, 'home'],
    queryFn: async (): Promise<Home> => {
      const [pets, things, shop, places] = await Promise.all([
        supabase.from('pets').select('*').eq('couple_id', couple!.id).order('created_at'),
        supabase.from('pet_things').select('thing').eq('couple_id', couple!.id),
        supabase.from('pet_shop').select('*'),
        supabase.from('pet_places').select('spot, thing').eq('couple_id', couple!.id),
      ])
      return {
        // An app from before a new kind of pet was added cannot draw it.
        pets: must(pets).filter((p): p is Pet => isKind(p.kind)),
        things: must(things).map((t) => t.thing),
        prices: Object.fromEntries(must(shop).map((s) => [s.id, s.price])),
        places: Object.fromEntries(must(places).map((p) => [p.spot, p.thing])),
      }
    },
    enabled: !!couple,
  })
  // Under `talk`, because answers are what earns them.
  const coins = useQuery({
    queryKey: ['talk', couple?.id, 'coins'],
    queryFn: async () => must(await supabase.rpc('our_coins')),
    enabled: !!couple,
  })
  const error = problemOf(home)
  return { home: home.data, coins: coins.data, error, isPending: home.isPending && !error, refetch: () => { void home.refetch(); void coins.refetch() } }
}

const refetchAll = (coupleId: string) => Promise.all([
  queryClient.invalidateQueries({ queryKey: ['pets', coupleId] }),
  queryClient.invalidateQueries({ queryKey: ['talk', coupleId, 'coins'] }),
])

export interface NewPet { id: string; kind: PetKind; type: string; name: string; cost: number }
export function useAdopt() {
  const { couple } = useSpace()
  return useMutation({
    mutationFn: async (p: NewPet) => {
      must({ ...(await supabase.rpc('adopt_pet', { p_id: p.id, p_kind: p.kind, p_type: p.type, p_name: p.name, p_cost: p.cost })), data: true })
    },
    onSuccess: () => refetchAll(couple!.id),
    // The price or the coins on the screen may have been out of date. Without a connection this waits, so nothing waits for it.
    onError: () => void refetchAll(couple!.id),
  })
}

/** Buy something to keep, and use it straight away. */
export function useBuy() {
  const { couple } = useSpace()
  return useMutation({
    mutationFn: async ({ id, cost }: { id: string; cost: number }) => { must({ error: (await supabase.rpc('buy_pet_thing', { p_thing: id, p_cost: cost })).error, data: true }) },
    onSuccess: () => refetchAll(couple!.id),
    onError: () => void refetchAll(couple!.id),
  })
}
export function useTreat() {
  const { couple } = useSpace()
  return useMutation({
    mutationFn: async (t: { id: string; pet: string; food: string; cost: number }) => { must({ error: (await supabase.rpc('treat_pet', { p_id: t.id, p_pet: t.pet, p_food: t.food, p_cost: t.cost })).error, data: true }) },
    onSuccess: () => refetchAll(couple!.id),
    onError: () => void refetchAll(couple!.id),
  })
}

/** Change something at home on the screen at once, and put it back if that did not work. */
function useHomeChange<V>(send: (v: V) => PromiseLike<{ error: unknown }>, change: (h: Home, v: V) => Home) {
  const { couple } = useSpace()
  const key = ['pets', couple?.id, 'home']
  return useMutation({
    mutationFn: async (v: V) => { must({ error: (await send(v)).error, data: true }) },
    onMutate: async (v: V) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<Home>(key)
      queryClient.setQueryData<Home>(key, (h) => h && change(h, v))
      return before
    },
    onError: (_e, _v, before) => void queryClient.setQueryData(key, before),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  })
}
const withPet = (h: Home, id: string, values: Partial<Pet>): Home => ({ ...h, pets: h.pets.map((p) => (p.id === id ? { ...p, ...values } : p)) })

export const useCare = () => useHomeChange<{ id: string; how: Care }>(
  ({ id, how }) => supabase.rpc('care_for_pet', { p_pet: id, p_how: how }),
  (h, { id, how }) => withPet(h, id, { [AT[how]]: new Date().toISOString() }),
)
export const useRenamePet = () => useHomeChange<{ id: string; name: string; type: string }>(
  ({ id, name, type }) => supabase.from('pets').update({ name, type }).eq('id', id),
  (h, { id, name, type }) => withPet(h, id, { name, type }),
)
/** Null takes it off. The types that Supabase makes do not know that a parameter can be null. */
export const useDress = () => useHomeChange<{ id: string; spot: WearSpot; thing: string | null }>(
  ({ id, spot, thing }) => supabase.rpc('dress_pet', { p_pet: id, p_spot: spot, p_thing: thing as string }),
  (h, { id, spot, thing }) => withPet(h, id, { [spot]: thing }),
)
export const usePlace = () => useHomeChange<{ spot: Place; thing: string | null }>(
  ({ spot, thing }) => supabase.rpc('place_pet_thing', { p_spot: spot, p_thing: thing as string }),
  (h, { spot, thing }) => ({ ...h, places: { ...h.places, [spot]: thing } }),
)

/** The time, once a minute, for a screen that says how long ago something was. */
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export const inWater = (p: Pet) => IN_WATER.has(p.kind)
/** "Miso, Bo and Luna". */
export const useNames = (pets: Pet[]) => useMemo(() => new Intl.ListFormat(undefined, { type: 'conjunction' }).format(pets.map((p) => p.name)), [pets])
