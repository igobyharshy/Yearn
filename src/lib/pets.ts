import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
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

interface Home { pets: Pet[]; tank: boolean; prices: Record<string, number> }

/** What bringing this kind home costs now. The first pet is free, and so is its tank. The database checks the same. */
export function costOf(kind: PetKind, { pets, tank, prices }: Home): { pet: number; tank: number } {
  if (!pets.length) return { pet: 0, tank: 0 }
  return { pet: prices.pet ?? 0, tank: IN_WATER.has(kind) && !tank ? prices.tank ?? 0 : 0 }
}

/** The pets, the tank and the coins the two of you share. */
export function usePets() {
  const { couple } = useSpace()
  const home = useQuery({
    queryKey: ['pets', couple?.id, 'home'],
    queryFn: async (): Promise<Home> => {
      const [pets, things, shop] = await Promise.all([
        supabase.from('pets').select('*').eq('couple_id', couple!.id).order('created_at'),
        supabase.from('pet_things').select('thing').eq('couple_id', couple!.id),
        supabase.from('pet_shop').select('*'),
      ])
      return {
        // An app from before a new kind of pet was added cannot draw it.
        pets: must(pets).filter((p): p is Pet => isKind(p.kind)),
        tank: must(things).some((t) => t.thing === 'tank'),
        prices: Object.fromEntries(must(shop).map((s) => [s.id, s.price])),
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

/** Change a pet on the screen at once, and put it back if that did not work. */
function usePetChange<V extends { id: string }>(send: (v: V) => PromiseLike<{ error: unknown }>, change: (v: V) => Partial<Pet>) {
  const { couple } = useSpace()
  const key = ['pets', couple?.id, 'home']
  return useMutation({
    mutationFn: async (v: V) => { must({ error: (await send(v)).error, data: true }) },
    onMutate: async (v: V) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<Home>(key)?.pets.find((p) => p.id === v.id)
      queryClient.setQueryData<Home>(key, (h) => h && { ...h, pets: h.pets.map((p) => (p.id === v.id ? { ...p, ...change(v) } : p)) })
      return before
    },
    onError: (_e, v, before) => void queryClient.setQueryData<Home>(key, (h) => h && before && { ...h, pets: h.pets.map((p) => (p.id === v.id ? before : p)) }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  })
}
export const useCare = () => usePetChange<{ id: string; how: Care }>(
  ({ id, how }) => supabase.rpc('care_for_pet', { p_pet: id, p_how: how }),
  ({ how }) => ({ [AT[how]]: new Date().toISOString() }),
)
export const useRenamePet = () => usePetChange<{ id: string; name: string; type: string }>(
  ({ id, name, type }) => supabase.from('pets').update({ name, type }).eq('id', id),
  ({ name, type }) => ({ name, type }),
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
