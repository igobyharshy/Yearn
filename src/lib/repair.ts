import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useToday } from './dates'
import { enqueue, type Job, onSent, registerSender, useOutbox } from './outbox'
import { problemOf, queryClient } from './query'
import { useSpace } from './space'
import { must, supabase, type Tables } from './supabase'

/**
 * A guided way through a disagreement. The database moves a repair from step to step and says whose turn it is, so both
 * phones always agree. The safety check at the start is not here on purpose: it is never saved and never sent.
 */
export type RepairStatus = 'writing' | 'listening' | 'agreeing' | 'settled' | 'closed'
export interface Repair {
  id: string; title: string; status: RepairStatus; opened_by: string; created_at: string; updated_at: string
  pause_until: string | null; paused_by: string | null; revisit_on: string | null; settled_at: string | null
  my_ready: boolean; their_ready: boolean; turn: 'me' | 'them' | 'nobody'
}
export type Side = Tables['repair_sides']['Row']
export type Step = Tables['repair_steps']['Row']
export interface SideDraft { happened: string; feelings: string[]; need: string; own_part: string }

type SideJob = { repairId: string; values: Partial<Pick<Side, 'happened' | 'feelings' | 'need' | 'own_part' | 'ready_at' | 'reflection'>> }

registerSender<{ title: string }>('repair', async ({ id, userId, coupleId, payload }) => {
  const result = await supabase.from('repairs').insert({ id, couple_id: coupleId, opened_by: userId, title: payload.title })
  if (result.error?.code !== '23505') must({ ...result, data: true })
})

registerSender<SideJob>('repair-side', async ({ userId, coupleId, payload: { repairId, values } }) => {
  if (values.reflection === undefined) {
    const added = await supabase.from('repair_sides').insert({ repair_id: repairId, user_id: userId, ...values })
    if (added.error && added.error.code !== '23505') must({ ...added, data: true })
    if (!added.error) return refreshNow(coupleId)
  }
  must({ ...(await supabase.from('repair_sides').update(values).eq('repair_id', repairId).eq('user_id', userId)), data: true })
  await refreshNow(coupleId)
})

/** Fetched before the job goes away, so the screen moves straight to the next step instead of back to the form. */
const refreshNow = (coupleId: string) => queryClient.invalidateQueries({ queryKey: ['repair', coupleId] })

onSent((job) => { if (job.kind.startsWith('repair')) void queryClient.invalidateQueries({ queryKey: ['repair'] }) })

export function useRepairs() {
  const { me, couple } = useSpace()
  const outbox = useOutbox()
  const day = useToday()
  const query = useQuery({
    queryKey: ['repair', couple?.id, 'list', day],
    queryFn: async () => must(await supabase.rpc('our_repairs', { p_today: day })) as unknown as Repair[],
    enabled: !!couple,
    // A pause ends by the clock, and nothing else would tell this screen that somebody has a turn again.
    refetchInterval: ({ state }) => untilPauseEnds(state.data),
  })
  const items = useMemo(() => {
    const known = query.data ?? []
    const fresh = (outbox as Job<{ title: string }>[]).filter((j) => j.kind === 'repair' && !known.some((r) => r.id === j.id)).map((j): Repair => ({
      id: j.id, title: j.payload.title, status: 'writing', opened_by: me.id, created_at: j.createdAt, updated_at: j.createdAt,
      pause_until: null, paused_by: null, revisit_on: null, settled_at: null, my_ready: false, their_ready: false, turn: 'me',
    }))
    return [...fresh, ...known]
  }, [query.data, outbox, me.id])
  const error = items.length ? null : problemOf(query)
  return { items, error, isPending: query.isPending && !error && !items.length, refetch: query.refetch }
}

export function untilPauseEnds(repairs: Pick<Repair, 'pause_until'>[] | undefined, now = Date.now()): number | false {
  const left = (repairs ?? []).flatMap((r) => (r.pause_until ? new Date(r.pause_until).getTime() - now : [])).filter((ms) => ms > 0)
  return left.length > 0 && Math.min(Math.min(...left) + 1000, 24 * 3600_000)
}

/** How many repairs wait for you. The badge on Repair. */
export const useRepairCount = () => useRepairs().items.filter((r) => r.turn === 'me').length

export function useRepairDetail(id: string) {
  const { me, couple } = useSpace()
  const outbox = useOutbox()
  const query = useQuery({
    queryKey: ['repair', couple?.id, 'detail', id],
    queryFn: async () => {
      const [sides, steps] = await Promise.all([
        supabase.from('repair_sides').select('*').eq('repair_id', id),
        supabase.from('repair_steps').select('*').eq('repair_id', id).order('created_at'),
      ])
      return { sides: must(sides) as Side[], steps: must(steps) as Step[] }
    },
    enabled: !!couple,
  })
  const waiting = (outbox as Job<SideJob>[]).find((j) => j.kind === 'repair-side' && j.payload.repairId === id)
  return {
    mine: query.data?.sides.find((s) => s.user_id === me.id) ?? null,
    theirs: query.data?.sides.find((s) => s.user_id !== me.id) ?? null,
    steps: query.data?.steps ?? [],
    sending: waiting && !waiting.error ? waiting.payload.values : null,
    refused: waiting?.error ? { id: waiting.id, message: waiting.error } : null,
    error: problemOf(query),
    isPending: query.isPending,
    refetch: query.refetch,
  }
}

export function useRepairActions(id: string) {
  const { me, couple } = useSpace()
  const client = useQueryClient()
  const settled = { onSettled: () => Promise.all([client.invalidateQueries({ queryKey: ['repair'] }), client.invalidateQueries({ queryKey: ['plans'] })]) }
  const send = (values: SideJob['values']) => enqueue<SideJob>(
    { id: crypto.randomUUID(), kind: 'repair-side', userId: me.id, coupleId: couple!.id, payload: { repairId: id, values } },
    (j) => j.kind === 'repair-side' && (j.payload as SideJob).repairId === id,
  )
  return {
    /** My side is done and may open when theirs is. */
    ready: (draft: SideDraft) => send({ happened: draft.happened.trim(), feelings: draft.feelings, need: draft.need.trim() || null, own_part: draft.own_part.trim() || null, ready_at: new Date().toISOString() }),
    reflect: (reflection: string) => send({ reflection: reflection.trim() }),
    unready: useMutation({ mutationFn: async () => must({ ...(await supabase.from('repair_sides').update({ ready_at: null }).eq('repair_id', id).eq('user_id', me.id)), data: true }), ...settled }),
    confirm: useMutation({ mutationFn: async (v: { ok: boolean; missing?: string }) => must({ ...(await supabase.rpc('confirm_reflection', { p_repair: id, p_ok: v.ok, p_missing: v.missing })), data: true }), ...settled }),
    pause: useMutation({ mutationFn: async (until: Date) => must({ ...(await supabase.rpc('pause_repair', { p_repair: id, p_until: until.toISOString() })), data: true }), ...settled }),
    resume: useMutation({ mutationFn: async () => must({ ...(await supabase.rpc('resume_repair', { p_repair: id })), data: true }), ...settled }),
    suggest: useMutation({ mutationFn: async (body: string) => must({ ...(await supabase.from('repair_steps').insert({ id: crypto.randomUUID(), repair_id: id, proposed_by: me.id, body })), data: true }), ...settled }),
    withdraw: useMutation({ mutationFn: async (step: string) => must({ ...(await supabase.from('repair_steps').delete().eq('id', step)), data: true }), ...settled }),
    accept: useMutation({ mutationFn: async (v: { step: string; due: string | null }) => must(await supabase.rpc('accept_step', { p_step: v.step, p_due: v.due ?? undefined })), ...settled }),
    finish: useMutation({ mutationFn: async (again: boolean) => must({ ...(await supabase.rpc('finish_repair', { p_repair: id, p_again: again })), data: true }), ...settled }),
    takeBack: useMutation({ mutationFn: async () => must({ ...(await supabase.from('repair_sides').delete().eq('repair_id', id).eq('user_id', me.id)), data: true }), ...settled }),
    discard: useMutation({ mutationFn: async () => must({ ...(await supabase.from('repairs').delete().eq('id', id)), data: true }), ...settled }),
  }
}

export function useOpenRepair() {
  const { me, couple } = useSpace()
  return (title: string) => enqueue({ id: crypto.randomUUID(), kind: 'repair', userId: me.id, coupleId: couple!.id, payload: { title: title.trim() } }).id
}

// What you are writing stays on this device until you say it is ready.
const key = (id: string) => `yearn.draft.repair.${id}`
export const readDraft = (id: string): SideDraft | null => { try { return JSON.parse(localStorage.getItem(key(id)) ?? 'null') } catch { return null } }
export const saveDraft = (id: string, draft: SideDraft) => localStorage.setItem(key(id), JSON.stringify(draft))
export const dropDraft = (id: string) => localStorage.removeItem(key(id))
