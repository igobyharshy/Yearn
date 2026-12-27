import { AnimatePresence, motion } from 'motion/react'
import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Photograph from '~icons/material-symbols/add-photo-alternate-outline-rounded'
import Copy from '~icons/material-symbols/content-copy-outline-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Plan from '~icons/material-symbols/event-available-outline-rounded'
import Memory from '~icons/material-symbols/photo-library-outline-rounded'
import Mic from '~icons/material-symbols/mic-outline-rounded'
import Send from '~icons/material-symbols/send-rounded'
import { enter, springs } from '@/design/motion'
import { ago, today } from '@/lib/dates'
import { forgetFile, keepFile, shrinkPhoto } from '@/lib/files'
import { discard, retry } from '@/lib/outbox'
import { useFrame, useReducedMotion } from '@/lib/platform'
import { useListActions } from '@/lib/rows'
import { useCouple, useSpace } from '@/lib/space'
import type { Answer } from '@/lib/supabase'
import { draftKey, type InboxItem, type Option, useAnswer, useDeleteMine, useExchange, useMarkRead, useSendMessage } from '@/lib/talk'
import { TaskDialog, type TaskDraft } from '@/sections/plans/dialogs'
import { Button, Choice, ContextMenu, cx, Dialog, Field, IconButton, Menu, Person, Photo, Problem, Skeleton, snack } from '@/ui'
import styles from './Exchange.module.css'
import { Meeting } from './Meeting'
import { Reactions } from './Respond'
import { canRecord, LONGEST, Recorder, VoicePlayer } from './Voice'

/** "Me" and "you" are stored from the writer's side, so a partner's pick has to be turned around. */
export function choiceLabel(item: Pick<InboxItem, 'kind' | 'options'>, choice: string | null, names: { author: string; other: string }): string {
  if (choice === 'both') return 'Both'
  if (choice === 'neither') return 'Neither'
  if (item.kind === 'most_likely') return choice === 'me' ? names.author : names.other
  return item.options.find((o) => o.id === choice)?.label ?? ''
}

export function optionsFor(item: Pick<InboxItem, 'kind' | 'options'>, me: string, partner: string): Option[] {
  const own = item.kind === 'most_likely' ? [{ id: 'me', label: me }, { id: 'you', label: partner }] : item.options
  return [...own, { id: 'both', label: item.kind === 'choice' ? 'More than one of these' : 'Both' }, { id: 'neither', label: item.kind === 'choice' ? 'None of these' : 'Neither' }]
}

/** One prompt from question to answers to talking about it. `hero` is today's question, which gets the room it deserves on a computer. */
export function Exchange({ item, hero, top }: { item: InboxItem; hero?: boolean; /** Said above the question, on its tile. */ top?: ReactNode }) {
  const big = useFrame() === 'desktop' && hero
  const reduced = useReducedMotion()
  const { me, partner } = useSpace()
  const { mine, theirs, messages, reactions, unsent, error, writtenFor, isPending, problem, refetch } = useExchange(item.thread_id)
  const { mutate: markRead } = useMarkRead()
  const save = useAnswer()
  const remove = useDeleteMine()
  const [editing, setEditing] = useState(false)
  const [planning, setPlanning] = useState<TaskDraft | null>(null)
  const [deleting, setDeleting] = useState<Deleting | null>(null)
  const memories = useListActions('memories')
  const theirName = partner?.display_name ?? 'Your partner'
  const answered = !!mine && !mine.passed
  const both = answered && !!theirs && !theirs.passed
  const swapped = !!error && !!writtenFor && writtenFor !== item.prompt_id

  // Looking at it is what makes it read, on every device.
  const unread = item.unread
  useEffect(() => {
    if (!both || unread === 0) return
    const mark = () => document.visibilityState === 'visible' && markRead(item.thread_id)
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [both, unread, item.thread_id, markRead])

  // Open where the news is, and stay with the conversation as it grows.
  const list = useRef<HTMLUListElement>(null)
  const news = useRef(unread)
  const count = useRef<number>(undefined)
  const last = messages.at(-1)
  useLayoutEffect(() => {
    const before = count.current
    if (isPending || !both) return
    count.current = messages.length
    if (before === undefined) {
      const fresh = messages.filter((m) => m.author_id !== me.id).slice(-news.current)[0]
      if (news.current > 0 && fresh) list.current?.querySelector(`[data-message="${fresh.id}"]`)?.scrollIntoView({ block: 'center' })
    } else if (messages.length > before && (last?.author_id === me.id || nearEnd(list.current))) {
      list.current?.lastElementChild?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
    }
  }, [isPending, both, messages, last, me.id, reduced])

  if (problem && item.i_answered && !mine) return <Problem error={problem} retry={refetch} />
  if (isPending && item.i_answered) return <Skeleton height={320} radius={28} />

  const plan = (text: string | null) => ({ id: 'plan', label: 'Make it a plan', icon: <Plan />, run: () => setPlanning({ title: firstLine(text), thread_id: item.thread_id }) })
  const remember = (text: string | null) => ({
    id: 'remember', label: 'Keep as a memory', icon: <Memory />, run: () => {
      memories.add({ title: item.body.slice(0, 200), body: text, happened_on: today(), media_path: null, thread_id: item.thread_id, bucket_item_id: null })
      snack('Kept in your memories.')
    },
  })

  return (
    <article className={styles.exchange}>
      <header className={cx('tile', styles.head, hero && styles.hero)} data-tone="deep">
        {top && <div className={styles.top}>{top}</div>}
        {item.intro && <p className={cx('body-l', styles.intro)}>{item.intro}</p>}
        <h2 className={cx(item.body.length > 90 ? 'headline-m' : 'display-s', styles.prompt)}>{item.body}</h2>
        <div className={styles.foot}>
          <p className="body-l quiet" role="status">{turnLine(item, answered, theirName, !!partner)}</p>
          <Meeting me={me} partner={partner} mine={answered} theirs={item.partner_answered} size={big ? 120 : hero ? 84 : 64} />
        </div>
      </header>

      <AnimatePresence mode="popLayout" initial={false}>
        {!mine || editing ? (
          <motion.div key="write" {...enter}>
            <Composer item={item} saved={mine} savedFor={writtenFor} partnerName={partner ? theirName : null} roomy={big}
              onSend={(draft) => { save({ threadId: item.thread_id, promptId: item.prompt_id, dropFile: mine?.media_path && mine.media_path !== draft.mediaPath ? mine.media_path : undefined, ...draft }, mine?.id); setEditing(false) }}
              onCancel={editing ? () => setEditing(false) : undefined} />
          </motion.div>
        ) : (
          <motion.div key="answers" className={styles.answers} {...enter}>
            <Bubble who="you" name={me.display_name} profile={me} answer={mine} item={item} other={theirName}
              reaction={both && <Reactions threadId={item.thread_id} targetId={mine.id} mineToReact={false} reactions={reactions} name={theirName} />}
              action={!unsent && <>
                {(item.kind === 'open' || !both) && <IconButton label={mine.passed ? 'Answer after all' : 'Edit your answer'} onPress={() => setEditing(true)}><Edit /></IconButton>}
                <Menu label="More for your answer" actions={[
                  !mine.passed && plan(mine.body), both && remember(mine.body),
                  { id: 'delete', label: mine.passed ? 'Undo passing' : 'Delete your answer', icon: <Delete />, danger: !mine.passed, run: () => (mine.passed ? remove.mutate({ table: 'answers', id: mine.id }) : setDeleting({ table: 'answers', id: mine.id, mediaPath: mine.media_path })) },
                ]} />
              </>} />
            {error && (
              <div className={styles.refused} role="alert">
                <p>{error}</p>
                {swapped ? <Button look="text" size="s" onPress={() => setEditing(true)}>Change it</Button> : <Button look="text" size="s" onPress={() => retry(mine.id)}>Try again</Button>}
                <Button look="text" size="s" onPress={() => discard(mine.id)}>Discard</Button>
              </div>
            )}
            {both && (
              <motion.div initial={{ opacity: 0, y: 40, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ default: { ...springs.spatial, delay: 0.26 }, opacity: { ...springs.effects, delay: 0.26 } }}>
                <Bubble who="them" name={theirName} profile={partner} answer={theirs!} item={item} other={me.display_name}
                  reaction={<Reactions threadId={item.thread_id} targetId={theirs!.id} mineToReact reactions={reactions} name={theirName} />}
                  action={<Menu label={`More for ${theirName}'s answer`} actions={[plan(theirs!.body), remember(theirs!.body)]} />} />
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {both && !editing && (
        <section className={styles.after} aria-label="Talk about it">
          {item.follow_up && <p className={cx('tile', styles.followUp)}><span className="title-s">Go further</span>{item.follow_up}</p>}
          <ul className={styles.messages} ref={list}>
            <AnimatePresence initial={false}>
              {messages.map((m) => {
                const isMine = m.author_id === me.id
                const actions = m.unsent ? [] : [plan(m.body), isMine && { id: 'delete', label: 'Delete message', icon: <Delete />, danger: true, run: () => setDeleting({ table: 'messages' as const, id: m.id }) }]
                return (
                  <motion.li key={m.id} data-message={m.id} className={cx(styles.message, isMine ? styles.mine : styles.theirs)} initial={{ opacity: 0, y: 16, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ default: springs.spatialFast, opacity: springs.effects }}>
                    <span className="visually-hidden">{isMine ? 'You' : theirName}: </span>
                    <ContextMenu label="This message" actions={[{ id: 'copy', label: 'Copy', icon: <Copy />, run: () => void navigator.clipboard.writeText(m.body) }, ...actions]}><p>{m.body}</p></ContextMenu>
                    <div className={styles.under}>
                      <span className="body-s quiet">{m.unsent === 'refused' ? 'Not sent' : m.unsent ? 'Sending' : ago(m.created_at)}</span>
                      {m.unsent === 'refused' && <><Button look="text" size="s" onPress={() => retry(m.id)}>Try again</Button><Button look="text" size="s" onPress={() => discard(m.id)}>Discard</Button></>}
                      {!m.unsent && <Reactions threadId={item.thread_id} targetId={m.id} mineToReact={!isMine} reactions={reactions} name={theirName} />}
                      {!m.unsent && <Menu label="More for this message" actions={actions} />}
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        </section>
      )}
      {both && !editing && <MessageBox threadId={item.thread_id} name={theirName} />}
      <TaskDialog open={!!planning} draft={planning ?? undefined} onClose={() => setPlanning(null)} />
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title={deleting?.table === 'messages' ? 'Delete this message?' : 'Delete your answer?'}
        actions={<><Button look="text" onPress={() => setDeleting(null)}>Keep it</Button>
          <Button look="danger" busy={remove.isPending} onPress={() => remove.mutate(deleting!, { onSuccess: () => setDeleting(null), onError: (e) => snack(e.message) })}>Delete</Button></>}>
        <p>{deleting?.table === 'messages' ? 'It goes for both of you.' : both ? `It goes for both of you, and ${theirName}'s answer closes again until you write a new one.` : 'It goes for good. You can answer again any time.'}</p>
      </Dialog>
    </article>
  )
}

/** Is the end of the conversation on the screen? If not, somebody is reading further up, and the page stays put. */
const nearEnd = (list: HTMLElement | null) => !!list && list.getBoundingClientRect().bottom < innerHeight + 160

type Deleting = { table: 'answers' | 'messages'; id: string; mediaPath?: string | null }

const firstLine = (text: string | null) => {
  const line = (text ?? '').trim().split('\n')[0]!
  return line.length > 90 ? `${line.slice(0, 88).trimEnd()}…` : line
}

function turnLine(item: InboxItem, answered: boolean, name: string, paired: boolean): string {
  if (item.partner_passed) return `${name} passed on this one.`
  if (item.i_passed) return 'You passed on this one.'
  if (answered && item.partner_answered) return 'You have both answered.'
  if (answered) return paired ? `Your answer is in. It opens for ${name} when they answer.` : 'Your answer is in. Your partner can answer once they join.'
  if (item.partner_answered) return `${name} has answered. Answer to open it.`
  return paired ? 'Neither of you has answered yet.' : 'You can go first. Your answer waits here for your partner.'
}

interface Draft { body?: string | null; choice?: string | null; passed?: boolean; mediaPath?: string | null; mediaKind?: 'photo' | 'voice' | null }

/** Words not sent yet, and the question they were written for. Older drafts are the words alone. */
function readDraft(key: string): { body: string; prompt?: string } | null {
  const raw = localStorage.getItem(key)
  try {
    const draft = JSON.parse(raw ?? 'null')
    if (typeof draft?.body === 'string') return draft
  } catch { /* the words alone */ }
  return raw === null ? null : { body: raw }
}

function Composer({ item, saved, savedFor, partnerName, roomy, onSend, onCancel }: {
  item: InboxItem; saved: Answer | null; savedFor?: string; partnerName: string | null; roomy?: boolean; onCancel?: () => void; onSend: (draft: Draft) => void
}) {
  const { me, couple } = useCouple()
  const kept = draftKey(item.thread_id)
  const [draft] = useState(() => readDraft(kept))
  const [body, setBody] = useState(draft?.body ?? saved?.body ?? '')
  const [pick, setPick] = useState<string | null>(saved?.choice ?? null)
  // The daily question can be swapped while you write. Your words stay, and you decide if they still fit.
  const [writtenFor, setWrittenFor] = useState((draft ? draft.prompt : savedFor) ?? item.prompt_id)
  const swapped = writtenFor !== item.prompt_id
  const choice = swapped ? null : pick
  const setChoice = (v: string | null) => { setPick(v); setWrittenFor(item.prompt_id) }
  const [media, setMedia] = useState<{ path: string; kind: 'photo' | 'voice' } | null>(saved?.media_path ? { path: saved.media_path, kind: saved.media_kind as 'photo' | 'voice' } : null)
  const [recording, setRecording] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const isOpen = item.kind === 'open'
  const ready = !recording && !preparing && (isOpen ? body.trim().length > 0 || !!media : choice !== null)

  const write = (v: string) => {
    setBody(v)
    setWrittenFor(item.prompt_id)
    if (v) localStorage.setItem(kept, JSON.stringify({ body: v, prompt: item.prompt_id }))
    else localStorage.removeItem(kept)
  }
  const send = (draft: Draft) => {
    localStorage.removeItem(kept)
    onSend(draft)
  }
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (ready) send(isOpen ? { body: body.trim() || null, mediaPath: media?.path ?? null, mediaKind: media?.kind ?? null } : { choice, body: body.trim() || null })
  }
  const drop = () => {
    if (media && media.path !== saved?.media_path) void forgetFile(media.path)
    setMedia(null)
  }
  const attach = async (make: () => Promise<Blob>, kind: 'photo' | 'voice') => {
    setProblem(null)
    setPreparing(true)
    try {
      const path = await keepFile(await make(), couple.id, me.id)
      drop()
      setMedia({ path, kind })
    } catch (e) {
      setProblem((e as Error).message)
    } finally {
      setPreparing(false)
    }
  }

  return (
    <form className={cx('tile', styles.composer)} onSubmit={submit}
      onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() } }}>
      {swapped && (body || media) && (
        <div className={styles.swapped} role="status">
          <p>The question was swapped after you wrote this. Your words are still here.</p>
          <Button look="text" size="s" onPress={() => { drop(); write('') }}>Start again</Button>
        </div>
      )}
      {!isOpen && (
        <Choice look="cards" label="Your answer" hideLabel value={choice} onChange={setChoice} options={optionsFor(item, me.display_name, partnerName ?? 'My partner')} />
      )}
      <Field label={isOpen ? 'Your answer' : 'Say why, if you like'} multiline rows={!isOpen ? 2 : roomy ? 6 : 4} value={body} onChange={write} maxLength={4000}
        help={!isOpen ? undefined : partnerName ? `${partnerName} sees this only after answering too.` : 'It opens once your partner has joined and answered too.'} />
      {media && (
        <div className={styles.attached}>
          {media.kind === 'photo' ? <Photo path={media.path} alt="your photo" className={styles.photo} /> : <div className={cx(styles.bubble, styles.you, styles.voiceDraft)}><VoicePlayer path={media.path} name="you" /></div>}
          <Button look="text" size="s" onPress={drop}>{media.kind === 'photo' ? 'Remove photo' : 'Remove recording'}</Button>
        </div>
      )}
      {recording && <Recorder onCancel={() => setRecording(false)} onDone={(blob) => { setRecording(false); void attach(async () => blob, 'voice') }} onError={(e) => { setRecording(false); setProblem(e.message) }} />}
      {problem && <p className={styles.problem} role="alert">{problem}</p>}
      <div className={styles.actions}>
        {isOpen && !recording && !media && (
          <div className={styles.attach}>
            <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void attach(() => shrinkPhoto(f), 'photo') }} />
            <IconButton label="Add a photo" isPending={preparing} onPress={() => picker.current?.click()}><Photograph /></IconButton>
            {canRecord() && <IconButton label={`Say it instead, up to ${LONGEST} seconds`} onPress={() => { setProblem(null); setRecording(true) }}><Mic /></IconButton>}
          </div>
        )}
        {onCancel
          ? <Button look="text" onPress={() => { localStorage.removeItem(kept); if (media && media.path !== saved?.media_path) void forgetFile(media.path); onCancel() }}>Cancel</Button>
          : <Button look="text" onPress={() => send({ passed: true })}>Pass</Button>}
        <Button type="submit" isDisabled={!ready}>{saved ? 'Save' : 'Send answer'}</Button>
      </div>
    </form>
  )
}

function Bubble({ who, name, profile, answer, item, other, action, reaction }: {
  who: 'you' | 'them'; name: string; profile: Parameters<typeof Person>[0]['profile']; answer: Answer; item: InboxItem; other: string; action?: React.ReactNode; reaction?: React.ReactNode
}) {
  return (
    <section className={cx(styles.bubble, styles[who])} aria-label={who === 'you' ? 'Your answer' : `${name}'s answer`}>
      <div className={styles.who}>
        <Person profile={profile} who={who} size={32} />
        <span className="title-s">{who === 'you' ? 'You' : name}</span>
        {answer.edited_at && <span className="body-s">edited</span>}
        <span className={styles.action}>{action}</span>
      </div>
      {answer.passed ? <p className="body-l">Passed. That is always fine.</p> : (
        <>
          {answer.choice && <p className="title-l">{choiceLabel(item, answer.choice, { author: name, other })}</p>}
          {answer.body && <p className={cx('body-l', styles.words)}>{answer.body}</p>}
          {answer.media_path && (answer.media_kind === 'voice'
            ? <VoicePlayer path={answer.media_path} name={who === 'you' ? 'you' : name} />
            : <Photo path={answer.media_path} alt={who === 'you' ? 'your photo' : `${name}'s photo`} className={styles.photo} />)}
        </>
      )}
      {reaction && <div className={styles.reactRow}>{reaction}</div>}
    </section>
  )
}

function MessageBox({ threadId, name }: { threadId: string; name: string }) {
  const kept = `yearn.draft.message.${threadId}`
  const [text, setText] = useState(() => localStorage.getItem(kept) ?? '')
  const send = useSendMessage()
  const write = (v: string) => {
    setText(v)
    if (v) localStorage.setItem(kept, v)
    else localStorage.removeItem(kept)
  }
  const submit = () => {
    if (!text.trim()) return
    send(threadId, text.trim())
    write('')
  }
  return (
    <form data-dock className={styles.dock} onSubmit={(e) => { e.preventDefault(); submit() }}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}>
      <div className={styles.messageBox}>
        <textarea aria-label={`Message ${name}`} placeholder={`Message ${name}`} rows={1} value={text} maxLength={4000} onChange={(e) => write(e.target.value)} />
        <IconButton label="Send" look={text.trim() ? 'filled' : 'plain'} type="submit" isDisabled={!text.trim()}><Send /></IconButton>
      </div>
    </form>
  )
}
