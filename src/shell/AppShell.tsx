import { AnimatePresence, motion } from 'motion/react'
import { createContext, use, useEffect, useMemo, useState } from 'react'
import { Link, RouterProvider } from 'react-aria-components'
import { type NavigateOptions, Outlet, useHref, useLocation, useNavigate } from 'react-router'
import CloudOff from '~icons/material-symbols/cloud-off-outline-rounded'
import Collapse from '~icons/material-symbols/menu-open-rounded'
import Expand from '~icons/material-symbols/menu-rounded'
import { springs } from '@/design/motion'
import { useOutbox } from '@/lib/outbox'
import { useFrame, useOnline } from '@/lib/platform'
import { useSpace } from '@/lib/space'
import { useTalkCount } from '@/lib/talk'
import { type Section, sections } from '@/sections/nav'
import { cx, IconButton, Pair, Tip } from '@/ui'
import styles from './AppShell.module.css'
import { type Command, useCommands, useShortcuts } from './commands'
import { Palette } from './Palette'

const PaletteContext = createContext<() => void>(() => {})
export const useOpenPalette = () => use(PaletteContext)

/** Lets react-aria links use the router, with a transition between sections. */
export function RouterBridge({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  return <RouterProvider navigate={(to, o) => void navigate(to, { viewTransition: true, ...(o as NavigateOptions | undefined) })} useHref={useHref}>{children}</RouterProvider>
}

/** The frame around every signed-in screen. Three separate layouts, not one that stretches. */
export function AppShell() {
  const frame = useFrame()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [palette, setPalette] = useState(false)
  const inner = pathname.split('/').filter(Boolean).length > 1

  const commands = useMemo<Command[]>(() => [
    { id: 'palette', label: 'Search', keys: 'mod+k', run: () => setPalette((v) => !v) },
    ...sections.map((s, i) => ({ id: s.path, label: s.label, about: s.about, keys: `alt+${i + 1}`, run: () => void navigate(s.path, { viewTransition: true }) })),
  ], [navigate])
  useCommands(commands)
  useShortcuts()

  useEffect(() => {
    document.documentElement.style.setProperty('--snack-bottom', frame === 'phone' && !inner ? '92px' : '24px')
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
      <Palette open={palette} onClose={() => setPalette(false)} />
    </PaletteContext>
  )
}

const useCurrent = () => `/${useLocation().pathname.split('/')[1]}`

function useBadge(s: Section) {
  const count = useTalkCount()
  return s.path === '/talk' ? count : 0
}

function Badge({ n }: { n: number }) {
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.span className={styles.badge} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={springs.spatialFast}>
          <span aria-hidden>{n > 99 ? '99+' : n}</span><span className="visually-hidden">, {n} need you</span>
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
    <Link href={s.path} className={styles.barItem} aria-current={on ? 'page' : undefined}>
      <span className={styles.pill}>
        {on && <motion.span layoutId={`${group}-pill`} className={styles.pillOn} transition={springs.spatialFast} />}
        <Icon /><Badge n={badge} />
      </span>
      <span>{s.label}</span>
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
  const { me, partner, couple } = useSpace()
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
        {!closed && <span className="title-s">{partner ? `${me.display_name} & ${partner.display_name}` : couple ? `${me.display_name}, on your own for now` : me.display_name}</span>}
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
    <Link href={s.path} className={styles.sideItem} aria-current={on ? 'page' : undefined} aria-label={closed ? s.label : undefined}>
      {on && <motion.span layoutId="side-pill" className={styles.pillOn} transition={springs.spatialFast} />}
      <Icon />{!closed && <span>{s.label}</span>}<Badge n={badge} />
    </Link>
  )
  return <li className={s.path === '/settings' ? styles.last : undefined}>{closed ? <Tip text={s.label} placement="right">{link}</Tip> : link}</li>
}

/** One quiet line when something you wrote has not left this device yet. */
function Sync() {
  const online = useOnline()
  const waiting = useOutbox().filter((j) => !j.error)
  const stuck = waiting.some((j) => j.attempts > 0)
  const show = !online || stuck
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div role="status" className={styles.sync} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={springs.effectsSlow}>
          <p><CloudOff />{waiting.length ? 'Saved on this device. It will send itself when you are back online.' : 'You are offline. You can keep writing.'}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
