import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { buildExport, type Section } from './export'
import { forgetOtherDevices } from './nudges'
import { pickLabels } from './picks'
import { isNative } from './platform'
import { refreshSpace, useSession, useSpace } from './space'
import { type Couple, must, type Profile, supabase, toYearnError, YearnError } from './supabase'
import type { InboxItem } from './talk'

const nothing = { data: true as const }

/** Saves part of your own profile, and shows it straight away. */
export function useSaveProfile() {
  const { me } = useSpace()
  return useMutation({
    mutationFn: async (v: Partial<Pick<Profile, 'display_name' | 'fruit' | 'face' | 'fruit_color' | 'birthday' | 'timezone'>>) =>
      must({ ...(await supabase.from('profiles').update(v).eq('id', me.id)), ...nothing }),
    onSuccess: () => refreshSpace(),
  })
}

export function useSaveCouple() {
  const { couple } = useSpace()
  return useMutation({
    mutationFn: async (v: Partial<Pick<Couple, 'together_since' | 'stage' | 'living' | 'depth'>>) =>
      must({ ...(await supabase.from('couples').update(v).eq('id', couple!.id)), ...nothing }),
    onSuccess: () => refreshSpace(),
  })
}

// Topics --------------------------------------------------------------------

/** Which topics I have on. A topic comes up only when both people have it on. */
export function useMyTopics() {
  const { me } = useSpace()
  const client = useQueryClient()
  const key = ['couple', me.id, 'my-topics']
  const topics = useQuery({ queryKey: ['topics'], queryFn: async () => must(await supabase.from('topics').select('*').order('position')), staleTime: Infinity })
  const mine = useQuery({
    queryKey: key,
    queryFn: async () => Object.fromEntries(must(await supabase.from('topic_preferences').select('topic, enabled').eq('user_id', me.id)).map((r) => [r.topic, r.enabled])),
  })
  const save = useMutation({
    mutationFn: async (v: { topic: string; enabled: boolean }) =>
      must({ ...(await supabase.from('topic_preferences').upsert({ user_id: me.id, ...v })), ...nothing }),
    onMutate: async (v) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData(key)
      client.setQueryData(key, (old: Record<string, boolean> | undefined) => ({ ...old, [v.topic]: v.enabled }))
      return { before }
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.before),
    onSettled: () => { void client.invalidateQueries({ queryKey: ['couple'] }); void client.invalidateQueries({ queryKey: ['talk'] }) },
  })
  return { topics, mine, save, isOn: (t: { slug: string; sensitive: boolean }) => mine.data?.[t.slug] ?? !t.sensitive }
}

// Password ------------------------------------------------------------------

/** Asks for the current password first, so a phone left on a table is not enough to lock someone out. */
export function useChangePassword() {
  const session = useSession()
  return useMutation({
    mutationFn: async (v: { current: string; next: string }) => {
      const email = session && session !== 'loading' ? session.user.email : null
      if (!email) throw new YearnError('Please sign in again.', 'signed_out')
      const known = await supabase.auth.signInWithPassword({ email, password: v.current })
      if (known.error) {
        throw known.error.code === 'invalid_credentials' ? new YearnError('That is not your current password.', 'wrong_password') : toYearnError(known.error)
      }
      const { error } = await supabase.auth.updateUser({ password: v.next })
      if (error) throw error.code === 'same_password' ? new YearnError('That is the password you have now.', 'same') : error.code === 'weak_password' ? new YearnError('Choose a longer password that is harder to guess.', 'weak') : toYearnError(error)
      // Every other device has to sign in again with the new one.
      await supabase.auth.signOut({ scope: 'others' })
      await forgetOtherDevices().catch(() => {}) // the password has changed, whatever happens here
    },
  })
}

// What I wrote ---------------------------------------------------------------

const media = () => supabase.storage.from('media')

/** Removes my photos and recordings, from one relationship or all of them. The rows that point at them go right after. */
async function deleteMyFiles(coupleId?: string) {
  for (;;) {
    const paths = must(await supabase.rpc('my_files', coupleId ? { p_couple: coupleId } : {})).slice(0, 100)
    if (!paths.length) return
    const gone = await media().remove(paths)
    if (gone.error) throw toYearnError(gone.error)
    if (!gone.data.length) throw new YearnError('Your photos could not be deleted, so nothing else was. Try again in a moment.', 'files', true)
  }
}

export function useMyPast() {
  const { me } = useSpace()
  return useQuery({
    queryKey: ['couple', me.id, 'past'],
    queryFn: async () => must(await supabase.rpc('my_past')).filter((p) => p.answers + p.messages + p.other > 0).sort((a, b) => b.ended_at.localeCompare(a.ended_at)),
  })
}

export function useDeletePast() {
  const { me } = useSpace()
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (coupleId: string) => {
      await deleteMyFiles(coupleId)
      must({ ...(await supabase.rpc('delete_my_past', { p_couple: coupleId })), ...nothing })
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['couple', me.id, 'past'] }),
  })
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      await deleteMyFiles()
      must({ ...(await supabase.rpc('delete_my_account')), ...nothing })
      await supabase.auth.signOut({ scope: 'local' })
    },
  })
}

// A copy of what I wrote ------------------------------------------------------

const asData = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

/** One page with everything you wrote, photos and recordings included. It is made on this device and goes nowhere else. */
export function useDownload() {
  const { me } = useSpace()
  return useMutation({
    mutationFn: async () => {
      const found = await Promise.all([
        supabase.from('answers').select('body, choice, choices, passed, media_path, media_kind, answered_at, threads(prompts(kind, body, options))').eq('author_id', me.id).order('answered_at'),
        supabase.from('messages').select('body, created_at, threads(prompts(body))').eq('author_id', me.id).order('created_at'),
        supabase.from('repair_sides').select('happened, feelings, need, own_part, reflection, repairs(title, created_at)').eq('user_id', me.id),
        supabase.from('checkins').select('*').eq('user_id', me.id).order('week'),
        supabase.from('memories').select('*').eq('created_by', me.id).order('happened_on'),
        supabase.from('bucket_items').select('*').eq('created_by', me.id).order('created_at'),
        supabase.from('tasks').select('*').eq('created_by', me.id).order('created_at'),
        supabase.from('events').select('*').eq('created_by', me.id).order('created_at'),
      ])
      const [answers, messages, sides, checkins] = [must(found[0]), must(found[1]), must(found[2]), must(found[3])]
      const [memories, wishes, tasks, events] = [must(found[4]), must(found[5]), must(found[6]), must(found[7])]
      const file = async (path: string | null) => {
        if (!path) return undefined
        const { data } = await media().download(path)
        return data ? asData(data) : undefined
      }
      const sections: Section[] = [
        { title: 'Answers', entries: [] }, { title: 'Messages', entries: messages.map((m) => ({ when: m.created_at, title: m.threads?.prompts?.body, text: m.body })) },
        { title: 'Repair', entries: sides.map((s) => ({ when: s.repairs?.created_at, title: s.repairs?.title, lines: [['What happened', s.happened], ['How it felt', s.feelings.join(', ')], ['What I need', s.need], ['My part', s.own_part], ['What I heard', s.reflection]] })) },
        { title: 'Weekly check-ins', entries: checkins.map((c) => ({ when: c.week, lines: [['Closeness', `${c.closeness} of 5`], ['Energy', `${c.energy} of 5`], ['Went well', c.went_well], ['Would like more of', c.want_more]] })) },
        { title: 'Memories', entries: [] }, { title: 'Wishes', entries: wishes.map((w) => ({ when: w.created_at, title: w.title, text: w.note })) },
        { title: 'To-dos', entries: tasks.map((t) => ({ when: t.created_at, title: t.title, text: t.note })) },
        { title: 'Dates', entries: events.map((e) => ({ when: e.starts_at ?? e.on_date, title: e.title, lines: [['Where', e.place], ['Note', e.note]] })) },
      ]
      // One file at a time, so a long history does not have to fit in memory twice.
      for (const a of answers) {
        const question = { kind: a.threads?.prompts?.kind ?? 'choice', options: a.threads?.prompts?.options ?? [] } as unknown as Pick<InboxItem, 'kind' | 'options'>
        const picked = pickLabels(question, a, { author: 'Me', other: 'My partner' }).join('\n')
        sections[0]!.entries.push({ when: a.answered_at, title: a.threads?.prompts?.body, text: a.passed ? 'Passed' : [picked, a.body].filter(Boolean).join('\n'), media: await file(a.media_path), mediaKind: a.media_kind })
      }
      for (const m of memories) sections[4]!.entries.push({ when: m.happened_on, title: m.title, text: m.body, media: await file(m.media_path), mediaKind: 'photo' })

      const page = buildExport(me.display_name, sections)
      const name = 'yearn-what-i-wrote.html'
      if (isNative) {
        const { uri } = await Filesystem.writeFile({ path: name, data: page, directory: Directory.Cache, encoding: Encoding.UTF8 })
        try { await Share.share({ files: [uri], dialogTitle: 'Save what you wrote' }) } catch (e) { if (!/cancel/i.test(String((e as Error).message))) throw e }
        await Filesystem.deleteFile({ path: name, directory: Directory.Cache }).catch(() => undefined)
        return
      }
      const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: name })
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    },
  })
}

// Help ------------------------------------------------------------------------

export function useHelpRequests() {
  const { me } = useSpace()
  const client = useQueryClient()
  const key = ['couple', me.id, 'help']
  const list = useQuery({ queryKey: key, queryFn: async () => must(await supabase.from('support_requests').select('*').order('created_at', { ascending: false })) })
  const send = useMutation({
    mutationFn: async (v: { id: string; subject: string; body: string }) => {
      const result = await supabase.from('support_requests').insert(v)
      if (result.error?.code !== '23505') must({ ...result, ...nothing })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  return { list, send }
}
