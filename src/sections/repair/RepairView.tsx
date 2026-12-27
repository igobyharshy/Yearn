import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Close from '~icons/material-symbols/do-not-disturb-on-outline-rounded'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Pause from '~icons/material-symbols/pause-rounded'
import { springs } from '@/design/motion'
import { calendarDay, fromIsoDate } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { discard as discardJob, retry } from '@/lib/outbox'
import { useReducedMotion } from '@/lib/platform'
import { dropDraft, readDraft, type Repair, saveDraft, type Side, type SideDraft, type Step, useRepairActions, useRepairDetail } from '@/lib/repair'
import { useSpace } from '@/lib/space'
import { Button, ButtonLink, cx, DateField, Dialog, Field, Fold, Menu, Person, PickChips, Problem, Skeleton, snack } from '@/ui'
import { clock } from './index'
import styles from './repair.module.css'
import { SafetyCheck } from './Safety'

const FEELINGS = ['Hurt', 'Angry', 'Sad', 'Worried', 'Lonely', 'Unheard', 'Overwhelmed', 'Tired', 'Embarrassed', 'Guilty', 'Confused', 'Disappointed', 'Hopeful']
const STAGES = ['Write', 'Listen', 'Agree', 'Look back']
type Actions = ReturnType<typeof useRepairActions>

const failed = { onError: (e: Error) => snack(e.message) }

export function RepairView({ repair }: { repair: Repair }) {
  const { me, partner } = useSpace()
  const detail = useRepairDetail(repair.id)
  const actions = useRepairActions(repair.id)
  const navigate = useNavigate()
  const [checked, setChecked] = useState(false)
  const [pausing, setPausing] = useState(false)
  const [closing, setClosing] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const them = partner?.display_name ?? 'Your partner'
  const paused = usePaused(repair.pause_until)
  const running = !['settled', 'closed'].includes(repair.status)
  const stage = { writing: 0, listening: 1, agreeing: 2, settled: 3, closed: 3 }[repair.status]
  const mine = detail.mine
  // The person who was invited gets the same private check as the one who began, before they write.
  const askFirst = repair.status === 'writing' && repair.opened_by !== me.id && !mine && !readDraft(repair.id) && !checked && !detail.sending

  let body
  if (detail.error) body = <Problem error={detail.error} retry={() => void detail.refetch()} />
  else if (askFirst && !detail.isPending) return <SafetyCheck about={repair.title} onSafe={() => setChecked(true)} />
  else if (detail.isPending && repair.updated_at !== repair.created_at) body = <Skeleton height={320} radius={28} />
  else if (paused && repair.status !== 'writing') body = <Paused repair={repair} them={them} actions={actions} />
  else if (repair.status === 'writing') body = <Writing repair={repair} mine={mine} sending={!!detail.sending} them={them} actions={actions} />
  else if (repair.status === 'listening' && mine && detail.theirs) body = <Listening mine={mine} theirs={detail.theirs} sending={detail.sending?.reflection} them={them} actions={actions} />
  else if (repair.status === 'agreeing') body = <Agreeing steps={detail.steps} them={them} actions={actions} />
  else body = <Settled repair={repair} steps={detail.steps} actions={actions} />

  const canDiscard = repair.status === 'writing' && repair.opened_by === me.id && !repair.their_ready
  return (
    <article className={styles.repair}>
      <header className={cx('tile', styles.head)}>
        <div className={styles.headTop}>
          <p className="title-s quiet">{repair.status === 'closed' ? 'Finished' : `${STAGES[stage]}, step ${stage + 1} of 4`}</p>
          {running && !paused && <Button look="outlined" size="s" icon={<Pause />} onPress={() => setPausing(true)}>Pause</Button>}
          <Menu label="More" actions={[
            canDiscard && { id: 'discard', label: 'Delete this', icon: <Delete />, danger: true, run: () => setDiscarding(true) },
            !canDiscard && running && { id: 'close', label: 'Stop here', icon: <Close />, run: () => setClosing(true) },
            !running && !!mine && { id: 'takeback', label: 'Delete what I wrote', icon: <Delete />, danger: true, run: () => setDiscarding(true) },
          ]} />
        </div>
        <h2 className="headline-l">{repair.title}</h2>
        <div className={styles.stages} aria-hidden>{STAGES.map((s, i) => <i key={s} data-on={i <= stage || undefined} />)}</div>
      </header>
      {detail.refused && (
        <div className={styles.refused} role="alert"><p>{detail.refused.message}</p>
          <Button look="text" size="s" onPress={() => retry(detail.refused!.id)}>Try again</Button><Button look="text" size="s" onPress={() => discardJob(detail.refused!.id)}>Discard</Button></div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={`${repair.status}${paused}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: springs.effectsFast }}
          transition={{ y: springs.spatialSlow, opacity: springs.effects }}>{body}</motion.div>
      </AnimatePresence>
      {repair.status !== 'writing' && mine && detail.theirs && repair.status !== 'listening' && <BothSides mine={mine} theirs={detail.theirs} them={them} />}

      <PauseDialog open={pausing} onClose={() => setPausing(false)} them={them} onPause={(until) => { setPausing(false); actions.pause.mutate(until, failed) }} />
      <Dialog open={discarding} onClose={() => setDiscarding(false)} title={canDiscard ? 'Delete this?' : 'Delete what you wrote?'}
        actions={<><Button look="text" onPress={() => setDiscarding(false)}>Keep it</Button>
          <Button look="danger" busy={actions.discard.isPending || actions.takeBack.isPending} onPress={() => (canDiscard
            ? actions.discard.mutate(undefined, { ...failed, onSuccess: () => { dropDraft(repair.id); void navigate('/repair', { replace: true }) } })
            : actions.takeBack.mutate(undefined, { ...failed, onSuccess: () => { setDiscarding(false); snack('Your side is deleted.') } }))}>Delete</Button></>}>
        <p>{canDiscard ? 'It goes for both of you, with whatever you have written so far.' : `Your side goes for good, for you and for ${them}. The step you agreed on stays.`}</p>
      </Dialog>
      <Dialog open={closing} onClose={() => setClosing(false)} title="Stop here?"
        actions={<><Button look="text" onPress={() => setClosing(false)}>Keep going</Button><Button onPress={() => { setClosing(false); actions.finish.mutate(false, failed) }}>Stop here</Button></>}>
        <p>This closes it for both of you, without a step. You can start again whenever you like.</p>
      </Dialog>
    </article>
  )
}

/** True until the moment passes, and then it changes by itself. */
function usePaused(until: string | null): boolean {
  const [, tick] = useState(0)
  const left = until ? new Date(until).getTime() - Date.now() : 0
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => tick((n) => n + 1), Math.min(left + 250, 2 ** 31 - 1))
    return () => clearTimeout(t)
  }, [left])
  return left > 0
}

function PauseDialog({ open, onClose, onPause, them }: { open: boolean; onClose: () => void; onPause: (until: Date) => void; them: string }) {
  const after = (minutes: number) => () => onPause(new Date(Date.now() + minutes * 60_000))
  const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); onPause(d) }
  return (
    <Dialog open={open} onClose={onClose} title="Take a break">
      <p>Say when you will be back. {them} sees the time, so it is a pause and not a door closing.</p>
      <div className={styles.stack}>
        <Button look="tonal" wide onPress={after(20)}>20 minutes</Button>
        <Button look="tonal" wide onPress={after(60)}>An hour</Button>
        <Button look="tonal" wide onPress={after(180)}>Three hours</Button>
        <Button look="tonal" wide onPress={tomorrow}>Tomorrow morning</Button>
      </div>
    </Dialog>
  )
}

function Paused({ repair, them, actions }: { repair: Repair; them: string; actions: Actions }) {
  const { me } = useSpace()
  const mine = repair.paused_by === me.id
  return (
    <div className={cx('tile', styles.calm)} data-tone="you" role="status">
      <p className="display-s">Back at {clock(repair.pause_until!)}</p>
      <p className="body-l measure">{mine ? 'You asked for a break.' : `${them} asked for a break, and said when it ends.`} Until then, do something that has nothing to do with this. Water, a walk, a shower. Going over it in your head keeps your pulse up.</p>
      {mine && <Button look="tonal" busy={actions.resume.isPending} onPress={() => actions.resume.mutate(undefined, failed)}>I am ready now</Button>}
    </div>
  )
}

function Writing({ repair, mine, sending, them, actions }: { repair: Repair; mine: Side | null; sending: boolean; them: string; actions: Actions }) {
  const [draft, setDraft] = useState<SideDraft>(() => readDraft(repair.id) ?? { happened: mine?.happened ?? '', feelings: mine?.feelings ?? [], need: mine?.need ?? '', own_part: mine?.own_part ?? '' })
  const set = (change: Partial<SideDraft>) => setDraft((d) => { const next = { ...d, ...change }; saveDraft(repair.id, next); return next })
  const pausedLine = repair.pause_until && new Date(repair.pause_until) > new Date() ? `You are both taking a break until ${clock(repair.pause_until)}. You can still write.` : null

  if (sending || repair.my_ready) {
    return (
      <div className={cx('tile', styles.calm)} data-tone="you" role="status">
        <p className="headline-s">Your side is ready</p>
        <p className="body-l measure">Both sides open together, as soon as {them} is ready too. {pausedLine ?? 'It may take a while, and that is fine.'}</p>
        {!sending && <Button look="tonal" busy={actions.unready.isPending} onPress={() => actions.unready.mutate(undefined, failed)}>Change something</Button>}
      </div>
    )
  }
  return (
    <form className={styles.write} onSubmit={(e) => { e.preventDefault(); if (draft.happened.trim()) { actions.ready(draft); dropDraft(repair.id) } }}>
      <p className={cx('body-l quiet', styles.fine)}>{repair.their_ready ? `${them} has written. You read each other's side when yours is ready too.` : `Take your time. ${them} cannot read any of this until you have both finished.`}</p>
      {pausedLine && <p className="body-l" role="status">{pausedLine}</p>}
      <div className={cx('tile', styles.question)}>
        <h3 className="title-l">What happened, as you saw it?</h3>
        <p className="body-m quiet">Stay with this one time. What would a camera have seen?</p>
        <Field label="What happened" multiline rows={4} value={draft.happened} onChange={(v) => set({ happened: v })} maxLength={4000} />
      </div>
      <div className={cx('tile', styles.question)}>
        <h3 className="title-l">How did it feel?</h3>
        <PickChips label="How it felt" options={FEELINGS} value={draft.feelings} onChange={(feelings) => set({ feelings })} />
      </div>
      <div className={cx('tile', styles.question)}>
        <h3 className="title-l">What do you need?</h3>
        <p className="body-m quiet">Something they could do, or something you want them to know.</p>
        <Field label="What I need" multiline rows={2} value={draft.need} onChange={(need) => set({ need })} maxLength={2000} />
      </div>
      <div className={cx('tile', styles.question)}>
        <h3 className="title-l">Is there a part that is yours?</h3>
        <p className="body-m quiet">Leave it empty if there is not. A small one often helps the other person put theirs down.</p>
        <Field label="My part" multiline rows={2} value={draft.own_part} onChange={(own_part) => set({ own_part })} maxLength={2000} />
      </div>
      <div className={styles.actions}><Button type="submit" size="l" isDisabled={!draft.happened.trim()}>My side is ready</Button></div>
    </form>
  )
}

function SideCard({ side, who, name }: { side: Side; who: 'you' | 'them'; name: string }) {
  const { me, partner } = useSpace()
  return (
    <section className={cx(styles.side, styles[who])} aria-label={who === 'you' ? 'Your side' : `${name}'s side`}>
      <h3 className={styles.who}><Person profile={who === 'you' ? me : partner} who={who} size={32} /><span className="title-m">{who === 'you' ? 'Your side' : name}</span></h3>
      <dl>
        <dt>What happened</dt><dd>{side.happened}</dd>
        {side.feelings.length > 0 && <><dt>How it felt</dt><dd>{side.feelings.join(', ')}</dd></>}
        {side.need && <><dt>{who === 'you' ? 'What you need' : 'What they need'}</dt><dd>{side.need}</dd></>}
        {side.own_part && <><dt>{who === 'you' ? 'Your part' : 'Their part'}</dt><dd>{side.own_part}</dd></>}
      </dl>
    </section>
  )
}

function Listening({ mine, theirs, sending, them, actions }: { mine: Side; theirs: Side; sending?: string | null; them: string; actions: Actions }) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  const [missing, setMissing] = useState<string | null>(null)
  const said = sending ?? mine.reflection
  const again = !sending && !!mine.missing
  const writing = !said || again || editing
  useEffect(() => { if (again) setText((t) => t || mine.reflection || '') }, [again, mine.reflection])
  return (
    <div className={styles.listen}>
      <SideCard side={theirs} who="them" name={them} />
      <section className={cx('tile', styles.question)}>
        <h3 className="title-l">Say it back to {them}</h3>
        {writing ? (
          <form className={styles.question} onSubmit={(e) => { e.preventDefault(); if (text.trim()) { actions.reflect(text); setEditing(false) } }}>
            {again ? <p className={styles.missing}><span className="title-s">{them} would add</span>{mine.missing}</p>
              : <p className="body-l quiet measure">In your own words: what was it like for {them}? You are not agreeing or defending. You are showing that it arrived.</p>}
            <Field label="What I heard" multiline rows={3} value={text} onChange={setText} maxLength={2000} placeholder="You felt left alone with it when I…" />
            <div className={styles.actions}><Button type="submit" isDisabled={!text.trim() || text.trim() === mine.reflection?.trim()}>Send to {them}</Button></div>
          </form>
        ) : (
          <div className={styles.said}>
            <blockquote className="body-l">{said}</blockquote>
            <p className="label-l quiet" role="status">{mine.confirmed_at && !sending ? `${them} feels understood.` : sending ? 'Sending' : `${them} is reading it.`}</p>
            {!mine.confirmed_at && !sending && <Button look="text" size="s" onPress={() => { setText(mine.reflection ?? ''); setEditing(true) }}>Change it</Button>}
          </div>
        )}
      </section>
      <section className={cx('tile', styles.question)}>
        <h3 className="title-l">What {them} heard</h3>
        {!theirs.reflection ? <p className="body-l quiet">{them} is still reading your side.</p> : (
          <div className={styles.said}>
            <blockquote className="body-l">{theirs.reflection}</blockquote>
            {theirs.confirmed_at ? <p className="label-l quiet">You said: yes, that is it.</p>
              : theirs.missing ? <p className="label-l quiet">You asked for one more thing: {theirs.missing}</p>
                : missing === null ? (
                  <div className={styles.answers}>
                    <Button look="tonal" wide onPress={() => setMissing('')}>Not quite</Button>
                    <Button wide busy={actions.confirm.isPending} onPress={() => { haptic.success(); actions.confirm.mutate({ ok: true }, failed) }}>Yes, that is it</Button>
                  </div>
                ) : (
                  <form className={styles.question} onSubmit={(e) => { e.preventDefault(); if (missing.trim()) actions.confirm.mutate({ ok: false, missing: missing.trim() }, { ...failed, onSuccess: () => setMissing(null) }) }}>
                    <Field label="What is missing" multiline rows={2} value={missing} onChange={setMissing} maxLength={1000} autoFocus />
                    <div className={styles.actions}><Button look="text" onPress={() => setMissing(null)}>Cancel</Button><Button type="submit" isDisabled={!missing.trim()} busy={actions.confirm.isPending}>Send</Button></div>
                  </form>
                )}
          </div>
        )}
      </section>
      <Fold label="Read your own side again" className="tile"><SideCard side={mine} who="you" name="You" /></Fold>
    </div>
  )
}

function Agreeing({ steps, them, actions }: { steps: Step[]; them: string; actions: Actions }) {
  const { me } = useSpace()
  const [text, setText] = useState('')
  const [accepting, setAccepting] = useState<Step | null>(null)
  const [due, setDue] = useState('')
  const open = steps.filter((s) => !s.accepted_at)
  const theirs = open.filter((s) => s.proposed_by !== me.id)
  const mine = open.filter((s) => s.proposed_by === me.id)
  return (
    <div className={styles.listen}>
      <p className={cx('body-l', styles.fine)}>You have both been heard. Now choose one step. Small, clear, and something you would each be glad to see happen.</p>
      {theirs.map((s) => (
        <div key={s.id} className={cx(styles.proposal, styles.them)}>
          <p className="label-l">{them} suggests</p><p className="headline-s">{s.body}</p>
          <Button className={styles.go} onPress={() => setAccepting(s)}>Agree to this</Button>
        </div>
      ))}
      {mine.map((s) => (
        <div key={s.id} className={cx(styles.proposal, styles.you)}>
          <p className="label-l">You suggest</p><p className="headline-s">{s.body}</p>
          <p className="body-m" role="status">It counts when {them} agrees.</p>
          <Button look="text" size="s" className={styles.go} onPress={() => actions.withdraw.mutate(s.id, failed)}>Take it back</Button>
        </div>
      ))}
      <form className={cx('tile', styles.question)} onSubmit={(e) => { e.preventDefault(); if (text.trim()) actions.suggest.mutate(text.trim(), { ...failed, onSuccess: () => setText('') }) }}>
        <h3 className="title-l">{open.length ? 'Or suggest something else' : 'What could the step be?'}</h3>
        <Field label="One step" value={text} onChange={setText} maxLength={280} placeholder="Phones away at dinner this week" />
        <div className={styles.actions}><Button type="submit" look={theirs.length ? 'tonal' : 'filled'} busy={actions.suggest.isPending} isDisabled={!text.trim()}>Suggest it</Button></div>
      </form>
      <Dialog open={!!accepting} onClose={() => setAccepting(null)} title="By when?"
        actions={<><Button look="text" onPress={() => setAccepting(null)}>Not yet</Button>
          <Button busy={actions.accept.isPending} isDisabled={!!due && due < calendarDay()} onPress={() => actions.accept.mutate({ step: accepting!.id, due: due || null }, { ...failed, onSuccess: () => { setAccepting(null); haptic.success() } })}>Agree</Button></>}>
        <p>“{accepting?.body}” goes to your shared to-dos. You look back at it together that day, or in a week if you leave this empty.</p>
        <DateField label="Day" value={due} onChange={setDue} min={calendarDay()} optional />
      </Dialog>
    </div>
  )
}

function Settled({ repair, steps, actions }: { repair: Repair; steps: Step[]; actions: Actions }) {
  const agreed = steps.filter((s) => s.accepted_at)
  const last = agreed.at(-1)
  const due = repair.status === 'settled' && !!repair.revisit_on && repair.revisit_on <= calendarDay()
  return (
    <div className={styles.listen}>
      {last ? <Agreed key={last.id} step={last} fresh={repair.status === 'settled'} /> : <p className="body-l quiet">You stopped before agreeing on a step. That is all right.</p>}
      {repair.status === 'settled' && (due ? (
        <section className={cx('tile', styles.question)}>
          <h3 className="title-l">How did it go?</h3>
          <p className="body-l quiet measure">Talk about it for a minute, then choose together.</p>
          <div className={styles.answers}>
            <Button look="tonal" wide busy={actions.finish.isPending} onPress={() => actions.finish.mutate(true, failed)}>We need another step</Button>
            <Button wide busy={actions.finish.isPending} onPress={() => actions.finish.mutate(false, failed)}>It helped. We are done</Button>
          </div>
        </section>
      ) : (
        <div className={cx('tile', styles.after)}>
          <p className="body-l">You look back at it on {fromIsoDate(repair.revisit_on!).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}. Until then, there is nothing left to do here. Be kind to each other tonight.</p>
          <ButtonLink href="/plans" look="tonal" className={styles.go}>See it in Plans</ButtonLink>
        </div>
      ))}
      {agreed.length > 1 && <Fold label="Steps before this one" className="tile"><ul className={styles.before}>{agreed.slice(0, -1).map((s) => <li key={s.id} className="body-l">{s.body}</li>)}</ul></Fold>}
    </div>
  )
}

const seen = new Set<string>()
/** The one celebration in Repair: each of you takes hold of a corner of what you agreed. It happens once. */
function Agreed({ step, fresh }: { step: Step; fresh: boolean }) {
  const { me, partner } = useSpace()
  const reduced = useReducedMotion()
  const recent = Date.now() - new Date(step.accepted_at!).getTime() < 60_000
  const play = useRef(fresh && recent && !reduced && !seen.has(step.id)).current
  useEffect(() => { seen.add(step.id) }, [step.id])
  const slow = { ...springs.spatialSlow, damping: 18 }
  return (
    <div className={styles.agreed}>
      <motion.div className={cx('tile', styles.agreedCard)} data-tone="you" initial={play ? { scale: 0.86 } : false} animate={{ scale: 1 }} transition={slow}>
        <p className="label-l">You both agreed</p>
        <p className="headline-m">{step.body}</p>
      </motion.div>
      <motion.span className={styles.cornerA} initial={play ? { x: -120, y: -60, rotate: -60, opacity: 0 } : false} animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ ...slow, delay: 0.15 }}><Person profile={me} who="you" size={64} /></motion.span>
      <motion.span className={styles.cornerB} initial={play ? { x: 120, y: 60, rotate: 60, opacity: 0 } : false} animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ ...slow, delay: 0.28 }}><Person profile={partner} who="them" size={64} /></motion.span>
    </div>
  )
}

function BothSides({ mine, theirs, them }: { mine: Side; theirs: Side; them: string }) {
  return (
    <Fold label="Read both sides again" className="tile">
      <div className={styles.both}><SideCard side={mine} who="you" name="You" /><SideCard side={theirs} who="them" name={them} /></div>
    </Fold>
  )
}
