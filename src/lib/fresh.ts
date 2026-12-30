import type { router as appRouter } from '@/App'
import { isDesktopApp, isNative } from './platform'
import { queryClient } from './query'

/**
 * Keeps an open page on the newest version of the site. A new version downloads in the background and takes over the saved
 * files, but the page goes on running the old code until it loads again. So it loads again by itself, at a moment that
 * costs nobody anything: at once if nothing on this screen has been touched, and otherwise when the person goes to
 * another screen. Never while something is still being saved.
 */
export function stayFresh({ router, reload, saving = () => queryClient.isMutating() > 0 }: {
  router: Pick<typeof appRouter, 'subscribe' | 'state'>; reload: () => void; saving?: () => boolean
}) {
  let stale = false
  let touched = false
  let path = router.state.location.pathname
  let gone = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const move = () => {
    clearTimeout(timer)
    if (!stale || touched || gone) return
    if (saving()) { timer = setTimeout(move, 500); return }
    gone = true
    reload()
  }
  const touch = () => { touched = true }
  for (const type of ['pointerdown', 'keydown', 'input']) addEventListener(type, touch, { capture: true, passive: true })
  router.subscribe((state) => {
    if (state.navigation.state !== 'idle' || state.location.pathname === path) return
    path = state.location.pathname
    touched = false
    move()
  })
  return () => { stale = true; move() }
}

const CHECK_EVERY = 30 * 60_000

/** The browser only: the apps carry their own files. */
export function startFresh(router: typeof appRouter) {
  if (!import.meta.env.PROD || isNative || isDesktopApp || !('serviceWorker' in navigator)) return
  const reload = () => location.reload()
  const newVersion = stayFresh({ router, reload })

  // The first visit also gets a controller, but that is this same version.
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) newVersion(); had = true })

  // A page left open since before a release can ask for a part that is not there any more. Loading again gets the new ones.
  addEventListener('vite:preloadError', () => {
    const last = Number(sessionStorage.getItem('yearn.reloaded') ?? 0)
    if (!navigator.onLine || Date.now() - last < 60_000) return
    sessionStorage.setItem('yearn.reloaded', String(Date.now()))
    reload()
  })

  void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((registration) => {
    let checked = Date.now()
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < 60_000) return
      checked = Date.now()
      registration.update().catch(() => {}) // offline: the next check will do
    }
    document.addEventListener('visibilitychange', check)
    setInterval(check, CHECK_EVERY)
  }).catch(() => {}) // a browser that refuses still works, just not offline
}
