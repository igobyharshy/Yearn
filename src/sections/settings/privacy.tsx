import { type FormEvent, useState } from 'react'
import Download from '~icons/material-symbols/download-rounded'
import { useDeleteAccount, useDeletePast, useDownload, useHelpRequests, useMyPast } from '@/lib/account'
import { ago } from '@/lib/dates'
import { problemOf } from '@/lib/query'
import { useSpace } from '@/lib/space'
import { LocalHelp } from '@/sections/repair/Safety'
import { Button, Dialog, Field, Problem, Skeleton, snack } from '@/ui'
import { version } from '../../../package.json'
import { Group } from './index'
import styles from './settings.module.css'

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

export function PrivacySettings() {
  const { partner } = useSpace()
  const name = partner?.display_name ?? 'your partner'
  const download = useDownload()
  return (
    <>
      <Group title="Who can read what">
        <dl className={styles.facts}>
          <div><dt>Answers</dt><dd>Only you and {name}, and only once you have both answered. Until then not even {name} can.</dd></div>
          <div><dt>Repair</dt><dd>Your side opens when you are both ready. The private questions at the start never leave this device.</dd></div>
          <div><dt>Calendars</dt><dd>{name[0]!.toUpperCase() + name.slice(1)} sees when you are busy, never with what.</dd></div>
          <div><dt>Notifications</dt><dd>They say that something is waiting, never what either of you wrote. We keep when you last opened Yearn, so that you are not told what you have already seen. {name[0]!.toUpperCase() + name.slice(1)} cannot see that.</dd></div>
          <div><dt>Everyone else</dt><dd>Nobody else in Yearn, and there are no adverts or trackers. It is encrypted on its way and where it is stored, but not end to end, so the people who run the server could reach it.</dd></div>
        </dl>
      </Group>
      <Group title="A copy for you" note="One page with everything you wrote, with your photos and recordings. It opens in any browser. Your partner's words are not in it.">
        <Button look="tonal" icon={<Download />} className={styles.start} busy={download.isPending} onPress={() => download.mutate(undefined, { onError: (e) => snack(e.message) })}>Download what I wrote</Button>
      </Group>
      <Past />
      <DeleteAccount />
    </>
  )
}

function Past() {
  const past = useMyPast()
  const remove = useDeletePast()
  const [asking, setAsking] = useState<string | null>(null)
  if (!past.data?.length) return null
  return (
    <Group title="From before" note="Your own words from an earlier relationship, or from a space you started alone and left. Nobody else can read them. They are in your download, and you can delete them here.">
      <ul className={styles.past}>
        {past.data.map((p) => (
          <li key={p.couple_id}>
            <span><span className="body-l">{day(p.started_at)} to {day(p.ended_at)}</span>
              <span className="body-m quiet">{[count(p.answers, 'answer'), count(p.messages, 'message'), count(p.other, 'other thing', 'other things')].filter(Boolean).join(', ')}</span></span>
            <Button look="outlined" size="s" onPress={() => setAsking(p.couple_id)}>Delete</Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!asking} onClose={() => setAsking(null)} title="Delete what you wrote then?"
        actions={<><Button look="text" onPress={() => setAsking(null)}>Keep it</Button>
          <Button look="danger" busy={remove.isPending} onPress={() => remove.mutate(asking!, { onSuccess: () => { setAsking(null); snack('Deleted.') }, onError: (e) => snack(e.message) })}>Delete</Button></>}>
        <p>Every answer, message, photo and note of yours from that time goes for good. There is no way to get them back.</p>
      </Dialog>
    </Group>
  )
}
const count = (n: number, one: string, many = `${one}s`) => n > 0 && `${n} ${n === 1 ? one : many}`

function DeleteAccount() {
  const { me, partner } = useSpace()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const remove = useDeleteAccount()
  const sure = typed.trim().toLowerCase() === me.display_name.toLowerCase()
  const close = () => { setOpen(false); setTyped(''); remove.reset() }
  return (
    <Group title="Delete your account" note="Your account and everything you ever wrote, right away. It cannot be undone.">
      <Button look="outlined" className={styles.start} onPress={() => setOpen(true)}>Delete my account</Button>
      <Dialog open={open} onClose={close} title="Delete your account?"
        actions={<><Button look="text" onPress={close}>Keep my account</Button><Button look="danger" isDisabled={!sure} busy={remove.isPending} onPress={() => remove.mutate()}>Delete everything</Button></>}>
        <p>Every answer, message, photo and memory you added is deleted now{partner && `, and your shared space closes for ${partner.display_name} too`}. If you want a copy, download it first.</p>
        <Field label={`Type ${me.display_name} to confirm`} value={typed} onChange={setTyped} autoComplete="off" error={remove.error?.message} />
      </Dialog>
    </Group>
  )
}

const DRAFT = 'yearn.draft.help'
const STATUS = { sent: 'Sent', seen: 'We are on it', answered: 'Answered' } as Record<string, string>

export function HelpSettings() {
  const { list, send } = useHelpRequests()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState(() => localStorage.getItem(DRAFT) ?? '')
  const [id, setId] = useState(() => crypto.randomUUID()) // The same one for every try, so it can only arrive once.
  const write = (v: string) => { setBody(v); localStorage.setItem(DRAFT, v) }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || !body.trim()) return
    send.mutate({ id, subject: subject.trim(), body: body.trim() }, {
      onSuccess: () => { setSubject(''); setBody(''); localStorage.removeItem(DRAFT); setId(crypto.randomUUID()); snack('Sent. The answer comes here.') },
    })
  }
  const error = problemOf(list)
  return (
    <>
      <Group title="Ask us" note="Something is broken, unclear or missing? We read every one. Please leave out your answers and anything private: we do not need them to help.">
        <form className={styles.form} onSubmit={submit}>
          <Field label="What is it about" value={subject} onChange={setSubject} maxLength={120} />
          <Field label="Tell us more" multiline rows={4} value={body} onChange={write} maxLength={4000} error={send.error?.message} />
          <Button type="submit" className={styles.start} isDisabled={!subject.trim() || !body.trim()} busy={send.isPending}>Send</Button>
        </form>
      </Group>
      {error ? <Problem error={error} retry={() => void list.refetch()} /> : list.isPending ? <Skeleton height={120} radius={24} /> : list.data!.length > 0 && (
        <Group title="What you asked">
          <ul className={styles.requests}>
            {list.data!.map((r) => (
              <li key={r.id}>
                <p className="title-m">{r.subject}</p><p className="label-m quiet">{STATUS[r.status] ?? r.status}, {ago(r.replied_at ?? r.created_at)}</p>
                <p className="body-l">{r.body}</p>
                {r.reply && <p className={styles.reply}><span className="title-s">Our answer</span>{r.reply}</p>}
              </li>
            ))}
          </ul>
        </Group>
      )}
      <Group title="In a hard moment" note="Yearn cannot see that you need help, and nobody watches this inbox at night. These people are there for it, and calling them commits you to nothing.">
        <LocalHelp />
      </Group>
      <p className="body-m quiet">Yearn {version}</p>
    </>
  )
}
