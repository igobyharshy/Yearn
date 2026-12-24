import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation, useRouteError } from 'react-router'
import { SessionProvider, SpaceProvider, useSession, useSpace, useSpaceQuery } from './lib/space'
import { supabase } from './lib/supabase'
import { SignIn, SignUp, Welcome } from './sections/start/account'
import { pendingInvite } from './sections/start/invite'
import { Join, PairUp, Together } from './sections/start/pairing'
import { Topics, Us, You } from './sections/start/setup'
import { AppShell, RouterBridge } from './shell/AppShell'
import { Button, Loading, Problem, snack, SnackHost } from './ui'

function Root() {
  return (
    <RouterBridge>
      <SessionProvider><Gate /></SessionProvider>
      <SnackHost />
    </RouterBridge>
  )
}

const Waiting = () => <div className="splash"><Loading size={64} label="Opening Yearn" /></div>

/** Decides which part of the app someone belongs in. Every other screen can take its needs for granted. */
function Gate() {
  const session = useSession()
  const space = useSpaceQuery()
  const { pathname } = useLocation()
  const joining = pathname.startsWith('/join')

  if (session === 'loading') return <Waiting />
  if (!session) {
    const allowed = joining || ['/welcome', '/sign-in', '/sign-up'].includes(pathname)
    return allowed ? <Outlet /> : <Navigate to="/welcome" replace />
  }
  if (!space.data) {
    if (!space.error) return <Waiting />
    return (
      <div className="splash">
        <Problem error={space.error} retry={() => void space.refetch()} />
        <Button look="text" onPress={() => void supabase.auth.signOut()}>Sign out</Button>
      </div>
    )
  }
  const { me, couple } = space.data
  let redirect: string | null = null
  if (!me.onboarded_at) {
    if (joining) pendingInvite.set(pathname.split('/')[2] ?? '')
    if (!pathname.startsWith('/start/')) redirect = '/start/you'
  } else if (pathname.startsWith('/start/') || ['/', '/welcome', '/sign-in', '/sign-up'].includes(pathname)) {
    const settingUp = pathname.startsWith('/start/')
    redirect = pendingInvite.get() ? `/join/${pendingInvite.get()}` : couple && !settingUp ? '/today' : '/pair'
  } else if (!couple && !joining && pathname !== '/pair') {
    redirect = '/pair'
  }
  return (
    <SpaceProvider space={space.data}>
      <PartnerNews />
      {redirect ? <Navigate to={redirect} replace /> : <Outlet />}
    </SpaceProvider>
  )
}

/** Says so when your partner arrives or leaves while you are somewhere else in the app. */
function PartnerNews() {
  const { partner, couple } = useSpace()
  const { pathname } = useLocation()
  const last = useRef({ name: partner?.display_name, couple: couple?.id })
  useEffect(() => {
    const before = last.current
    last.current = { name: partner?.display_name, couple: couple?.id }
    if (!before.name && partner && before.couple === couple?.id && !['/pair', '/together'].includes(pathname)) snack(`${partner.display_name} has joined you.`)
    if (before.name && !couple) snack(`You and ${before.name} are no longer paired.`)
  }, [partner, couple, pathname])
  return null
}

function Crash() {
  const error = useRouteError()
  const client = useQueryClient()
  console.error(error)
  return <div className="splash"><Problem error={error} retry={() => { client.clear(); location.assign('/') }} /></div>
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <Crash />,
    HydrateFallback: Waiting,
    children: [
      { path: '/welcome', element: <Welcome /> },
      { path: '/sign-in', element: <SignIn /> },
      { path: '/sign-up', element: <SignUp /> },
      { path: '/join/:code?', element: <Join /> },
      { path: '/start/you', element: <You /> },
      { path: '/start/us', element: <Us /> },
      { path: '/start/topics', element: <Topics /> },
      { path: '/pair', element: <PairUp /> },
      { path: '/together', element: <Together /> },
      {
        element: <AppShell />,
        children: [
          { path: '/today/*', lazy: () => import('./sections/today') },
          { path: '/talk/*', lazy: () => import('./sections/talk') },
          { path: '/explore/*', lazy: () => import('./sections/explore') },
          { path: '/plans/*', lazy: () => import('./sections/plans') },
          { path: '/us/*', lazy: () => import('./sections/us') },
          { path: '/repair/*', lazy: () => import('./sections/repair') },
          { path: '/settings/*', lazy: () => import('./sections/settings') },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
