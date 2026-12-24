import { createContext, type ReactNode, use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Back from '~icons/material-symbols/arrow-back-rounded'
import Repair from '~icons/material-symbols/handshake-outline-rounded'
import Search from '~icons/material-symbols/search-rounded'
import { useFrame } from '@/lib/platform'
import { useRepairCount } from '@/lib/repair'
import { useSpace } from '@/lib/space'
import { cx, IconButton, Pair } from '@/ui'
import { Link } from 'react-aria-components'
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
 * `back` marks a screen inside a section: it gives the phone a back arrow, and hides the navigation bar.
 */
export function Page({ title, back, actions, children }: { title: string; back?: string; actions?: ReactNode; children: ReactNode }) {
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
          {back && <IconButton label="Back" onPress={() => navigate(back, { viewTransition: true })}><Back /></IconButton>}
          <h1 className="title-l">{title}</h1>
          <button type="button" className={styles.search} onClick={openPalette}>
            <Search /><span>Search or jump to</span><kbd>{prettyKeys('mod+k')}</kbd>
          </button>
          <div className={styles.actions}>{actions}</div>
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
      <main className={styles.scroll}><NameContext value={setNamed}>{children}</NameContext></main>
    </div>
  )
}

function RepairButton() {
  const navigate = useNavigate()
  const waiting = useRepairCount()
  return (
    <IconButton label={waiting ? 'Repair: it is your turn' : 'Repair: sort something out'} className={waiting ? styles.dot : undefined} onPress={() => navigate('/repair', { viewTransition: true })}><Repair /></IconButton>
  )
}

/**
 * Side-by-side panes on a computer. On a phone or tablet `show` picks the one pane in view: the list, or what was
 * opened from it. `side` is supporting detail; on small screens it follows the main pane.
 */
export function Panes({ list, main, side, show = 'main' }: { list?: ReactNode; main: ReactNode; side?: ReactNode; show?: 'list' | 'main' }) {
  const frame = useFrame()
  if (frame !== 'desktop') {
    if (list && show === 'list') return <>{list}</>
    return <>{main}{side && <div className={styles.after}>{side}</div>}</>
  }
  return (
    <div className={styles.panes} data-panes>
      {list && <section className={cx(styles.pane, styles.list)}>{list}</section>}
      <section className={cx(styles.pane, styles.main)}>{main}</section>
      {side && <aside className={cx(styles.pane, styles.side)}>{side}</aside>}
    </div>
  )
}
