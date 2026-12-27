import { useRef, useState } from 'react'
import { Link } from 'react-aria-components'
import { useNavigate } from 'react-router'
import AddPhoto from '~icons/material-symbols/add-photo-alternate-outline-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Open from '~icons/material-symbols/open-in-full-rounded'
import Talk from '~icons/material-symbols/forum-outline-rounded'
import { calendarDay, fromIsoDate, today } from '@/lib/dates'
import { forgetFile, keepFile, shrinkPhoto } from '@/lib/files'
import { useSpace } from '@/lib/space'
import { type Memory, useMemories } from '@/lib/us'
import { HERO, useHero } from '@/shell/hero'
import { Button, ButtonLink, ContextMenu, cx, DateField, Dialog, Empty, Field, Menu, Pair, Person, Photo, Problem, Skeleton, snack } from '@/ui'
import styles from './us.module.css'

const longDay = (iso: string) => fromIsoDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

/** Your story, newest first, down to the day it began. */
export function Timeline({ onAdd, onEdit }: { onAdd: () => void; onEdit: (m: MemoryDraft) => void }) {
  const { me, partner, couple } = useSpace()
  const { months, error, isPending, refetch } = useMemories()
  if (isPending) return <div className={styles.photos}><Skeleton height={280} radius={28} /><Skeleton height={280} radius={28} /></div>
  if (error) return <Problem error={error} retry={() => void refetch()} />
  if (!months.length) {
    return (
      <Empty title="Your story, as you go" shape="heart" action={<Button icon={<AddPhoto />} onPress={onAdd}>Add your first memory</Button>}>
        A photo, a sentence, the day it happened. You can also keep any answer from Talk, and every wish you tick off.
      </Empty>
    )
  }
  return (
    <div className={styles.timeline}>
      {months.map(({ month, memories }) => (
        <section key={month} className={styles.month}>
          <h2 className="headline-s">{fromIsoDate(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <ul className={styles.photos} data-board>
            {memories.map((m) => <li key={m.id} data-photo={!!m.media_path || undefined}><Tile memory={m} onEdit={() => onEdit(m)} /></li>)}
          </ul>
        </section>
      ))}
      {couple?.together_since && (
        <section className={styles.began}>
          <Pair me={me} partner={partner} size={56} />
          <h2 className="headline-s">It began</h2>
          <p className="body-l quiet">{longDay(couple.together_since)}</p>
        </section>
      )}
    </div>
  )
}

function Tile({ memory: m, onEdit }: { memory: Memory; onEdit: () => void }) {
  const navigate = useNavigate()
  const hero = useHero(`/us/memory/${m.id}`)
  return (
    <ContextMenu label={m.title} actions={[
      { id: 'open', label: 'Open', icon: <Open />, run: () => void navigate(`/us/memory/${m.id}`) },
      { id: 'edit', label: 'Edit', icon: <Edit />, run: onEdit },
      !!m.thread_id && { id: 'talk', label: 'Open the conversation', icon: <Talk />, run: () => void navigate(`/talk/${m.thread_id}`) },
    ]}>
    <Link href={`/us/memory/${m.id}`} className={cx('tile', styles.tile, !m.media_path && styles.words)}>
      {m.media_path && <Photo path={m.media_path} alt="" plain className={styles.tilePhoto} style={hero} />}
      <span className="title-l">{m.title}</span>
      {!m.media_path && m.body && <span className={cx('body-m', styles.excerpt)}>{m.body}</span>}
      <span className="body-m quiet">{fromIsoDate(m.happened_on).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric' })}{m.unsent && ' · Not sent yet'}</span>
    </Link>
    </ContextMenu>
  )
}

export function MemoryView({ id, onEdit }: { id: string; onEdit: (m: MemoryDraft) => void }) {
  const { me, partner } = useSpace()
  const { items, isPending, error, refetch, remove } = useMemories()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const m = items.find((x) => x.id === id)
  if (isPending) return <Skeleton height={420} radius={28} />
  if (error) return <Problem error={error} retry={() => void refetch()} />
  if (!m) return <Empty title="This memory is not here any more" shape="heart" action={<ButtonLink href="/us" look="tonal">All memories</ButtonLink>} />
  const mine = m.created_by === me.id
  return (
    <article className={cx('tile', styles.memory)}>
      {m.media_path && <Photo path={m.media_path} alt={m.title} className={styles.big} style={HERO} />}
      <header>
        <h2 className="headline-l">{m.title}</h2>
        <Menu label="More for this memory" actions={[
          { id: 'edit', label: 'Edit', icon: <Edit />, run: () => onEdit(m) },
          { id: 'delete', label: 'Delete', icon: <Delete />, danger: true, run: () => setDeleting(true) },
        ]} />
      </header>
      <p className={cx('body-l quiet', styles.byline)}><Person profile={mine ? me : partner} who={mine ? 'you' : 'them'} size={24} />{longDay(m.happened_on)}, added by {mine ? 'you' : partner?.display_name ?? 'your partner'}</p>
      {m.body && <p className={cx('body-l', styles.story)}>{m.body}</p>}
      {m.thread_id && <ButtonLink href={`/talk/${m.thread_id}`} look="tonal" icon={<Talk />} className={styles.start}>Open the conversation</ButtonLink>}
      <Dialog open={deleting} onClose={() => setDeleting(false)} title="Delete this memory?"
        actions={<><Button look="text" onPress={() => setDeleting(false)}>Keep it</Button>
          <Button look="danger" onPress={() => { remove(m.id, m.media_path); snack('Memory deleted.'); void navigate('/us', { replace: true }) }}>Delete</Button></>}>
        <p>It goes for both of you{m.media_path ? ', and so does the photo' : ''}.</p>
      </Dialog>
    </article>
  )
}

export type MemoryDraft = Partial<Pick<Memory, 'id' | 'title' | 'body' | 'happened_on' | 'media_path' | 'bucket_item_id'>>

export function MemoryDialog({ open, draft, onClose }: { open: boolean; draft?: MemoryDraft; onClose: () => void }) {
  const wish = !!draft?.bucket_item_id && !draft.id
  return (
    <Dialog open={open} onClose={onClose} title={draft?.id ? 'Edit memory' : wish ? 'You did it. Keep it?' : 'New memory'}>
      {open && <MemoryForm draft={draft} wish={wish} onClose={onClose} />}
    </Dialog>
  )
}

function MemoryForm({ draft, wish, onClose }: { draft?: MemoryDraft; wish: boolean; onClose: () => void }) {
  const { me, couple } = useSpace()
  const { add, change } = useMemories()
  const [title, setTitle] = useState(draft?.title ?? '')
  const [body, setBody] = useState(draft?.body ?? '')
  const [day, setDay] = useState(draft?.happened_on ?? today())
  const [photo, setPhoto] = useState(draft?.media_path ?? null)
  const [preparing, setPreparing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const saved = draft?.media_path ?? null
  const drop = () => { if (photo && photo !== saved) void forgetFile(photo); setPhoto(null) }
  const pick = async (file: File) => {
    setProblem(null)
    setPreparing(true)
    try {
      const path = await keepFile(await shrinkPhoto(file), couple!.id, me.id)
      drop()
      setPhoto(path)
    } catch (e) {
      setProblem((e as Error).message)
    } finally {
      setPreparing(false)
    }
  }
  const ready = title.trim() && day && !preparing
  const save = () => {
    if (!ready) return
    const values = { title: title.trim(), body: body.trim() || null, happened_on: day }
    if (draft?.id) change(draft.id, photo === saved ? values : { ...values, media_path: photo }, photo !== saved ? saved : null)
    else add({ ...values, media_path: photo, thread_id: null, bucket_item_id: draft?.bucket_item_id ?? null })
    onClose()
  }
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); save() }}>
      <input ref={picker} type="file" accept="image/*" hidden aria-label="Photo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f) }} />
      {photo ? (
        <div className={styles.picked}>
          <Photo path={photo} alt="the photo for this memory" className={styles.preview} />
          <div className={styles.row}><Button look="text" size="s" onPress={() => picker.current?.click()}>Change photo</Button><Button look="text" size="s" onPress={drop}>Remove photo</Button></div>
        </div>
      ) : <Button look="tonal" size="l" wide icon={<AddPhoto />} busy={preparing} onPress={() => picker.current?.click()}>Add a photo</Button>}
      {problem && <p className={styles.problem} role="alert">{problem}</p>}
      <Field label="What happened" value={title} onChange={setTitle} maxLength={200} autoFocus={!wish} />
      <DateField label="Day" value={day} onChange={setDay} max={calendarDay()} />
      <Field label="Say more, if you like" multiline rows={3} value={body} onChange={setBody} maxLength={4000} />
      <div className={styles.formActions}>
        <Button look="text" onPress={() => { drop(); onClose() }}>{wish ? 'Not now' : 'Cancel'}</Button>
        <Button type="submit" isDisabled={!ready}>{wish ? 'Keep it' : 'Save'}</Button>
      </div>
    </form>
  )
}
