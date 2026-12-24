import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import type { Database } from './database.types'
import { timezone, today } from './dates'
import { enqueue, onSent, registerSender, useOutbox } from './outbox'
import { problemOf, queryClient } from './query'
import { useSpace } from './space'
import { type Answer, type Message, must, supabase } from './supabase'

/**
 * Conversations. Whose turn it is and what is new come from one place, `inbox()` in the database, so a badge, a list
 * and a phone can never disagree. Answers that are still on this device are layered on top.
 */
export type Status = 'open' | 'your_turn' | 'waiting' | 'new' | 'caught_up' | 'passed'
export interface Option { id: string; label: string }
export type InboxItem = Omit<Database['public']['Functions']['inbox']['Returns'][number], 'status' | 'options' | 'kind'> & {
  status: Status
  options: Option[]
  kind: 'open' | 'choice' | 'this_or_that' | 'most_likely'
  /** Written here, not yet on the server. */
  unsent?: 'sending' | 'refused'
}

export interface AnswerDraft {
  threadId: string
  body?: string | null
  choice?: string | null
  mediaPath?: string | null
  mediaKind?: 'photo' | 'voice' | null
  passed?: boolean
}

registerSender<AnswerDraft>('answer', async ({ id, payload: p, createdAt }) =>
  must(await supabase.rpc('submit_answer', {
    p_id: id,
    p_thread: p.threadId,
    p_body: p.body ?? undefined,
    p_choice: p.choice ?? undefined,
    p_media_path: p.mediaPath ?? undefined,
    p_media_kind: p.mediaKind ?? undefined,
    p_passed: p.passed ?? false,
    p_answered_at: createdAt,
    p_timezone: timezone(),
  })))

registerSender<{ threadId: string; body: string }>('message', async ({ id, userId, payload }) => {
  const result = await supabase.from('messages').insert({ id, thread_id: payload.threadId, author_id: userId, body: payload.body })
  if (result.error?.code !== '23505') must({ ...result, data: true }) // 23505: it already arrived
})

onSent((job) => {
  if (job.kind === 'answer' || job.kind === 'message') void queryClient.invalidateQueries({ queryKey: ['talk'] })
})

/** Every conversation the couple has, newest first. */
export function useInbox() {
  const { couple } = useSpace()
  const outbox = useOutbox()
  const query = useQuery({
    queryKey: ['talk', couple?.id, 'inbox'],
    queryFn: async () => must(await supabase.rpc('inbox')) as unknown as InboxItem[],
    enabled: !!couple,
  })
  const items = useMemo(
    () => (query.data ?? []).map((item): InboxItem => {
      const job = outbox.find((j) => j.kind === 'answer' && (j.payload as AnswerDraft).threadId === item.thread_id)
      if (!job) return item
      const passed = !!(job.payload as AnswerDraft).passed
      const status: Status = passed || item.partner_passed ? 'passed' : item.partner_answered ? 'new' : 'waiting'
      return { ...item, status, i_answered: !passed, i_passed: passed, unsent: job.error ? 'refused' : 'sending' }
    }),
    [query.data, outbox],
  )
  const error = problemOf(query)
  return { ...query, items, error, isPending: query.isPending && !error }
}

/** What the badge on Talk counts: things that need you, or that you have not seen. */
export function useTalkCount(): number {
  return useInbox().items.filter((i) => i.status === 'your_turn' || i.status === 'new').length
}

/** Today's question. `null` data means every question in the couple's topics has been answered. */
export function useDaily() {
  const { couple } = useSpace()
  const day = today()
  const inbox = useInbox()
  const query = useQuery({
    queryKey: ['talk', couple?.id, 'daily', day],
    queryFn: async () => {
      const result = await supabase.rpc('open_daily', { p_day: day })
      if (result.error) must(result)
      await queryClient.invalidateQueries({ queryKey: ['talk', couple!.id, 'inbox'] })
      return result.data as string | null
    },
    enabled: !!couple,
    staleTime: Infinity,
  })
  // A phone that has just gone offline can still show the question it already has.
  const item = inbox.items.find((i) => (query.data ? i.thread_id === query.data : i.source === 'daily' && i.day === day))
  return { item, isPending: !item && (query.isPending || (!!query.data && inbox.isFetching)), finished: query.data === null, error: item ? null : problemOf(query) ?? inbox.error, refetch: query.refetch }
}

export interface Exchange {
  mine: Answer | null
  theirs: Answer | null
  messages: (Message & { unsent?: 'sending' | 'refused' })[]
  unsent?: 'sending' | 'refused'
  error?: string
}

/** Both answers and the messages under them. `theirs` stays null until you have answered. */
export function useExchange(threadId: string | undefined): Exchange & { isPending: boolean } {
  const { me, couple } = useSpace()
  const outbox = useOutbox()
  const query = useQuery({
    queryKey: ['talk', couple?.id, 'thread', threadId],
    queryFn: async () => {
      const [answers, messages] = await Promise.all([
        supabase.from('answers').select('*').eq('thread_id', threadId!),
        supabase.from('messages').select('*').eq('thread_id', threadId!).order('created_at'),
      ])
      return { answers: must(answers), messages: must(messages) }
    },
    enabled: !!couple && !!threadId,
  })
  return useMemo(() => {
    const answers = query.data?.answers ?? []
    const job = outbox.find((j) => j.kind === 'answer' && (j.payload as AnswerDraft).threadId === threadId)
    const draft = job?.payload as AnswerDraft | undefined
    const saved = answers.find((a) => a.author_id === me.id) ?? null
    const mine: Answer | null = job && draft
      ? {
          id: job.id, thread_id: threadId!, author_id: me.id, body: draft.body ?? null, choice: draft.choice ?? null,
          media_path: draft.mediaPath ?? null, media_kind: draft.mediaKind ?? null, passed: draft.passed ?? false,
          answered_at: job.createdAt, saved_at: job.createdAt, edited_at: null, on_time: true,
        }
      : saved
    const waiting = outbox
      .filter((j) => j.kind === 'message' && (j.payload as { threadId: string }).threadId === threadId)
      .filter((j) => !query.data?.messages.some((m) => m.id === j.id))
      .map((j) => ({
        id: j.id, thread_id: threadId!, author_id: me.id, body: (j.payload as { body: string }).body,
        created_at: j.createdAt, unsent: j.error ? ('refused' as const) : ('sending' as const),
      }))
    return {
      mine,
      theirs: answers.find((a) => a.author_id !== me.id) ?? null,
      messages: [...(query.data?.messages ?? []), ...waiting],
      unsent: job ? (job.error ? 'refused' : 'sending') : undefined,
      error: job?.error,
      isPending: query.isPending,
    }
  }, [query.data, query.isPending, outbox, threadId, me.id])
}

/** Save, change or pass on an answer. Shows at once and sends itself, even if that takes until tomorrow. */
export function useAnswer() {
  const { me, couple } = useSpace()
  return useCallback(
    (draft: AnswerDraft, existingId?: string) =>
      enqueue(
        { id: existingId ?? crypto.randomUUID(), kind: 'answer', userId: me.id, coupleId: couple!.id, payload: draft },
        (j) => j.kind === 'answer' && (j.payload as AnswerDraft).threadId === draft.threadId,
      ),
    [me.id, couple],
  )
}

export function useSendMessage() {
  const { me, couple } = useSpace()
  return useCallback(
    (threadId: string, body: string) =>
      enqueue({ id: crypto.randomUUID(), kind: 'message', userId: me.id, coupleId: couple!.id, payload: { threadId, body } }),
    [me.id, couple],
  )
}

export function useMarkRead() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (threadId: string | 'all') =>
      must({ ...(threadId === 'all' ? await supabase.rpc('mark_all_read') : await supabase.rpc('mark_read', { p_thread: threadId })), data: true }),
    onSettled: () => client.invalidateQueries({ queryKey: ['talk'] }),
  })
}

export function useSwapDaily() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (v: { threadId: string; reason: string }) =>
      must(await supabase.rpc('swap_daily', { p_thread: v.threadId, p_reason: v.reason })),
    onSettled: () => client.invalidateQueries({ queryKey: ['talk'] }),
  })
}

export interface Streak { current: number; today_done: boolean; rest_available: boolean; week: { day: string; done: boolean }[] }
export function useStreak() {
  const { couple } = useSpace()
  const day = today()
  return useQuery({
    queryKey: ['talk', couple?.id, 'streak', day],
    queryFn: async () => must(await supabase.rpc('our_streak', { p_today: day }))[0] as unknown as Streak,
    enabled: !!couple,
  })
}
