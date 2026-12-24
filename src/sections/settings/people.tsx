import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import Unpair from '~icons/material-symbols/heart-broken-outline-rounded'
import { SHAPE_LABELS, SHAPES, type ShapeName } from '@/design/shapes'
import { useChangePassword, useSaveCouple, useSaveProfile } from '@/lib/account'
import { today } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { refreshSpace, useSession, useSpace } from '@/lib/space'
import { must, supabase } from '@/lib/supabase'
import { Button, ButtonLink, Choice, Dialog, Field, Person, Shape, snack } from '@/ui'
import { Group } from './index'
import styles from './settings.module.css'

const say = { onError: (e: Error) => snack(e.message) }

export function YouSettings() {
  const { me } = useSpace()
  const session = useSession()
  const save = useSaveProfile()
  const [name, setName] = useState(me.display_name)
  const [birthday, setBirthday] = useState(me.birthday ?? '')
  const changed = name.trim() !== me.display_name || (birthday || null) !== me.birthday
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim() && changed) save.mutate({ display_name: name.trim(), birthday: birthday || null }, { ...say, onSuccess: () => snack('Saved.') })
  }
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
        <form className={styles.form} onSubmit={submit}>
          <Field label="First name" value={name} onChange={setName} maxLength={40} autoComplete="given-name" error={name.trim() ? null : 'Your partner needs something to call you.'} />
          <Field label="Birthday" type="date" value={birthday} onChange={setBirthday} help="It shows in your shared calendar every year." />
          <Button type="submit" look="tonal" className={styles.start} isDisabled={!changed || !name.trim()} busy={save.isPending && !!save.variables.display_name}>Save</Button>
        </form>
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
  const [since, setSince] = useState(couple?.together_since ?? '')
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
        <form className={styles.inline} onSubmit={(e) => { e.preventDefault(); save.mutate({ together_since: since || null }, { ...say, onSuccess: () => snack('Saved.') }) }}>
          <Field label="Together since" type="date" value={since} onChange={setSince} isInvalid={since > today()} error={since > today() ? 'That day is still to come.' : null} />
          <Button type="submit" look="tonal" isDisabled={(since || null) === couple.together_since || since > today()}>Save</Button>
        </form>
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
