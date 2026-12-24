import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { problemOf } from './query'
import { useSpace } from './space'
import { must, supabase, type Tables, type Topic } from './supabase'
import { type InboxItem, packStatus, type Status, useInbox } from './talk'

export type Pack = Tables['packs']['Row'] & { kind: 'conversation' | 'quiz' | 'game' | 'journey' }
export type Prompt = Pick<Tables['prompts']['Row'], 'id' | 'kind' | 'topic' | 'depth' | 'body' | 'stages' | 'living' | 'daily' | 'pack_id' | 'pack_position' | 'intro'>
export interface PackCard { pack: Pack; prompts: Prompt[]; items: InboxItem[]; done: number; theirs: number; both: number; status: Status }

const DAY = 24 * 3600_000

/** The whole library, kept on the device. It only changes with a release. */
function useLibrary() {
  return useQuery({
    queryKey: ['library', 'v2'],
    queryFn: async () => {
      const [topics, packs, prompts] = await Promise.all([
        supabase.from('topics').select('*').order('position'),
        supabase.from('packs').select('*').order('position'),
        supabase.from('prompts').select('id, kind, topic, depth, body, stages, living, daily, pack_id, pack_position, intro').eq('active', true).order('id'),
      ])
      return { topics: must(topics) as Topic[], packs: must(packs) as Pack[], prompts: must(prompts) as Prompt[] }
    },
    staleTime: DAY,
  })
}

/** Topics both people have on. It never says why one is missing. */
export function useOurTopics() {
  const { couple } = useSpace()
  return useQuery({
    queryKey: ['couple', couple?.id, 'topics'],
    queryFn: async () => must(await supabase.rpc('our_topics')) as string[],
    enabled: !!couple,
  })
}

/** What this couple can open: topics that are on for both, and questions that fit how they live. */
export function useExplore() {
  const { couple } = useSpace()
  const library = useLibrary()
  const ours = useOurTopics()
  const inbox = useInbox()
  const data = useMemo(() => {
    if (!library.data || !ours.data) return null
    const on = new Set(ours.data)
    const fits = (p: Prompt) =>
      on.has(p.topic) && (!p.stages || !couple?.stage || p.stages.includes(couple.stage)) && (!p.living || !couple?.living || p.living.includes(couple.living))
    const byPrompt = new Map(inbox.items.map((i) => [i.prompt_id, i]))
    const prompts = library.data.prompts.filter(fits)
    // What you have opened stays yours to finish and read, also after one of you switches its topic off.
    const known = library.data.prompts.filter((p) => fits(p) || byPrompt.has(p.id))
    const started = library.data.packs.flatMap((pack): PackCard[] => {
      const own = known.filter((p) => p.pack_id === pack.id).sort((a, b) => a.pack_position! - b.pack_position!)
      if (!own.length) return []
      const items = own.flatMap((p) => byPrompt.get(p.id) ?? [])
      const done = items.filter((i) => i.i_answered || i.i_passed).length
      const theirs = items.filter((i) => i.partner_answered || i.partner_passed).length
      const both = items.filter((i) => (i.i_answered || i.i_passed) && (i.partner_answered || i.partner_passed)).length
      const missing = own.length - items.length
      const status = missing === 0 ? packStatus(items) : items.some((i) => i.status === 'your_turn') ? 'your_turn' : items.some((i) => i.status === 'new') ? 'new' : 'open'
      return [{ pack, prompts: own, items, done, theirs, both, status }]
    })
    return {
      topics: library.data.topics.filter((t) => on.has(t.slug)),
      /** On for both of you: what to offer. */
      packs: started.filter((c) => on.has(c.pack.topic)),
      /** Those, and the ones you opened before: what an address may lead to. */
      started,
      questions: prompts.filter((p) => p.daily),
      prompts,
      byPrompt,
    }
  }, [library.data, ours.data, inbox.items, couple?.stage, couple?.living])
  const error = data ? null : problemOf(library) ?? problemOf(ours)
  return { data, error, isPending: !data && !error, refetch: () => { void library.refetch(); void ours.refetch() } }
}

/** What to offer next: something your partner has started, then something half done, then something new, one of each kind. */
export function suggest(packs: PackCard[]): PackCard | null {
  return packs.find((p) => p.status === 'your_turn')
    ?? packs.find((p) => p.status === 'new')
    ?? packs.find((p) => p.done > 0 && p.done < p.prompts.length)
    ?? packs.find((p) => p.done === 0 && p.theirs === 0)
    ?? null
}

export function useOpenPrompt() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (promptId: string) => {
      const id = must(await supabase.rpc('open_thread', { p_prompt: promptId })) as string
      await client.invalidateQueries({ queryKey: ['talk'] })
      return id
    },
  })
}

export function useOpenPack() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (packId: string) => {
      must({ ...(await supabase.rpc('open_pack', { p_pack: packId })), data: true })
      await client.invalidateQueries({ queryKey: ['talk'] })
    },
  })
}

export function useMarkPackRead() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (packId: string) => must({ ...(await supabase.rpc('mark_pack_read', { p_pack: packId })), data: true }),
    onSettled: () => client.invalidateQueries({ queryKey: ['talk'] }),
  })
}

export interface Picks { mine: string | null; theirs: string | null }

/** Both people's picks in a finished game. The database only returns a partner's pick to a question you have answered. */
export function usePicks(packId: string, threadIds: string[], enabled: boolean) {
  const { me, couple } = useSpace()
  return useQuery({
    queryKey: ['talk', couple?.id, 'picks', packId, threadIds.length],
    queryFn: async () => {
      const rows = must(await supabase.from('answers').select('thread_id, author_id, choice').in('thread_id', threadIds))
      const picks: Record<string, Picks> = {}
      for (const id of threadIds) picks[id] = { mine: null, theirs: null }
      for (const r of rows) picks[r.thread_id]![r.author_id === me.id ? 'mine' : 'theirs'] = r.choice
      return picks
    },
    enabled: enabled && threadIds.length > 0,
  })
}

/** "Me" and "you" are saved from the writer's side, so one of the two is turned around before they are compared. */
export function agree(kind: Prompt['kind'] | string, p: Picks): boolean {
  if (!p.mine || !p.theirs) return false
  const theirs = kind === 'most_likely' ? ({ me: 'you', you: 'me' } as Record<string, string>)[p.theirs] ?? p.theirs : p.theirs
  return p.mine === theirs
}
