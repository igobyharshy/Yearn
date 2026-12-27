import type { ComponentType, ReactNode, SVGProps } from 'react'
import { useState } from 'react'
import { Link } from 'react-aria-components'
import { Navigate, Route, Routes, useParams } from 'react-router'
import CalendarIcon from '~icons/material-symbols/calendar-month-outline-rounded'
import Keyboard from '~icons/material-symbols/keyboard-outline-rounded'
import Look from '~icons/material-symbols/contrast-rounded'
import Bell from '~icons/material-symbols/notifications-outline-rounded'
import Lock from '~icons/material-symbols/lock-outline-rounded'
import Next from '~icons/material-symbols/chevron-right-rounded'
import Help from '~icons/material-symbols/help-outline-rounded'
import Topics from '~icons/material-symbols/interests-outline-rounded'
import Version from '~icons/material-symbols/system-update-outline-rounded'
import You from '~icons/material-symbols/account-circle-outline'
import Us from '~icons/material-symbols/group-outline-rounded'
import { signOut } from '@/lib/nudges'
import { useFrame } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { useOutbox } from '@/lib/outbox'
import { setTheme, type Theme, useTheme } from '@/lib/theme'
import { hasUpdates } from '@/lib/update'
import { Page, Panes } from '@/shell/Page'
import { Button, Choice, Dialog, Pair } from '@/ui'
import { NudgeSettings } from './Nudges'
import { CoupleSettings, YouSettings } from './people'
import { HelpSettings, PrivacySettings } from './privacy'
import styles from './settings.module.css'
import { ShortcutSettings } from './Shortcuts'
import { TopicSettings } from './Topics'
import { VersionSettings } from './Version'

interface Item { id: string; label: string; about: string; icon: ComponentType<SVGProps<SVGSVGElement>>; view?: ComponentType; href?: string; desktopOnly?: boolean }

const ITEMS: Item[] = [
  { id: 'you', label: 'You', about: 'Your name, shape, birthday and password', icon: You, view: YouSettings },
  { id: 'couple', label: 'The two of you', about: 'Your anniversary, how you live, unpairing', icon: Us, view: CoupleSettings },
  { id: 'topics', label: 'Topics', about: 'What you want to talk about', icon: Topics, view: TopicSettings },
  { id: 'notifications', label: 'Notifications', about: 'What to tell you, when, and quiet hours', icon: Bell, view: NudgeSettings },
  { id: 'look', label: 'Look', about: 'Light or dark', icon: Look, view: LookSettings },
  { id: 'calendars', label: 'Calendars', about: 'Find evenings you are both free', icon: CalendarIcon, href: '/plans/calendars' },
  { id: 'shortcuts', label: 'Keyboard', about: 'Shortcuts for every section', icon: Keyboard, view: ShortcutSettings, desktopOnly: true },
  { id: 'privacy', label: 'Privacy and your data', about: 'Who sees what, a copy of it, and deleting it', icon: Lock, view: PrivacySettings },
  { id: 'help', label: 'Help', about: 'Ask us something, and see our answer', icon: Help, view: HelpSettings },
  // Only the Android app updates itself. The website is always the newest version.
  ...(hasUpdates ? [{ id: 'version', label: 'Version', about: 'Updates for this app', icon: Version, view: VersionSettings }] : []),
]

export function Component() {
  return (
    <Routes>
      <Route index element={<Settings />} />
      <Route path=":section" element={<Settings />} />
      <Route path="*" element={<Navigate to="/settings" replace />} />
    </Routes>
  )
}

function Settings() {
  const { section } = useParams()
  const desktop = useFrame() === 'desktop'
  const items = ITEMS.filter((i) => desktop || !i.desktopOnly)
  const item = items.find((i) => i.id === section && i.view) ?? (desktop ? items[0]! : undefined)
  if (section && !items.some((i) => i.id === section && i.view)) return <Navigate to="/settings" replace />
  const View = item?.view
  const list = (
    <div className={styles.menu}>
      {!desktop && <Who />}
      <nav aria-label="Settings">
        <ul>
          {items.map(({ id, label, about, icon: Icon, href }) => (
            <li key={id}>
              <Link href={href ?? `/settings/${id}`} className={styles.item} aria-current={desktop && item?.id === id ? 'page' : undefined}>
                <Icon /><span><span className="body-l">{label}</span><span className="body-m quiet">{about}</span></span>{!desktop && <Next className={styles.next} />}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <SignOut />
    </div>
  )
  return (
    <Page title={desktop || !item ? 'Settings' : item.label} back={desktop ? undefined : item ? '/settings' : '/today'}>
      <Panes list={list} show={item ? 'main' : 'list'} main={View && item && (
        <div className={styles.page}>
          {desktop && <h2 className="headline-l">{item.label}</h2>}
          <View />
        </div>
      )} />
    </Page>
  )
}

function Who() {
  const { me, partner } = useSpace()
  return <div className={styles.who}><Pair me={me} partner={partner} size={48} /><p className="title-l">{partner ? `${me.display_name} & ${partner.display_name}` : me.display_name}</p></div>
}

/** Signing out clears this device, so it warns about anything that has not been sent. */
function SignOut() {
  const [asking, setAsking] = useState(false)
  const unsent = useOutbox().length
  const [leaving, setLeaving] = useState(false)
  const leave = () => { setLeaving(true); void signOut().finally(() => setLeaving(false)) }
  return (
    <>
      <Button look="outlined" className={styles.signOut} busy={leaving} onPress={() => (unsent ? setAsking(true) : leave())}>Sign out</Button>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Sign out now?"
        actions={<><Button look="text" onPress={() => setAsking(false)}>Stay</Button><Button look="danger" busy={leaving} onPress={leave}>Sign out anyway</Button></>}>
        <p>{unsent === 1 ? 'One thing you wrote has' : `${unsent} things you wrote have`} not been sent yet. Signing out clears this device, so {unsent === 1 ? 'it' : 'they'} would be lost.</p>
      </Dialog>
    </>
  )
}

function LookSettings() {
  const theme = useTheme()
  return (
    <Group title="Theme">
      <Choice<Theme> label="Theme" hideLabel value={theme} onChange={setTheme}
        options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Like my device' }]} />
      <p className="body-m quiet">Only on this device. Movement follows your device too: if you have asked it for less motion, Yearn keeps still.</p>
    </Group>
  )
}

export function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  const Heading = useFrame() === 'desktop' ? 'h3' : 'h2' // on a computer the name of the page stands above it
  return <section className={styles.group}><div><Heading className="title-l">{title}</Heading>{note && <p className="body-m quiet measure">{note}</p>}</div>{children}</section>
}
