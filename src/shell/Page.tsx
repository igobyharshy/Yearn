import { createContext, type ReactNode, use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Back from '~icons/material-symbols/arrow-back-rounded'
import Repair from '~icons/material-symbols/handshake-outline-rounded'
import Search from '~icons/material-symbols/search-rounded'
import { haptic } from '@/lib/haptics'
import { useFrame } from '@/lib/platform'
import { useRepairCount } from '@/lib/repair'
import { useSpace } from '@/lib/space'
import { cx, IconButton, Pair } from '@/ui'
import { Button as Plain, Link } from 'react-aria-components'
import { useOpenPalette } from './AppShell'
import { prettyKeys } from './Palette'
import styles from './Page.module.css'

const NameContext = createContext<(seen: boolean) => void>(() => {})

/** The page's own name in large type. While it is on the screen, the bar above does not say it a second time. */
export function PageName({ className, children }: { className?: string; children: ReactNode }) {
  const setSeen = use(NameContext)
  const name = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    setSeen(true)
    const seen = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { rootMargin: '-64px 0px 0px' })
    seen.observe(name.current!)
    return () => { seen.disconnect(); setSeen(false) }
  }, [setSeen])
  return <h2 ref={name} className={className}>{children}</h2>
}

/**
 * One screen of a section. On a phone it is a top app bar over a scrolling page. On a computer it is a toolbar over
 * panes that scroll on their own.
 *
 * `back` marks a screen inside a section, and gives the phone a back arrow. `fab` is the one thing people come here to add:
 * on a phone or tablet it floats where the thumb is. On a computer put it in `actions`.
 */
export function Page({ title, back, actions, fab, children }: { title: string; back?: string; actions?: ReactNode; fab?: { label: string; icon: ReactNode; run: () => void }; children: ReactNode }) {
  const frame = useFrame()
  const navigate = useNavigate()
  const openPalette = useOpenPalette()
  const { me, partner } = useSpace()
  const sentinel = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const [named, setNamed] = useState(false)

  useEffect(() => { document.title = title === 'Today' ? 'Yearn' : `${title} · Yearn` }, [title])
  useEffect(() => {
    if (frame === 'desktop' || !sentinel.current) return
    const seen = new IntersectionObserver(([e]) => setScrolled(!e!.isIntersecting))
    seen.observe(sentinel.current)
    return () => seen.disconnect()
  }, [frame])

  if (frame === 'desktop') {
    return (
      <div className={styles.desktop}>
        <header className={styles.toolbar}>
          <div className={styles.name}>
            {back && <IconButton label="Back" onPress={() => navigate(back, { viewTransition: true })}><Back /></IconButton>}
            <h1 className="headline-s">{title}</h1>
          </div>
          <div className={styles.actions}>{actions}</div>
          <button type="button" className={styles.search} onClick={openPalette} aria-label="Search or jump to">
            <Search /><span aria-hidden>Search</span><kbd aria-hidden>{prettyKeys('mod+k')}</kbd>
          </button>
        </header>
        <main className={styles.stage}>{children}</main>
      </div>
    )
  }
  return (
    <div className={cx(styles.touch, back && styles.inner)} data-inner={back ? '' : undefined}>
      <div ref={sentinel} className={styles.sentinel} />
      <header className={cx(styles.appbar, scrolled && styles.scrolled)}>
        {back && <IconButton label="Back" onPress={() => navigate(back, { viewTransition: true })}><Back /></IconButton>}
        <h1 className={cx(back ? 'title-l' : 'headline-m', named && styles.saidBelow)}>{title}</h1>
        <div className={styles.actions}>
          {actions}
          {!back && frame === 'phone' && (
            <>
              <RepairButton />
              <Link href="/settings" aria-label="Settings and account" className={styles.account}><Pair me={me} partner={partner} size={32} /></Link>
            </>
          )}
        </div>
      </header>
      <main className={cx(styles.scroll, fab && styles.withFab)}><NameContext value={setNamed}>{children}</NameContext></main>
      {fab && <Fab {...fab} />}
    </div>
  )
}

/** Opens wide, and folds down to its icon while you read on, so it never covers what you came for. */
function Fab({ label, icon, run }: { label: string; icon: ReactNode; run: () => void }) {
  const [folded, setFolded] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const scroller = button.current?.closest('[data-scroll]')
    if (!scroller) return
    let last = scroller.scrollTop
    const onScroll = () => {
      const now = scroller.scrollTop
      if (Math.abs(now - last) < 8) return
      setFolded(now > last && now > 24)
      last = now
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div className={styles.fabDock} data-fab>
      <Plain ref={button} className={styles.fab} data-folded={folded || undefined} aria-label={label} onPress={run} onPressStart={() => haptic.tap()}>
        {icon}<span className={styles.fabLabel} aria-hidden><span className="title-m">{label}</span></span>
      </Plain>
    </div>
  )
}

/** Repair has no place in the phone's bar, so it keeps its name here. */
function RepairButton() {
  const waiting = useRepairCount()
  return (
    <Link href="/repair" className={styles.repair} data-waiting={waiting > 0 || undefined} aria-label={waiting ? `Repair, ${waiting} ${waiting === 1 ? 'needs' : 'need'} you` : 'Repair'}>
      <Repair /><span className="title-s">Repair</span>{waiting > 0 && <span className={styles.repairCount}>{waiting}</span>}
    </Link>
  )
}

/**
 * Side-by-side panes on a computer. On a phone or tablet `show` picks the one pane in view: the list, or what was
 * opened from it. `side` is supporting detail; on small screens it follows the main pane.
 *
 * In Playful the main pane is a board: what you put on it brings tiles of its own. `solid` makes it one tile instead.
 */
export function Panes({ list, main, side, solid, show = 'main' }: { list?: ReactNode; main: ReactNode; side?: ReactNode; solid?: boolean; show?: 'list' | 'main' }) {
  const frame = useFrame()
  if (frame !== 'desktop') {
    if (list && show === 'list') return <>{list}</>
    return <>{main}{side && <div className={styles.after}>{side}</div>}</>
  }
  return (
    <div className={styles.panes} data-panes>
      {list && <section className={cx(styles.pane, styles.list)} data-tiled>{list}</section>}
      <section className={cx(styles.pane, styles.main, !solid && styles.board)} data-tiled={solid || undefined}>{main}</section>
      {side && <aside className={cx(styles.pane, styles.side, styles.board)}>{side}</aside>}
    </div>
  )
}
