import { AnimatePresence, motion } from 'motion/react'
import { type FormEvent, useEffect, useState } from 'react'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Send from '~icons/material-symbols/send-rounded'
import { enter, springs } from '@/design/motion'
import { ago } from '@/lib/dates'
import { discard, retry } from '@/lib/outbox'
import { useSpace } from '@/lib/space'
import type { Answer } from '@/lib/supabase'
import { type InboxItem, type Option, useAnswer, useExchange, useMarkRead, useSendMessage } from '@/lib/talk'
import { Button, Choice, cx, Field, IconButton, Person, Skeleton } from '@/ui'
import styles from './Exchange.module.css'
import { Meeting } from './Meeting'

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

/** One prompt from question to answers to talking about it. Used for today's question and for any conversation. */
export function Exchange({ item }: { item: InboxItem }) {
  const { me, partner } = useSpace()
  const { mine, theirs, messages, unsent, error, isPending } = useExchange(item.thread_id)
  const { mutate: markRead } = useMarkRead()
  const save = useAnswer()
  const [editing, setEditing] = useState(false)
  const theirName = partner?.display_name ?? 'Your partner'
  const answered = !!mine && !mine.passed
  const both = answered && !!theirs && !theirs.passed

  // Looking at it is what makes it read, on every device.
  const unread = item.unread
  useEffect(() => {
    if (!both || unread === 0) return
    const mark = () => document.visibilityState === 'visible' && markRead(item.thread_id)
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [both, unread, item.thread_id, markRead])

  if (isPending && item.i_answered) return <Skeleton height={320} radius={28} />

  return (
    <article className={styles.exchange}>
      <header className={styles.head}>
        <Meeting me={me} partner={partner} mine={answered} theirs={item.partner_answered} />
        <h2 className={cx(item.body.length > 90 ? 'headline-m' : 'display-s', styles.prompt)}>{item.body}</h2>
        <p className="body-l quiet" role="status">{turnLine(item, answered, theirName, !!partner)}</p>
      </header>

      <AnimatePresence mode="popLayout" initial={false}>
        {!mine || editing ? (
          <motion.div key="write" {...enter}>
            <Composer item={item} saved={mine} partnerName={theirName}
              onSend={(draft) => { save({ threadId: item.thread_id, ...draft }, mine?.id); setEditing(false) }}
              onCancel={editing ? () => setEditing(false) : undefined} />
          </motion.div>
        ) : (
          <motion.div key="answers" className={styles.answers} {...enter}>
            <Bubble who="you" name={me.display_name} profile={me} answer={mine} item={item} other={theirName}
              action={(item.kind === 'open' || !both) && !unsent && (
                <IconButton label={mine.passed ? 'Answer after all' : 'Edit your answer'} onPress={() => setEditing(true)}><Edit /></IconButton>
              )} />
            {error && (
              <div className={styles.refused} role="alert">
                <p>{error}</p>
                <Button look="text" size="s" onPress={() => retry(mine.id)}>Try again</Button>
                <Button look="text" size="s" onPress={() => discard(mine.id)}>Discard</Button>
              </div>
            )}
            {both && (
              <motion.div initial={{ opacity: 0, y: 40, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ default: { ...springs.spatial, delay: 0.18 }, opacity: { ...springs.effects, delay: 0.18 } }}>
                <Bubble who="them" name={theirName} profile={partner} answer={theirs!} item={item} other={me.display_name} />
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {both && !editing && (
        <section className={styles.after} aria-label="Talk about it">
          {item.follow_up && <p className={styles.followUp}><span className="title-s">Go further</span>{item.follow_up}</p>}
          <ul className={styles.messages}>
            <AnimatePresence initial={false}>
              {messages.map((m) => {
                const isMine = m.author_id === me.id
                return (
                  <motion.li key={m.id} className={cx(styles.message, isMine ? styles.mine : styles.theirs)} initial={{ opacity: 0, y: 16, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ default: springs.spatialFast, opacity: springs.effects }}>
                    <span className="visually-hidden">{isMine ? 'You' : theirName}: </span>
                    <p>{m.body}</p>
                    <span className="body-s quiet">{m.unsent === 'refused' ? 'Not sent' : m.unsent ? 'Sending' : ago(m.created_at)}</span>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
          <MessageBox threadId={item.thread_id} name={theirName} />
        </section>
      )}
    </article>
  )
}

function turnLine(item: InboxItem, answered: boolean, name: string, paired: boolean): string {
  if (item.partner_passed) return `${name} passed on this one.`
  if (item.i_passed) return 'You passed on this one.'
  if (answered && item.partner_answered) return 'You have both answered.'
  if (answered) return paired ? `Your answer is in. It opens for ${name} when they answer.` : 'Your answer is in. Your partner can answer once they join.'
  if (item.partner_answered) return `${name} has answered. Answer to open it.`
  return 'Neither of you has answered yet.'
}

function Composer({ item, saved, partnerName, onSend, onCancel }: {
  item: InboxItem; saved: Answer | null; partnerName: string; onCancel?: () => void
  onSend: (draft: { body?: string | null; choice?: string | null; passed?: boolean }) => void
}) {
  const { me } = useSpace()
  const draftKey = `yearn.draft.${item.thread_id}`
  const [body, setBody] = useState(() => localStorage.getItem(draftKey) ?? saved?.body ?? '')
  const [choice, setChoice] = useState<string | null>(saved?.choice ?? null)
  const isOpen = item.kind === 'open'
  const ready = isOpen ? body.trim().length > 0 : choice !== null

  const write = (v: string) => {
    setBody(v)
    if (v) localStorage.setItem(draftKey, v)
    else localStorage.removeItem(draftKey)
  }
  const send = (draft: Parameters<typeof onSend>[0]) => {
    localStorage.removeItem(draftKey)
    onSend(draft)
  }
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (ready) send(isOpen ? { body: body.trim() } : { choice, body: body.trim() || null })
  }

  return (
    <form className={styles.composer} onSubmit={submit}
      onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() } }}>
      {!isOpen && (
        <Choice look="cards" label="Your answer" hideLabel value={choice} onChange={setChoice} options={optionsFor(item, me.display_name, partnerName)} />
      )}
      <Field label={isOpen ? 'Your answer' : 'Say why, if you like'} multiline rows={isOpen ? 4 : 2} value={body} onChange={write} maxLength={4000}
        help={isOpen ? `${partnerName} sees this only after answering too.` : undefined} />
      <div className={styles.actions}>
        {onCancel
          ? <Button look="text" onPress={() => { localStorage.removeItem(draftKey); onCancel() }}>Cancel</Button>
          : <Button look="text" onPress={() => send({ passed: true })}>Pass on this one</Button>}
        <Button type="submit" isDisabled={!ready}>{saved ? 'Save' : 'Send answer'}</Button>
      </div>
    </form>
  )
}

function Bubble({ who, name, profile, answer, item, other, action }: {
  who: 'you' | 'them'; name: string; profile: Parameters<typeof Person>[0]['profile']; answer: Answer; item: InboxItem; other: string; action?: React.ReactNode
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
        </>
      )}
    </section>
  )
}

function MessageBox({ threadId, name }: { threadId: string; name: string }) {
  const [text, setText] = useState('')
  const send = useSendMessage()
  const submit = () => {
    if (!text.trim()) return
    send(threadId, text.trim())
    setText('')
  }
  return (
    <form className={styles.messageBox} onSubmit={(e) => { e.preventDefault(); submit() }}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}>
      <textarea aria-label={`Message ${name}`} placeholder={`Message ${name}`} rows={1} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} />
      <IconButton label="Send" look={text.trim() ? 'filled' : 'plain'} type="submit" isDisabled={!text.trim()}><Send /></IconButton>
    </form>
  )
}
