import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import { Navigate, useNavigate } from 'react-router'
import { SHAPE_LABELS, SHAPES, type ShapeName } from '@/design/shapes'
import { calendarDay, timezone } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { refreshSpace, useSpace } from '@/lib/space'
import { must, supabase } from '@/lib/supabase'
import { Button, Choice, DateField, Person, Problem, Shape, Skeleton, Switch } from '@/ui'
import { Frame } from './Frame'
import { pendingInvite } from './invite'
import styles from './start.module.css'

const stepsFor = () => (pendingInvite.get() ? ['you', 'topics'] : ['you', 'us', 'topics'])
const at = (step: string): [number, number] => [stepsFor().indexOf(step) + 1, stepsFor().length]

/** Everyone starts out as a clover in the database. Suggest one that is less likely to be your partner's too. */
const suggested = (me: { id: string; shape: string }) =>
  (me.shape === SHAPES[0] ? SHAPES[parseInt(me.id.slice(0, 8), 16) % SHAPES.length]! : me.shape) as (typeof SHAPES)[number]

export function You() {
  const { me } = useSpace()
  const navigate = useNavigate()
  const [shape, setShape] = useState(() => suggested(me))
  const save = useMutation({
    mutationFn: async () => must({ ...(await supabase.from('profiles').update({ shape, timezone: timezone() }).eq('id', me.id)), data: true }),
    onSuccess: async () => {
      await refreshSpace()
      void navigate(`/start/${stepsFor()[1]}`, { viewTransition: true })
    },
  })
  return (
    <Frame step={at('you')} title={`Hi ${me.display_name}. Pick your shape`} intro="It stands for you everywhere in Yearn. When you have both answered something, your two shapes meet.">
      <div className={styles.preview}><Person profile={{ ...me, shape }} who="you" size={132} /></div>
      <RadioGroup aria-label="Your shape" value={shape} onChange={(v) => { haptic.select(); setShape(v as typeof shape) }} className={styles.shapes} orientation="horizontal">
        {SHAPES.map((s) => (
          <Radio key={s} value={s} aria-label={SHAPE_LABELS[s]} className={styles.shapeOption!}><Shape shape={s as ShapeName} size={48} /></Radio>
        ))}
      </RadioGroup>
      {save.error && <p className={styles.error} role="alert">{save.error.message}</p>}
      <Button size="l" wide busy={save.isPending} onPress={() => save.mutate()}>Continue</Button>
    </Frame>
  )
}

type Stage = 'dating' | 'engaged' | 'married'
type Living = 'together' | 'apart'
export function Us() {
  const { couple } = useSpace()
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage | null>((couple?.stage as Stage) ?? null)
  const [living, setLiving] = useState<Living | null>((couple?.living as Living) ?? null)
  const [since, setSince] = useState(couple?.together_since ?? '')
  const next = () => navigate('/start/topics', { viewTransition: true })
  const save = useMutation({
    mutationFn: async () => {
      const id = must(await supabase.rpc('start_couple'))
      must({ ...(await supabase.from('couples').update({ stage, living, together_since: since || null }).eq('id', id)), data: true })
      await refreshSpace()
    },
    onSuccess: next,
  })
  if (pendingInvite.get()) return <Navigate to="/start/topics" replace />
  return (
    <Frame back="/start/you" step={at('us')} title="About the two of you" intro="So the questions fit your life. You can change any of this later.">
      <Choice<Stage> label="You are" value={stage} onChange={setStage} options={[{ id: 'dating', label: 'Dating' }, { id: 'engaged', label: 'Engaged' }, { id: 'married', label: 'Married' }]} />
      <Choice<Living> label="You live" value={living} onChange={setLiving} options={[{ id: 'together', label: 'Together' }, { id: 'apart', label: 'Apart' }]} />
      <DateField label="Together since" value={since} onChange={setSince} max={calendarDay()} optional className={styles.date} />
      {save.error && <p className={styles.error} role="alert">{save.error.message}</p>}
      <div className={styles.stack}>
        <Button size="l" wide busy={save.isPending} onPress={() => save.mutate()}>Continue</Button>
        <Button look="text" wide onPress={next}>Skip this</Button>
      </div>
    </Frame>
  )
}

export function Topics() {
  const { me } = useSpace()
  const [changed, setChanged] = useState<Record<string, boolean>>({})
  const topics = useQuery({ queryKey: ['topics'], queryFn: async () => must(await supabase.from('topics').select('*').order('position')), staleTime: Infinity })
  const isOn = (t: { slug: string; sensitive: boolean }) => changed[t.slug] ?? !t.sensitive
  const save = useMutation({
    mutationFn: async () => {
      const rows = topics.data!.map((t) => ({ user_id: me.id, topic: t.slug, enabled: isOn(t) }))
      must({ ...(await supabase.from('topic_preferences').upsert(rows)), data: true })
      must({ ...(await supabase.from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', me.id)), data: true })
      await refreshSpace() // being set up is what moves them on: see Gate in App.tsx
    },
  })
  const row = (t: NonNullable<typeof topics.data>[number]) => (
    <Switch key={t.slug} label={t.label} note={t.description} isSelected={isOn(t)} onChange={(v) => setChanged((c) => ({ ...c, [t.slug]: v }))} />
  )
  return (
    <Frame back={pendingInvite.get() ? '/start/you' : '/start/us'} step={at('topics')} wide title="What would you like to talk about?"
      intro="A topic only comes up when you have both left it on. We never say who turned one off.">
      {topics.error ? <Problem error={topics.error} retry={() => void topics.refetch()} /> : !topics.data ? <Skeleton height={420} /> : (
        <>
          <div className={styles.topics}>{topics.data.filter((t) => !t.sensitive).map(row)}</div>
          <div className={styles.topics}>
            <h2 className="title-m">Off until you turn them on</h2>
            {topics.data.filter((t) => t.sensitive).map(row)}
          </div>
        </>
      )}
      {save.error && <p className={styles.error} role="alert">{save.error.message}</p>}
      <div className={styles.sticky}><Button size="l" wide isDisabled={!topics.data} busy={save.isPending} onPress={() => save.mutate()}>Continue</Button></div>
    </Frame>
  )
}
