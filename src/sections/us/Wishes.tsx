import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import Add from '~icons/material-symbols/add-rounded'
import AddDate from '~icons/material-symbols/calendar-add-on-outline-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import { leave, springs } from '@/design/motion'
import type { ShapeName } from '@/design/shapes'
import { useSpace } from '@/lib/space'
import { useWishes, type Wish } from '@/lib/us'
import { Button, ContextMenu, cx, Dialog, Field, IconButton, Menu, Problem, Skeleton, snack, Tick } from '@/ui'
import styles from './us.module.css'

const IDEAS = ['See the sea in winter', 'Cook something neither of us has made', 'Sleep under the stars', 'Write letters to open in a year', 'Learn one dance properly', 'Take a train without a plan']

export function Wishes({ onDone }: { onDone: (w: Wish) => void }) {
  const { open, done, hold, items, add, change, isPending, error, refetch } = useWishes()
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<Wish | null>(null)
  const [showDone, setShowDone] = useState(false)
  const wish = (title: string) => add({ title: title.slice(0, 200), note: null, done_at: null })
  if (isPending) return <Skeleton height={280} />
  if (error) return <Problem error={error} retry={() => void refetch()} />
  const ideas = IDEAS.filter((i) => !items.some((w) => w.title === i))
  const toggle = (w: Wish, on: boolean) => {
    change(w.id, { done_at: on ? new Date().toISOString() : null })
    if (!on) return
    hold(w.id)
    setTimeout(() => onDone(w), 500) // see it ticked first
  }
  const row = (w: Wish) => <WishRow key={w.id} wish={w} onToggle={(on) => toggle(w, on)} onEdit={() => setEditing(w)} />
  return (
    <div className={styles.wishes}>
      <h2 className="title-l">Wishes</h2>
      <form className={styles.quickAdd} onSubmit={(e) => { e.preventDefault(); if (text.trim()) { wish(text.trim()); setText('') } }}>
        <input aria-label="Add a wish" placeholder="Add a wish" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
        <IconButton label="Add" type="submit" look={text.trim() ? 'filled' : 'plain'} isDisabled={!text.trim()}><Add /></IconButton>
      </form>
      {open.length > 0 && <ul className="sheet"><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></ul>}
      {open.length < 3 && ideas.length > 0 && (
        <div className={styles.ideas}>
          <h3 className="title-s">{items.length ? 'Another idea' : 'To start you off'}</h3>
          <ul>{ideas.slice(0, items.length ? 2 : 4).map((i) => <li key={i}><Button look="outlined" size="s" icon={<Add />} onPress={() => wish(i)}>{i}</Button></li>)}</ul>
        </div>
      )}
      {done.length > 0 && <Button look="text" size="s" className={styles.start} onPress={() => setShowDone((v) => !v)}>{showDone ? 'Hide what you did' : `Show ${done.length} you did`}</Button>}
      {showDone && <ul className="sheet">{done.map(row)}</ul>}
      <WishDialog wish={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function WishRow({ wish: w, onToggle, onEdit }: { wish: Wish; onToggle: (on: boolean) => void; onEdit: () => void }) {
  const { me, partner } = useSpace()
  const { remove, restore } = useWishes()
  const navigate = useNavigate()
  const shape = (w.created_by === me.id ? me.shape : partner?.shape) as ShapeName | undefined
  const actions = [
    !w.done_at && { id: 'date', label: 'Pick a date for it', icon: <AddDate />, run: () => void navigate('/plans', { state: { event: { title: w.title, kind: 'date_night' } } }) },
    { id: 'edit', label: 'Edit', icon: <Edit />, run: onEdit },
    { id: 'delete', label: 'Delete', icon: <Delete />, danger: true, run: () => { remove(w.id); snack('Wish deleted.', { label: 'Undo', run: () => restore(w) }) } },
  ]
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={leave}
      transition={{ default: springs.spatialFast, opacity: springs.effects }}>
      <ContextMenu label={w.title} actions={actions}>
      <div className={cx(styles.wish, !!w.done_at && styles.done)}>
      <Tick label={`${w.title}: ${w.done_at ? 'done' : 'not done'}`} on={!!w.done_at} shape={shape} onChange={onToggle} />
      <button type="button" className={styles.wishWords} onClick={onEdit}>
        <span className="body-l">{w.title}</span>
        {(w.note || w.unsent) && <span className="body-m quiet">{[w.note, w.unsent && 'Not sent yet'].filter(Boolean).join(' · ')}</span>}
      </button>
      <Menu label={`More for ${w.title}`} actions={actions} />
      </div>
      </ContextMenu>
    </motion.li>
  )
}

function WishDialog({ wish, onClose }: { wish: Wish | null; onClose: () => void }) {
  return <Dialog open={!!wish} onClose={onClose} title="Edit wish">{wish && <WishForm wish={wish} onClose={onClose} />}</Dialog>
}

function WishForm({ wish, onClose }: { wish: Wish; onClose: () => void }) {
  const { change } = useWishes()
  const [title, setTitle] = useState(wish.title)
  const [note, setNote] = useState(wish.note ?? '')
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); if (title.trim()) { change(wish.id, { title: title.trim(), note: note.trim() || null }); onClose() } }}>
      <Field label="Wish" value={title} onChange={setTitle} maxLength={200} autoFocus />
      <Field label="Note" multiline rows={3} value={note} onChange={setNote} maxLength={2000} />
      <div className={styles.formActions}><Button look="text" onPress={onClose}>Cancel</Button><Button type="submit" isDisabled={!title.trim()}>Save</Button></div>
    </form>
  )
}
