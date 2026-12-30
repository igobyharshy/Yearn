import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Database } from './database.types'
import { timezone, useToday } from './dates'
import { fileSent, removeFile, sendFile } from './files'
import { enqueue, type Job, onSent, registerSender, useOutbox } from './outbox'
import { dropOldFetches, problemOf, queryClient, refresh } from './query'
import { useSpace } from './space'
import { type Answer, type Message, must, supabase, type Tables } from './supabase'

/**
 * Conversations. Whose turn it is and what is new come from one place, `inbox()` in the database, so a badge, a list
 * and a phone can never disagree. Answers that are still on this device are layered on top.
 */
export type Status = 'open' | 'your_turn' | 'waiting' | 'new' | 'caught_up' | 'passed'
export interface Option { id: string; label: string }
export type InboxItem = Omit<Database['public']['Functions']['inbox']['Returns'][number], 'status' | 'options' | 'kind' | 'pack_kind'> & {
  status: Status
  options: Option[]
  kind: 'open' | 'choice' | 'this_or_that' | 'most_likely'
  pack_kind: 'conversation' | 'quiz' | 'game' | 'journey' | null
  /** Written here, not yet on the server. */
  unsent?: 'sending' | 'refused'
}

export interface AnswerDraft {
  threadId: string
  /** The question it answers. The daily one can be swapped while this is on its way. */
  promptId: string
  body?: string | null
  choice?: string | null
  /** Which ones, when a question with several options got more than one. */
  choices?: string[] | null
  mediaPath?: string | null
  mediaKind?: 'photo' | 'voice' | null
  passed?: boolean
  /** The file of an answer this one replaces. */
  dropFile?: string
}
interface ThreadData { answers: Answer[]; messages: Message[]; reactions: Reaction[] }
/** An answer, short enough to read in a list, and both of them for every question of a pack. */
export type Said = Pick<Answer, 'choice' | 'choices' | 'body' | 'passed' | 'media_kind'>
export interface BothSaid { mine: Said | null; theirs: Said | null }
export type PackAnswers = Record<string, BothSaid>
export type Reaction = Tables['reactions']['Row']
export type ReactionKind = 'love' | 'laugh' | 'same' | 'wow' | 'hug' | 'more'

/** Puts what was sent in the conversation before its job goes away, so it does not blink while everything is fetched again. */
const patchThread = (coupleId: string, threadId: string, change: (d: ThreadData) => ThreadData) =>
  queryClient.setQueryData(['talk', coupleId, 'thread', threadId], (d: ThreadData | undefined) => d && change(d))

registerSender<AnswerDraft>('answer', async ({ id, coupleId, payload: p, createdAt }) => {
  if (p.mediaPath) await sendFile(p.mediaPath)
  const saved = must(await supabase.rpc('submit_answer', {
    p_id: id,
    p_thread: p.threadId,
    p_prompt: p.promptId,
    p_body: p.body ?? undefined,
    p_choice: p.choice ?? undefined,
    ...(p.choices ? { p_choices: p.choices } : {}),
    p_media_path: p.mediaPath ?? undefined,
    p_media_kind: p.mediaKind ?? undefined,
    p_passed: p.passed ?? false,
    p_answered_at: createdAt,
    p_timezone: timezone(),
  }))
  if (p.mediaPath) await fileSent(p.mediaPath)
  if (p.dropFile) await removeFile(p.dropFile).catch(() => undefined) // the answer is safe, a leftover file is only untidy
  await dropOldFetches('talk')
  // Known before the job goes away, so the screen does not fall back to "not answered" while it is fetched again.
  queryClient.setQueryData(['talk', coupleId, 'thread', p.threadId], (d: ThreadData | undefined): ThreadData => ({
    messages: d?.messages ?? [], reactions: d?.reactions ?? [], answers: [...(d?.answers ?? []).filter((a) => a.author_id !== saved.author_id), saved],
  }))
  queryClient.setQueriesData({ queryKey: ['talk', coupleId, 'pack-answers'] }, (said: PackAnswers | undefined) =>
    said?.[p.threadId] ? { ...said, [p.threadId]: { ...said[p.threadId]!, mine: { choice: saved.choice, choices: saved.choices, body: saved.body, passed: saved.passed, media_kind: saved.media_kind } } } : said)
  queryClient.setQueryData(['talk', coupleId, 'inbox'], (items: InboxItem[] | undefined) =>
    items?.map((i) => (i.thread_id === p.threadId ? withMyAnswer(i, !!p.passed) : i)))
})

registerSender<{ threadId: string; body: string }>('message', async ({ id, userId, coupleId, createdAt, payload }) => {
  const result = await supabase.from('messages').insert({ id, thread_id: payload.threadId, author_id: userId, body: payload.body })
  if (result.error?.code !== '23505') must({ ...result, data: true }) // 23505: it already arrived
  await dropOldFetches('talk')
  const sent = { id, thread_id: payload.threadId, author_id: userId, body: payload.body, created_at: createdAt } as Message
  patchThread(coupleId, payload.threadId, (d) => (d.messages.some((m) => m.id === id) ? d : { ...d, messages: [...d.messages, sent] }))
})

registerSender<{ threadId: string; targetId: string; kind: ReactionKind | null }>('reaction', async ({ userId, coupleId, createdAt, payload: p }) => {
  must({ ...(await supabase.from('reactions').delete().eq('target_id', p.targetId).eq('user_id', userId)), data: true })
  if (p.kind) {
    const result = await supabase.from('reactions').insert({ thread_id: p.threadId, target_id: p.targetId, user_id: userId, kind: p.kind })
    if (result.error?.code !== '23505') must({ ...result, data: true })
  }
  await dropOldFetches('talk')
  const given = p.kind ? [{ thread_id: p.threadId, target_id: p.targetId, user_id: userId, kind: p.kind, created_at: createdAt } as Reaction] : []
  patchThread(coupleId, p.threadId, (d) => ({ ...d, reactions: [...d.reactions.filter((r) => !(r.target_id === p.targetId && r.user_id === userId)), ...given] }))
})

onSent((job) => {
  if (['answer', 'message', 'reaction'].includes(job.kind)) refresh('talk')
})

function withMyAnswer(item: InboxItem, passed: boolean): InboxItem {
  const status: Status = passed || item.partner_passed ? 'passed' : item.partner_answered ? 'new' : 'waiting'
  return { ...item, status, i_answered: !passed, i_passed: passed }
}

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
      return { ...withMyAnswer(item, !!(job.payload as AnswerDraft).passed), unsent: job.error ? 'refused' : 'sending' }
    }),
    [query.data, outbox],
  )
  const error = problemOf(query)
  return { ...query, items, error, isPending: query.isPending && !error }
}

/** A row in Talk: one question, or one whole game, which is a single thing to the people playing it. */
export interface Conversation {
  id: string
  href: string
  title: string
  /** A game or a quiz: many questions, played and shown as one. */
  game: boolean
  topic: string
  status: Status
  unread: number
  at: string
  items: InboxItem[]
  /** For a game: how many of its questions I have dealt with. */
  done: number
}

const dealtWith = (i: InboxItem) => i.i_answered || i.i_passed
const theyDealtWith = (i: InboxItem) => i.partner_answered || i.partner_passed

/** A game counts as answered only when all of it is. Built from `inbox()` alone. */
export function packStatus(items: InboxItem[]): Status {
  const mine = items.filter(dealtWith).length
  const theirs = items.filter(theyDealtWith).length
  if (mine === 0 && theirs === 0) return 'open'
  if (mine < items.length) return theirs > 0 ? 'your_turn' : 'open'
  if (theirs < items.length) return 'waiting'
  return items.some((i) => i.unread > 0) ? 'new' : 'caught_up'
}

export function conversations(items: InboxItem[]): Conversation[] {
  const rows: Conversation[] = []
  const packs = new Map<string, InboxItem[]>()
  for (const i of items) {
    if (i.pack_id && (i.pack_kind === 'game' || i.pack_kind === 'quiz')) {
      packs.set(i.pack_id, [...(packs.get(i.pack_id) ?? []), i])
    } else {
      rows.push({ id: i.thread_id, href: `/talk/${i.thread_id}`, title: i.body, game: false, topic: i.topic, status: i.status, unread: i.unread, at: i.last_activity_at, items: [i], done: dealtWith(i) ? 1 : 0 })
    }
  }
  for (const [id, group] of packs) {
    rows.push({
      id, href: `/explore/${id}`, title: group[0]!.pack_title, game: true, topic: group[0]!.topic, status: packStatus(group), items: group,
      unread: group.reduce((n, i) => n + i.unread, 0), at: group.map((i) => i.last_activity_at).sort().at(-1)!, done: group.filter(dealtWith).length,
    })
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at))
}

/** What is new, in words. A finished game has one thing to see, however many questions it had. */
export const newWords = (c: Conversation) =>
  c.game && !c.items.some((i) => i.unread > 0 && i.message_count > 0) ? 'See where you match' : c.unread > 1 ? `${c.unread} new` : 'New for you'

/** What waits on you, then what you have not seen, each with the latest first. */
export const waitingForYou = (all: Conversation[]) => [...all.filter((c) => c.status === 'your_turn'), ...all.filter((c) => c.status === 'new')]

export const needsYou = (c: { status: Status }) => c.status === 'your_turn' || c.status === 'new'

/** What the badge on Talk counts: things that need you, or that you have not seen. */
export function useTalkCount(): number {
  return conversations(useInbox().items).filter(needsYou).length
}

/** Today's question. `null` data means every question in the couple's topics has been answered. */
export function useDaily() {
  const { couple } = useSpace()
  const now = useToday()
  const [day, setDay] = useState(now)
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
  // At 3 am the next question comes, but for an hour it lets you finish what you are writing about this one.
  const thread = item?.thread_id
  useEffect(() => {
    if (day === now) return
    const move = () => { if (!thread || new Date().getHours() !== 3 || !localStorage.getItem(draftKey(thread))) setDay(now) }
    move()
    const timer = setInterval(move, 10_000)
    return () => clearInterval(timer)
  }, [day, now, thread])
  return { item, isPending: !item && (query.isPending || (!!query.data && inbox.isFetching)), finished: query.data === null, error: item ? null : problemOf(query) ?? inbox.error, refetch: query.refetch }
}

/** Where words that are not sent yet are kept on this device. */
export const draftKey = (threadId: string) => `yearn.draft.${threadId}`

export interface Exchange {
  mine: Answer | null
  theirs: Answer | null
  messages: (Message & { unsent?: 'sending' | 'refused' })[]
  reactions: Pick<Reaction, 'target_id' | 'user_id' | 'kind'>[]
  unsent?: 'sending' | 'refused'
  error?: string
  /** Which question an answer that is still on this device was written for. */
  writtenFor?: string
}

export const threadQuery = (coupleId: string | undefined, threadId: string | undefined) => queryOptions({
  queryKey: ['talk', coupleId, 'thread', threadId],
  queryFn: async (): Promise<ThreadData> => {
    const [answers, messages, reactions] = await Promise.all([
      supabase.from('answers').select('*').eq('thread_id', threadId!),
      supabase.from('messages').select('*').eq('thread_id', threadId!).order('created_at'),
      supabase.from('reactions').select('*').eq('thread_id', threadId!),
    ])
    return { answers: must(answers), messages: must(messages), reactions: must(reactions) }
  },
})

/** Both answers and the messages under them. `theirs` stays null until you have answered. */
export function useExchange(threadId: string | undefined): Exchange & { isPending: boolean; problem: Error | null; refetch: () => void } {
  const { me, couple } = useSpace()
  const outbox = useOutbox()
  const query = useQuery({ ...threadQuery(couple?.id, threadId), enabled: !!couple && !!threadId })
  return useMemo(() => {
    const answers = query.data?.answers ?? []
    const job = outbox.find((j) => j.kind === 'answer' && (j.payload as AnswerDraft).threadId === threadId)
    const draft = job?.payload as AnswerDraft | undefined
    const saved = answers.find((a) => a.author_id === me.id) ?? null
    const mine: Answer | null = job && draft
      ? {
          id: job.id, thread_id: threadId!, author_id: me.id, body: draft.body ?? null, choice: draft.choice ?? null, choices: draft.choices ?? null,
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
    let reactions: Exchange['reactions'] = query.data?.reactions ?? []
    for (const j of outbox as Job<{ threadId: string; targetId: string; kind: ReactionKind | null }>[]) {
      if (j.kind !== 'reaction' || j.payload.threadId !== threadId || j.error) continue
      reactions = reactions.filter((r) => !(r.target_id === j.payload.targetId && r.user_id === me.id))
      if (j.payload.kind) reactions = [...reactions, { target_id: j.payload.targetId, user_id: me.id, kind: j.payload.kind }]
    }
    return {
      reactions,
      mine,
      theirs: answers.find((a) => a.author_id !== me.id) ?? null,
      messages: [...(query.data?.messages ?? []), ...waiting],
      unsent: job ? (job.error ? 'refused' : 'sending') : undefined,
      error: job?.error,
      writtenFor: draft?.promptId,
      isPending: query.isPending,
      problem: problemOf(query),
      refetch: () => void query.refetch(),
    }
  }, [query, outbox, threadId, me.id])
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

/** One reaction each per answer or message. The same one again takes it back. */
export function useReact() {
  const { me, couple } = useSpace()
  return useCallback(
    (threadId: string, targetId: string, kind: ReactionKind | null) =>
      enqueue(
        { id: crypto.randomUUID(), kind: 'reaction', userId: me.id, coupleId: couple!.id, payload: { threadId, targetId, kind } },
        (j) => j.kind === 'reaction' && (j.payload as { targetId: string }).targetId === targetId,
      ),
    [me.id, couple],
  )
}

/** Takes back something you wrote, for both of you. */
export function useDeleteMine() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (v: { table: 'answers' | 'messages'; id: string; mediaPath?: string | null }) => {
      if (v.mediaPath) await removeFile(v.mediaPath)
      must({ ...(await supabase.from(v.table).delete().eq('id', v.id)), data: true })
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['talk'] }),
  })
}

/** Finds words in questions, answers and messages. What you type goes in the body of the request, never in an address. */
export function useSearchTalk(text: string) {
  const { couple } = useSpace()
  const q = text.trim()
  return useQuery({
    queryKey: ['talk', couple?.id, 'search', q],
    queryFn: async () => new Map(must(await supabase.rpc('search_talk', { p_query: q })).map((r) => [r.thread_id, r.snippet])),
    enabled: !!couple && q.length > 1,
    gcTime: 60_000,
    placeholderData: (previous) => previous,
  })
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

export interface Streak {
  current: number; today_done: boolean; rest_available: boolean
  /** The day you both missed without losing your run: the one day off a week. */
  rest_day: string | null
  week: { day: string; done: boolean }[]
}
export function useStreak() {
  const { couple } = useSpace()
  const day = useToday()
  return useQuery({
    queryKey: ['talk', couple?.id, 'streak', day],
    queryFn: async () => must(await supabase.rpc('our_streak', { p_today: day }))[0] as unknown as Streak,
    enabled: !!couple,
  })
}
