import { AnimatePresence, motion } from 'motion/react'
import { createContext, use, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, RouterProvider } from 'react-aria-components'
import { type NavigateOptions, Outlet, useHref, useLocation, useNavigate } from 'react-router'
import Alert from '~icons/material-symbols/error-outline-rounded'
import CloudOff from '~icons/material-symbols/cloud-off-outline-rounded'
import Collapse from '~icons/material-symbols/menu-open-rounded'
import Expand from '~icons/material-symbols/menu-rounded'
import { springs } from '@/design/motion'
import { discard, type Job, retry, useOutbox } from '@/lib/outbox'
import { useFrame, useOnline } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { useRepairCount } from '@/lib/repair'
import { useTalkCount } from '@/lib/talk'
import { isInside, type Section, sections } from '@/sections/nav'
import { Button, cx, Dialog, IconButton, Pair, Tip } from '@/ui'
import styles from './AppShell.module.css'
import { type Command, useCommands, useShortcuts } from './commands'
import { direction } from './direction'
import { Palette } from './Palette'
import { UpdateNews } from './Update'

const PaletteContext = createContext<() => void>(() => {})
export const useOpenPalette = () => use(PaletteContext)

/** Lets react-aria links use the router, with a transition between sections. */
export function RouterBridge({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const last = useRef(pathname)
  // Read by the transitions in base.css, so going back looks like going back.
  useLayoutEffect(() => {
    if (last.current === pathname) return
    const { dataset } = document.documentElement
    dataset.way = direction(last.current, pathname)
    dataset.section = last.current.split('/')[1] === pathname.split('/')[1] ? 'same' : 'other'
    last.current = pathname
  }, [pathname])
  return <RouterProvider navigate={(to, o) => void navigate(to, { viewTransition: true, ...(o as NavigateOptions | undefined) })} useHref={useHref}>{children}</RouterProvider>
}

/** The frame around every signed-in screen. Three separate layouts, not one that stretches. */
export function AppShell() {
  const frame = useFrame()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [palette, setPalette] = useState(false)
  const inner = isInside(pathname)

  const commands = useMemo<Command[]>(() => [
    { id: 'palette', label: 'Search', keys: 'mod+k', run: () => setPalette((v) => !v) },
    ...sections.map((s, i) => ({ id: s.path, label: s.label, about: s.about, keys: `alt+${i + 1}`, run: () => void navigate(s.path, { viewTransition: true }) })),
  ], [navigate])
  useCommands(commands)
  useShortcuts()

  useEffect(() => {
    document.documentElement.style.setProperty('--snack-base', frame === 'phone' && !inner ? '92px' : '24px')
  }, [frame, inner])

  return (
    <PaletteContext value={() => setPalette(true)}>
      <div className={cx(styles.shell, styles[frame])}>
        {frame === 'desktop' ? <Sidebar /> : frame === 'tablet' ? <Rail /> : null}
        <div className={styles.content} data-scroll>
          <Sync />
          <Outlet />
        </div>
        {frame === 'phone' && !inner && <Bar />}
      </div>
      <UpdateNews />
      <Palette open={palette} onClose={() => setPalette(false)} />
    </PaletteContext>
  )
}

const useCurrent = () => `/${useLocation().pathname.split('/')[1]}`

function useBadge(s: Section) {
  const talk = useTalkCount()
  const repair = useRepairCount()
  return s.path === '/talk' ? talk : s.path === '/repair' ? repair : 0
}

const nameOf = (s: Section, badge: number) => (badge ? `${s.label}, ${badge} ${badge === 1 ? 'needs' : 'need'} you` : s.label)

function Badge({ n }: { n: number }) {
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.span aria-hidden className={styles.badge} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={springs.spatialFast}>
          <motion.span key={n} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={springs.spatialFast}>{n > 99 ? '99+' : n}</motion.span>
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function Bar() {
  return (
    <nav className={styles.bar} aria-label="Main">
      {sections.filter((s) => s.inPhoneBar).map((s) => <BarItem key={s.path} s={s} group="bar" />)}
    </nav>
  )
}

function BarItem({ s, group }: { s: Section; group: string }) {
  const on = useCurrent() === s.path
  const badge = useBadge(s)
  const Icon = on ? s.iconOn : s.icon
  return (
    <Link href={s.path} className={styles.barItem} aria-current={on ? 'page' : undefined} aria-label={nameOf(s, badge)}>
      <span className={styles.pill}>
        {on && <motion.span layoutId={`${group}-pill`} className={styles.pillOn} transition={springs.spatial} />}
        <Icon /><Badge n={badge} />
      </span>
      <span className={styles.barLabel}>{s.label}</span>
    </Link>
  )
}

function Rail() {
  const { me, partner } = useSpace()
  return (
    <nav className={styles.rail} aria-label="Main">
      <Link href="/settings" aria-label="Settings and account" className={styles.railMark}><Pair me={me} partner={partner} size={32} /></Link>
      {sections.filter((s) => s.path !== '/settings').map((s) => <BarItem key={s.path} s={s} group="rail" />)}
    </nav>
  )
}

function Sidebar() {
  const { me, partner } = useSpace()
  const [closed, setClosed] = useState(() => localStorage.getItem('yearn.sidebar') === 'closed')
  const toggle = useMemo(() => () => setClosed((v) => { localStorage.setItem('yearn.sidebar', v ? 'open' : 'closed'); return !v }), [])
  useCommands(useMemo(() => [{ id: 'sidebar', label: 'Sidebar', about: 'Show or hide the labels', keys: 'mod+b', run: toggle }], [toggle]))
  return (
    <nav className={cx(styles.sidebar, closed && styles.closed)} aria-label="Main">
      <div className={styles.sideTop}>
        <IconButton label={closed ? 'Expand sidebar' : 'Collapse sidebar'} hint="Ctrl + B" onPress={toggle}>{closed ? <Expand /> : <Collapse />}</IconButton>
      </div>
      <div className={styles.names}>
        <Pair me={me} partner={partner} size={closed ? 26 : 36} />
        {!closed && <div><p className="title-s">{partner ? `${me.display_name} & ${partner.display_name}` : me.display_name}</p>{!partner && <Link href="/pair" className="body-m">Invite your partner</Link>}</div>}
      </div>
      <ul className={styles.items}>
        {sections.map((s) => <SideItem key={s.path} s={s} closed={closed} />)}
      </ul>
    </nav>
  )
}

function SideItem({ s, closed }: { s: Section; closed: boolean }) {
  const on = useCurrent() === s.path
  const badge = useBadge(s)
  const Icon = on ? s.iconOn : s.icon
  const link = (
    <Link href={s.path} className={styles.sideItem} aria-current={on ? 'page' : undefined} aria-label={nameOf(s, badge)}>
      {on && <motion.span layoutId="side-pill" className={styles.pillOn} transition={springs.spatial} />}
      <Icon />{!closed && <span>{s.label}</span>}<Badge n={badge} />
    </Link>
  )
  return <li className={s.path === '/settings' ? styles.last : undefined}>{closed ? <Tip text={s.label} placement="right">{link}</Tip> : link}</li>
}

/** One quiet line when something you wrote has not left this device yet, and a clear one when it cannot. */
function Sync() {
  const online = useOnline()
  const jobs = useOutbox()
  const waiting = jobs.filter((j) => !j.error)
  const refused = jobs.filter((j) => j.error)
  const stuck = waiting.some((j) => j.attempts > 0)
  const [open, setOpen] = useState(false)
  const show = !online || stuck || refused.length > 0
  return (
    <>
      <AnimatePresence initial={false}>
        {show && (
          <motion.div role="status" className={cx(styles.sync, refused.length > 0 && styles.refused)} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={springs.effectsSlow}>
            {refused.length > 0
              ? <p><Alert />{refused.length === 1 ? 'One change could not be saved.' : `${refused.length} changes could not be saved.`}<Button look="text" size="s" onPress={() => setOpen(true)}>Look</Button></p>
              : <p><CloudOff />{waiting.length ? 'Saved on this device. It will send itself when you are back online.' : 'You are offline. You can keep writing.'}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <Dialog open={open && refused.length > 0} onClose={() => setOpen(false)} title="Not saved yet" actions={<Button look="text" onPress={() => setOpen(false)}>Close</Button>}>
        <ul className={styles.refusedList}>
          {refused.map((j) => (
            <li key={j.id}>
              <span><span className="title-s">{jobName(j)}</span><span className="body-m quiet">{j.error}</span></span>
              <Button look="tonal" size="s" onPress={() => retry(j.id)}>Try again</Button>
              <Button look="text" size="s" onPress={() => discard(j.id)}>Discard</Button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  )
}

/** What a change was, in the person's own words where it has any. */
function jobName({ kind, payload }: Job): string {
  const p = payload as { values?: Record<string, unknown>; table?: string; op?: string; body?: string | null; title?: string }
  const words = (p.values?.title as string | undefined) ?? p.body ?? p.title
  if (words) return words.length > 80 ? `${words.slice(0, 78)}…` : words
  if (kind === 'row') return p.op === 'remove' ? 'Something you deleted' : { tasks: 'A to-do', events: 'A date', memories: 'A memory', bucket_items: 'A wish' }[p.table!] ?? 'A change'
  return { answer: 'An answer', message: 'A message', reaction: 'A reaction', checkin: 'Your check-in', 'repair-side': 'Your side in Repair' }[kind] ?? 'A change'
}
