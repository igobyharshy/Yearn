import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Plan from '~icons/material-symbols/event-available-outline-rounded'
import { enter } from '@/design/motion'
import { Meeting } from '@/exchange/Meeting'
import { fromIsoDate, isoDate } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { discard, retry } from '@/lib/outbox'
import { useFrame } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { type Checkin, type CheckinDraft, CLOSENESS, ENERGY, trend, useCheckins, type Week } from '@/lib/us'
import { TaskDialog, type TaskDraft } from '@/sections/plans/dialogs'
import { Button, ButtonLink, cx, Field, Fold, IconButton, Person, Problem, Skeleton } from '@/ui'
import { Trend } from './Trend'
import styles from './us.module.css'

export function weekLabel(week: string): string {
  const from = fromIsoDate(week)
  const to = new Date(from)
  to.setDate(to.getDate() + 6)
  const short = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return `${short(from)} to ${short(to)}`
}

/** What to say about this week, in one line. */
function stateLine(mine: boolean, theirs: boolean, name: string) {
  if (mine && theirs) return 'You have both checked in.'
  if (mine) return `Yours is in. You read each other's when ${name} is done.`
  if (theirs) return `${name} has checked in. Do yours to read it.`
  return 'Four short questions about your week. You read each other\'s when you are both done.'
}

/** The way in, beside your memories on a computer. */
export function CheckinCard() {
  const { me, partner } = useSpace()
  const { current, weeks, theyAreDone, isPending, error } = useCheckins()
  if (isPending || error) return isPending ? <Skeleton height={220} radius={28} /> : null
  const mine = !!current.mine
  return (
    <div className={styles.sideStack}>
      <section className={cx('tile', styles.card)} data-tone="deep">
        <Meeting me={me} partner={partner} mine={mine} theirs={theyAreDone} size={48} />
        <h2 className="title-l">How was your week?</h2>
        <p className="body-m quiet">{stateLine(mine, theyAreDone, partner?.display_name ?? 'your partner')}</p>
        <ButtonLink href="/us/check-in" look={mine ? 'tonal' : 'filled'} className={styles.start}>{mine && theyAreDone ? 'Read it' : mine ? 'See yours' : 'Check in'}</ButtonLink>
      </section>
      {trend(weeks, 'closeness').length > 2 && <Trend weeks={weeks} />}
    </div>
  )
}

export function CheckinView() {
  const { me, partner } = useSpace()
  const { current, thisWeek, theyAreDone, send, job, isPending, error, refetch } = useCheckins()
  const desktop = useFrame() === 'desktop'
  const [editing, setEditing] = useState(false)
  if (isPending) return <Skeleton height={420} radius={28} />
  if (error) return <Problem error={error} retry={refetch} />
  const name = partner?.display_name ?? 'your partner'
  const both = !!current.mine && !!current.theirs
  return (
    <div className={styles.checkin}>
      <header className={cx('tile', styles.checkinHead)} data-tone="deep">
        <Meeting me={me} partner={partner} mine={!!current.mine} theirs={theyAreDone} />
        <h2 className="display-s">How was your week?</h2>
        <p className="body-l quiet" role="status">{stateLine(!!current.mine, theyAreDone, name)}</p>
      </header>
      {job?.error && (
        <div className={styles.refused} role="alert"><p>{job.error}</p><Button look="text" size="s" onPress={() => retry(job.id)}>Try again</Button><Button look="text" size="s" onPress={() => discard(job.id)}>Discard</Button></div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {!current.mine || (editing && !both)
          ? <motion.div key="form" {...enter}><CheckinForm week={thisWeek} saved={current.mine} name={name} onCancel={editing ? () => setEditing(false) : undefined} onSend={(d) => { send(thisWeek, d); setEditing(false) }} /></motion.div>
          : <motion.div key="read" {...enter}><WeekRead week={current} onEdit={both ? undefined : () => setEditing(true)} /></motion.div>}
      </AnimatePresence>
      {!desktop && <CheckinPast />}
    </div>
  )
}

/** How it has been going, and what you both said before. Beside the check-in on a computer, under it on a phone. */
export function CheckinPast() {
  const { current, weeks, thisWeek, isPending, error } = useCheckins()
  const past = weeks.filter((w) => w.week !== thisWeek && w.mine)
  if (isPending || error) return null
  return (
    <div className={styles.sideStack}>
      {(current.mine || past.length > 0) && <Trend weeks={weeks} explain />}
      {past.length > 0 && (
        <section className={cx('tile', styles.past)}>
          <h2 className="title-l">Earlier weeks</h2>
          {past.map((w) => (
            <Fold key={w.week} label={weekLabel(w.week)} note={w.theirs ? 'Both of you' : 'Only you'}><WeekRead week={w} /></Fold>
          ))}
        </section>
      )}
    </div>
  )
}

function Scale({ label, words, value, onChange }: { label: string; words: readonly string[]; value: number | null; onChange: (v: number) => void }) {
  return (
    <RadioGroup aria-label={label} orientation="horizontal" value={value ? String(value) : null} onChange={(v) => { haptic.select(); onChange(Number(v)) }} className={styles.scale}>
      <div className={styles.scaleHead}><span className="title-l" aria-hidden>{label}</span><span className="title-m quiet" aria-hidden>{value ? words[value - 1] : ''}</span></div>
      <div className={styles.steps}>
        {words.map((w, i) => <Radio key={i} value={String(i + 1)} aria-label={w} className={styles.stepOption!} data-under={value && i + 1 < value ? '' : undefined}><i /></Radio>)}
      </div>
      <div className={cx('body-m quiet', styles.ends)} aria-hidden><span>{words[0]}</span><span>{words[4]}</span></div>
    </RadioGroup>
  )
}

function CheckinForm({ week, saved, name, onSend, onCancel }: { week: string; saved: Checkin | null; name: string; onSend: (d: CheckinDraft) => void; onCancel?: () => void }) {
  const key = `yearn.draft.checkin.${week}`
  type Draft = { closeness: number | null; energy: number | null; went_well: string; want_more: string }
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as Draft | null
      if (kept) return kept
    } catch { /* A broken draft is the same as none. */ }
    return { closeness: saved?.closeness ?? null, energy: saved?.energy ?? null, went_well: saved?.went_well ?? '', want_more: saved?.want_more ?? '' }
  })
  const set = (change: Partial<Draft>) => setDraft((d) => {
    const next = { ...d, ...change }
    localStorage.setItem(key, JSON.stringify(next))
    return next
  })
  const { closeness, energy } = draft
  return (
    <form className={cx('tile', styles.checkinForm)} onSubmit={(e) => {
      e.preventDefault()
      if (!closeness || !energy) return
      localStorage.removeItem(key)
      onSend({ closeness, energy, went_well: draft.went_well.trim() || null, want_more: draft.want_more.trim() || null })
    }}>
      <div className={styles.scales}>
        <Scale label="How close did you feel?" words={CLOSENESS} value={closeness} onChange={(v) => set({ closeness: v })} />
        <Scale label="How full is your own tank?" words={ENERGY} value={energy} onChange={(v) => set({ energy: v })} />
      </div>
      <Field label="What went well between you" multiline rows={2} value={draft.went_well} onChange={(v) => set({ went_well: v })} maxLength={2000} />
      <Field label="What you would like more of" multiline rows={2} value={draft.want_more} onChange={(v) => set({ want_more: v })} maxLength={2000} help={`${name} reads this after checking in too.`} />
      <div className={styles.formActions}>
        {onCancel && <Button look="text" onPress={() => { localStorage.removeItem(key); onCancel() }}>Cancel</Button>}
        <Button type="submit" size="l" isDisabled={!closeness || !energy}>{saved ? 'Save' : 'Check in'}</Button>
      </div>
    </form>
  )
}

function WeekRead({ week, onEdit }: { week: Week; onEdit?: () => void }) {
  const { me, partner } = useSpace()
  const [planning, setPlanning] = useState<TaskDraft | null>(null)
  const lookBack = () => { const d = new Date(); d.setDate(d.getDate() + 7); return isoDate(d) }
  const plan = (text: string | null) => text ? () => setPlanning({ title: text.split('\n')[0]!.slice(0, 200), check_in_on: lookBack() }) : undefined
  return (
    <div className={styles.both}>
      {week.mine && <Read checkin={week.mine} who="you" onEdit={onEdit} />}
      {week.theirs && <Read checkin={week.theirs} who="them" onPlan={plan(week.theirs.want_more)} />}
      <TaskDialog open={!!planning} draft={planning ?? undefined} onClose={() => setPlanning(null)} />
      {!week.theirs && week.mine && <span className="visually-hidden">Only {me.display_name} so far{partner ? `, not ${partner.display_name}` : ''}</span>}
    </div>
  )
}

function Read({ checkin: c, who, onEdit, onPlan }: { checkin: Checkin; who: 'you' | 'them'; onEdit?: () => void; onPlan?: () => void }) {
  const { me, partner } = useSpace()
  const name = who === 'you' ? 'You' : partner?.display_name ?? 'Your partner'
  return (
    <section className={cx(styles.read, styles[who])} aria-label={who === 'you' ? 'Your check-in' : `${name}'s check-in`}>
      <h3><Person profile={who === 'you' ? me : partner} who={who} size={32} /><span className="title-m">{name}</span>{onEdit && <IconButton label="Change your check-in" onPress={onEdit}><Edit /></IconButton>}</h3>
      <dl>
        <dt>Closeness</dt><dd className="title-l">{CLOSENESS[c.closeness - 1]}</dd>
        <dt>Energy</dt><dd className="title-l">{ENERGY[c.energy - 1]}</dd>
        {c.went_well && <><dt>Went well</dt><dd>{c.went_well}</dd></>}
        {c.want_more && <><dt>Would like more of</dt><dd>{c.want_more}</dd></>}
      </dl>
      {onPlan && <Button look="them" size="s" icon={<Plan />} className={styles.start} onPress={onPlan}>Make it a plan</Button>}
    </section>
  )
}
