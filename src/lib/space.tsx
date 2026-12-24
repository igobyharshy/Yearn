import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { timezone } from './dates'
import { useLiveConnection } from './live'
import { forgetNudges, usePresence } from './nudges'
import { clearOutbox, flush, keepOnly } from './outbox'
import { forgetEverything, keepOnlyCouple, queryClient } from './query'
import { type Couple, must, type Profile, supabase } from './supabase'

/** `loading` until we know, then the session or null. */
const SessionContext = createContext<Session | null | 'loading'>('loading')
export const useSession = () => useContext(SessionContext)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | 'loading'>('loading')
  useEffect(() => {
    let userId: string | undefined
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // A different person on the same device must never meet the last person's words.
      if (event === 'SIGNED_OUT' || (userId && next && next.user.id !== userId)) {
        forgetNudges()
        clearOutbox()
        forgetEverything()
      }
      userId = next?.user.id
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return <SessionContext value={session}>{children}</SessionContext>
}

export interface Space {
  me: Profile
  /** Null until they join. */
  partner: Profile | null
  /** Null before pairing and after unpairing. */
  couple: Couple | null
}

async function loadSpace(userId: string): Promise<Space> {
  const [profiles, couple] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase.from('couples').select('*').maybeSingle(),
  ])
  const people = must(profiles)
  const me = people.find((p) => p.id === userId)
  if (!me) throw new Error('This account has no profile.')
  if (couple.error) must(couple)
  return { me, partner: people.find((p) => p.id !== userId) ?? null, couple: couple.data }
}

export function useSpaceQuery() {
  const session = useSession()
  const userId = session && session !== 'loading' ? session.user.id : undefined
  return useQuery({
    queryKey: ['couple', userId, 'space'],
    queryFn: () => loadSpace(userId!),
    enabled: !!userId,
  })
}

const SpaceContext = createContext<Space | null>(null)

/** The signed-in person, their partner and their couple. Only for screens behind sign-in. */
export function useSpace(): Space {
  const space = useContext(SpaceContext)
  if (!space) throw new Error('useSpace needs a signed-in screen')
  return space
}

/** Like `useSpace`, for screens that only exist once there is a couple. */
export function useCouple(): Space & { couple: Couple } {
  const space = useSpace()
  if (!space.couple) throw new Error('useCouple needs a couple')
  return space as Space & { couple: Couple }
}

export function SpaceProvider({ space, children }: { space: Space; children: ReactNode }) {
  const userId = space.me.id
  const coupleId = space.couple?.id ?? null
  useEffect(() => {
    keepOnlyCouple(coupleId)
    keepOnly(userId, coupleId)
    void flush()
  }, [userId, coupleId])
  useLiveConnection(userId, coupleId)
  usePresence(userId)
  // Your partner sees what time it is for you, so it follows this device when you travel.
  const saved = space.me.timezone
  useEffect(() => {
    const here = timezone()
    if (here !== saved) void supabase.from('profiles').update({ timezone: here }).eq('id', userId).then(({ error }) => { if (!error) void refreshSpace() })
  }, [userId, saved])
  const value = useMemo(() => space, [space])
  return <SpaceContext value={value}>{children}</SpaceContext>
}

export const refreshSpace = () => queryClient.invalidateQueries({ queryKey: ['couple'] })
