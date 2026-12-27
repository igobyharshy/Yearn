import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import Unpair from '~icons/material-symbols/heart-broken-outline-rounded'
import { SHAPE_LABELS, SHAPES, type ShapeName } from '@/design/shapes'
import { useChangePassword, useSaveCouple, useSaveProfile } from '@/lib/account'
import { calendarDay } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { refreshSpace, useSession, useSpace } from '@/lib/space'
import { must, supabase } from '@/lib/supabase'
import { Button, ButtonLink, Choice, DateField, Dialog, Field, Person, Shape, snack } from '@/ui'
import { Group } from './index'
import styles from './settings.module.css'

const say = { onError: (e: Error) => snack(e.message) }
const saved = { ...say, onSuccess: () => snack('Saved.') }

/** A day that saves itself. While someone types a year it is a different day with every key, so it waits until they stop. */
function useSavedDay(kept: string | null, save: (day: string | null) => void) {
  const [day, setDay] = useState(kept ?? '')
  const pending = useRef<(() => void) | null>(null)
  useEffect(() => () => pending.current?.(), []) // leaving the page at once keeps it too
  useEffect(() => {
    const now = day || null
    pending.current = null
    if (now === kept || (now && (now > calendarDay() || now < '1900'))) return
    const run = () => { pending.current = null; save(now) }
    pending.current = run
    const timer = setTimeout(run, 900)
    return () => clearTimeout(timer)
    // Only a new day starts the clock again.
  }, [day]) // oxlint-disable-line react/exhaustive-deps
  return [day, setDay] as const
}

export function YouSettings() {
  const { me } = useSpace()
  const session = useSession()
  const save = useSaveProfile()
  const [name, setName] = useState(me.display_name)
  const [birthday, setBirthday] = useSavedDay(me.birthday, (day) => save.mutate({ birthday: day }, saved))
  const keepName = () => { if (name.trim() && name.trim() !== me.display_name) save.mutate({ display_name: name.trim() }, saved) }
  const shape = (save.isPending && save.variables.shape) || me.shape
  return (
    <>
      <Group title="Your shape" note="It stands for you everywhere, and meets your partner's when you have both answered.">
        <div className={styles.shapeRow}>
          <Person profile={{ ...me, shape }} who="you" size={96} />
          <RadioGroup aria-label="Your shape" value={shape} orientation="horizontal" className={styles.shapes} onChange={(v) => { haptic.select(); save.mutate({ shape: v }, say) }}>
            {SHAPES.map((s) => <Radio key={s} value={s} aria-label={SHAPE_LABELS[s]} className={styles.shapeOption!}><Shape shape={s as ShapeName} size={36} /></Radio>)}
          </RadioGroup>
        </div>
      </Group>
      <Group title="About you">
        <div className={styles.form}>
          <Field label="First name" value={name} onChange={setName} onBlur={keepName} onKeyDown={(e) => { if (e.key === 'Enter') keepName() }} maxLength={40} autoComplete="given-name" error={name.trim() ? null : 'Your partner needs something to call you.'} />
          <DateField label="Birthday" value={birthday} onChange={setBirthday} max={calendarDay()} optional help="It shows in your shared calendar every year." />
        </div>
      </Group>
      <Group title="Signing in" note={session && session !== 'loading' ? session.user.email : undefined}><Password /></Group>
    </>
  )
}

function Password() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const change = useChangePassword()
  if (!open) return <Button look="tonal" className={styles.start} onPress={() => setOpen(true)}>Change password</Button>
  const close = () => { setOpen(false); setCurrent(''); setNext(''); change.reset() }
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); change.mutate({ current, next }, { onSuccess: () => { close(); snack('Password changed. Your other devices are signed out.') } }) }}>
      <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={setCurrent} autoFocus />
      <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={setNext} help="At least 8 characters." error={change.error?.message} />
      <div className={styles.row}>
        <Button look="text" onPress={close}>Cancel</Button>
        <Button type="submit" busy={change.isPending} isDisabled={!current || next.length < 8}>Change password</Button>
      </div>
    </form>
  )
}

type Stage = 'dating' | 'engaged' | 'married'
type Living = 'together' | 'apart'
type Depth = 'light' | 'mixed' | 'deep'

export function CoupleSettings() {
  const { partner, couple } = useSpace()
  const save = useSaveCouple()
  const [since, setSince] = useSavedDay(couple?.together_since ?? null, (together_since) => save.mutate({ together_since }, saved))
  const [ending, setEnding] = useState(false)
  const unpair = useMutation({
    mutationFn: async () => must({ ...(await supabase.rpc('end_couple')), data: true }),
    onSuccess: () => { setEnding(false); void refreshSpace(); snack('You are unpaired.') },
    ...say,
  })
  if (!couple) return null
  // What was just picked shows at once, and goes back if it could not be saved.
  const at = { ...couple, ...(save.isPending ? save.variables : null) }
  const name = partner?.display_name ?? 'your partner'
  return (
    <>
      <Group title="About you both" note={partner ? `${name} sees and can change this too.` : undefined}>
        <Choice<Stage> label="You are" value={at.stage as Stage | null} onChange={(stage) => save.mutate({ stage }, say)} options={[{ id: 'dating', label: 'Dating' }, { id: 'engaged', label: 'Engaged' }, { id: 'married', label: 'Married' }]} />
        <Choice<Living> label="You live" value={at.living as Living | null} onChange={(living) => save.mutate({ living }, say)} options={[{ id: 'together', label: 'Together' }, { id: 'apart', label: 'Apart' }]} />
        <DateField label="Together since" value={since} onChange={setSince} max={calendarDay()} optional className={styles.short} />
      </Group>
      <Group title="Daily questions" note="From tomorrow's question on.">
        <Choice<Depth> look="cards" label="How deep they go" hideLabel value={at.depth as Depth} onChange={(depth) => save.mutate({ depth }, say)} options={[
          { id: 'light', label: 'Light', note: 'Quick and playful, most days' },
          { id: 'mixed', label: 'A mix', note: 'Some easy, some that take a minute' },
          { id: 'deep', label: 'Deep', note: 'Questions to sit with' },
        ]} />
      </Group>
      {partner ? (
        <Group title="Unpairing" note="It ends your shared space for both of you, at once and for good.">
          <Button look="outlined" className={styles.start} onPress={() => setEnding(true)}>Unpair from {name}</Button>
        </Group>
      ) : (
        <Group title="Your partner" note="Everything you write waits here until they join."><ButtonLink href="/pair" className={styles.start}>Invite your partner</ButtonLink></Group>
      )}
      <Dialog open={ending} onClose={() => setEnding(false)} icon={<Unpair />} title={`Unpair from ${name}?`}
        actions={<><Button look="text" onPress={() => setEnding(false)}>Stay paired</Button><Button look="danger" busy={unpair.isPending} onPress={() => unpair.mutate()}>Unpair</Button></>}>
        <p>Your shared space closes for both of you, right away and for good. {name} will not be able to read your answers, and you will not be able to read theirs.</p>
        <p>What you wrote yourself stays yours to keep or delete, under Privacy. If you pair again, with anyone, you start fresh and none of it is shown to them.</p>
      </Dialog>
    </>
  )
}
