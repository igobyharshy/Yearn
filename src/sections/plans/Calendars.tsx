import { useState } from 'react'
import Delete from '~icons/material-symbols/delete-outline-rounded'
import Sync from '~icons/material-symbols/sync-rounded'
import { ago } from '@/lib/dates'
import { calendarLink, calendarProblem, useCalendarActions, useCalendars } from '@/lib/plans'
import { useSpace } from '@/lib/space'
import { Page } from '@/shell/Page'
import { Button, cx, Field, Fold, IconButton, Problem, Skeleton } from '@/ui'
import styles from './plans.module.css'

const GUIDES = [
  { name: 'Google Calendar', steps: ['On a computer, open Google Calendar, then Settings.', 'Pick your calendar on the left, then “Integrate calendar”.', 'Copy “Secret address in iCal format”.'] },
  { name: 'Apple Calendar', steps: ['Open Calendar and press the info button next to your calendar.', 'Turn on “Public Calendar”, then share the link and copy it.', 'Anyone who has that link can read the calendar, so keep it to yourself.'] },
  { name: 'Outlook', steps: ['On the website, open Settings, then Calendar, then “Shared calendars”.', 'Under “Publish a calendar”, choose “Can view when I’m busy”.', 'Copy the ICS link.'] },
]

export function Calendars() {
  const { partner } = useSpace()
  const { data, error, refetch } = useCalendars()
  const { add, remove, read } = useCalendarActions()
  const [label, setLabel] = useState('')
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState<string | null>(null)
  const them = partner?.display_name ?? 'your partner'
  const submit = () => {
    const url = calendarLink(link)
    if (!url) return setWrong('Paste the whole link. It starts with https:// or webcal://.')
    setWrong(null)
    add.mutate({ label: label.trim() || 'My calendar', url }, { onSuccess: () => { setLabel(''); setLink('') }, onError: (e) => setWrong(e.message) })
  }
  return (
    <Page title="Your calendars" back="/plans">
      <div className={styles.calendars}>
        <div className={styles.calendarsMain}>
          <p className="tile body-l" data-tone="deep">Yearn reads when you are busy, and nothing else. It never saves what anything is called, where it is or who is there. {them} sees the busy times, not the link.</p>
          {error ? <Problem error={error} retry={() => void refetch()} /> : !data ? <Skeleton height={80} /> : data.length > 0 && (
            <ul className={styles.sources}>
              {data.map((c) => {
                const problem = calendarProblem(c.last_error)
                return (
                  <li key={c.id} className="tile">
                    <div><p className="title-m">{c.label}</p><p className={cx('body-m', problem ? styles.late : 'quiet')}>{problem ?? (c.last_synced_at ? `Read ${ago(c.last_synced_at)}` : 'Not read yet')}</p></div>
                    <IconButton label="Read again now" isPending={read.isPending} onPress={() => read.mutate()}><Sync /></IconButton>
                    <IconButton label={`Remove ${c.label}`} onPress={() => remove.mutate(c.id)}><Delete /></IconButton>
                  </li>
                )
              })}
            </ul>
          )}
          <form className={cx('tile', styles.form)} onSubmit={(e) => { e.preventDefault(); submit() }}>
            <h2 className="title-l">Connect a calendar</h2>
            <Field label="Private calendar link" value={link} onChange={(v) => { setLink(v); setWrong(null) }} error={wrong} inputMode="url" autoComplete="off" help="It works like a password. Only you can see it here." />
            <Field label="Name it" value={label} onChange={setLabel} maxLength={60} placeholder="Work" />
            <Button type="submit" className={styles.connect} busy={add.isPending} isDisabled={!link.trim()}>Connect</Button>
          </form>
        </div>
        <section className={cx('tile', styles.guides)}>
          <h2 className="title-l">Where to find the link</h2>
          {GUIDES.map((g) => (
            <Fold key={g.name} label={g.name}><ol>{g.steps.map((s) => <li key={s} className="body-m">{s}</li>)}</ol></Fold>
          ))}
        </section>
      </div>
    </Page>
  )
}
