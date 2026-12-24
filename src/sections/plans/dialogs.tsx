import { useState } from 'react'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import { isoDate, today } from '@/lib/dates'
import { type Event, type EventKind, useDates, useTasks } from '@/lib/plans'
import { useSpace } from '@/lib/space'
import { Button, Chips, Choice, DateField, Dialog, Field, snack, Switch } from '@/ui'
import styles from './plans.module.css'

export interface TaskDraft { id?: string; title?: string; note?: string | null; owner_id?: string | null; due_on?: string | null; check_in_on?: string | null; thread_id?: string | null }

const plusDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return isoDate(d) }

/** A to-do: what, who, by when, and when to look back at it. Used in Plans and by "Make it a plan" in a conversation. */
export function TaskDialog({ open, onClose, draft }: { open: boolean; onClose: () => void; draft?: TaskDraft }) {
  return <Dialog open={open} onClose={onClose} title={draft?.id ? 'Edit to-do' : draft?.thread_id ? 'Make it a plan' : 'New to-do'}>{open && <TaskForm draft={draft} onClose={onClose} />}</Dialog>
}

function TaskForm({ draft, onClose }: { draft?: TaskDraft; onClose: () => void }) {
  const { me, partner } = useSpace()
  const { items, add, change, remove, restore } = useTasks()
  const [title, setTitle] = useState(draft?.title ?? '')
  const [note, setNote] = useState(draft?.note ?? '')
  const [who, setWho] = useState(draft?.owner_id === me.id ? 'me' : draft?.owner_id ? 'them' : 'both')
  const [due, setDue] = useState(draft?.due_on ?? '')
  const [check, setCheck] = useState(draft?.check_in_on ?? '')
  const save = () => {
    if (!title.trim()) return
    const values = { title: title.trim(), note: note.trim() || null, owner_id: who === 'me' ? me.id : who === 'them' ? partner?.id ?? null : null, due_on: due || null, check_in_on: check || null }
    if (draft?.id) change(draft.id, values)
    else add({ ...values, thread_id: draft?.thread_id ?? null, done_at: null, done_by: null, repair_id: null })
    onClose()
    if (draft?.thread_id && !draft.id) snack('Added to your plans.')
  }
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); save() }}>
      <Field label="What" value={title} onChange={setTitle} maxLength={200} autoFocus />
      <Choice label="Who" value={who} onChange={setWho} options={[{ id: 'both', label: 'Both of us' }, { id: 'me', label: me.display_name }, ...(partner ? [{ id: 'them', label: partner.display_name }] : [])]} />
      <div className={styles.pairOfFields}>
        <DateField label="By" value={due} onChange={setDue} optional />
        <DateField label="Look back on" value={check} onChange={setCheck} optional help="It comes up on Today that day." />
      </div>
      {!due && !check && <div className={styles.quick}>
        <Button look="tonal" size="s" onPress={() => setDue(today())}>Today</Button>
        <Button look="tonal" size="s" onPress={() => setDue(plusDays(today(), 1))}>Tomorrow</Button>
        <Button look="tonal" size="s" onPress={() => setDue(plusDays(today(), 7))}>In a week</Button>
      </div>}
      <Field label="Note" multiline rows={2} value={note} onChange={setNote} maxLength={2000} />
      <div className={styles.formActions}>
        {draft?.id && <Button look="text" icon={<Delete />} onPress={() => { const was = items.find((t) => t.id === draft.id); remove(draft.id!); onClose(); snack('To-do deleted.', was && { label: 'Undo', run: () => restore(was) }) }}>Delete</Button>}
        <Button look="text" onPress={onClose} className={styles.push}>Cancel</Button>
        <Button type="submit" isDisabled={!title.trim()}>Save</Button>
      </div>
    </form>
  )
}

export interface EventDraft { event?: Event; date?: string; start?: Date; end?: Date; kind?: EventKind; title?: string }

export const KINDS: { id: EventKind; label: string }[] = [
  { id: 'date_night', label: 'Date' }, { id: 'visit', label: 'Visit' }, { id: 'special_day', label: 'Special day' }, { id: 'check_in', label: 'Time to talk' }, { id: 'other', label: 'Something else' },
]

export function EventDialog({ open, onClose, draft }: { open: boolean; onClose: () => void; draft?: EventDraft }) {
  return <Dialog open={open} onClose={onClose} title={draft?.event ? 'Edit date' : 'New date'}>{open && <EventForm draft={draft} onClose={onClose} />}</Dialog>
}

const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

function EventForm({ draft, onClose }: { draft?: EventDraft; onClose: () => void }) {
  const { add, change, remove, restore } = useDates()
  const e = draft?.event
  const start = e?.starts_at ? new Date(e.starts_at) : draft?.start
  const end = e?.ends_at ? new Date(e.ends_at) : draft?.end
  const [kind, setKind] = useState<EventKind>((e?.kind as EventKind) ?? draft?.kind ?? 'date_night')
  const [title, setTitle] = useState(e?.title ?? draft?.title ?? '')
  const [date, setDate] = useState(e?.on_date ?? (start ? isoDate(start) : draft?.date ?? today()))
  const [timed, setTimed] = useState(e ? !!e.starts_at : !!start)
  const [from, setFrom] = useState(start ? clock(start) : '19:00')
  const [to, setTo] = useState(end ? clock(end) : '')
  const [yearly, setYearly] = useState(e?.yearly ?? false)
  const [place, setPlace] = useState(e?.place ?? '')
  const [note, setNote] = useState(e?.note ?? '')
  const special = kind === 'special_day'
  const withTime = timed && !special
  const ready = title.trim() && date && (!withTime || from)
  const save = () => {
    if (!ready) return
    const starts = withTime ? new Date(`${date}T${from}`) : null
    let ends = withTime && to ? new Date(`${date}T${to}`) : null
    if (starts && ends && ends <= starts) ends = new Date(ends.getTime() + 86_400_000) // past midnight
    const values = {
      kind, title: title.trim(), place: place.trim() || null, note: note.trim() || null, yearly: special && yearly,
      on_date: withTime ? null : date, starts_at: starts?.toISOString() ?? null, ends_at: ends?.toISOString() ?? null,
    }
    if (e) change(e.id, values)
    else add(values)
    onClose()
  }
  return (
    <form className={styles.form} onSubmit={(ev) => { ev.preventDefault(); save() }}>
      <Chips label="Kind" options={KINDS} value={kind} onChange={(k) => { setKind(k); if (k === 'special_day' && !e) setYearly(true) }} className={styles.kinds} />
      <Field label="What" value={title} onChange={setTitle} maxLength={200} autoFocus />
      <DateField label="Day" value={date} onChange={setDate} />
      {special
        ? <Switch label="Every year" note="Counts the years, if the day has passed before." isSelected={yearly} onChange={setYearly} />
        : <Switch label="At a time" isSelected={timed} onChange={setTimed} />}
      {withTime && (
        <div className={styles.pairOfFields}>
          <Field label="From" type="time" value={from} onChange={setFrom} />
          <Field label="Until" type="time" value={to} onChange={setTo} />
        </div>
      )}
      {!special && <Field label="Where" value={place} onChange={setPlace} maxLength={200} />}
      <Field label="Note" multiline rows={2} value={note} onChange={setNote} maxLength={2000} />
      <div className={styles.formActions}>
        {e && <Button look="text" icon={<Delete />} onPress={() => { remove(e.id); onClose(); snack('Date deleted.', { label: 'Undo', run: () => restore(e) }) }}>Delete</Button>}
        <Button look="text" onPress={onClose} className={styles.push}>Cancel</Button>
        <Button type="submit" isDisabled={!ready}>Save</Button>
      </div>
    </form>
  )
}
