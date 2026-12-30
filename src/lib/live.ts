import { useEffect } from 'react'
import { type Area, queryClient, refresh } from './query'
import { supabase } from './supabase'

const everything: Area[] = ['couple', 'talk', 'repair', 'plans', 'us', 'pets']

/**
 * Keeps both people's screens in step. The server only says which area changed, never what, and we refetch it.
 * If the connection drops, coming back to the app or going online catches up, so nothing depends on a missed event.
 */
export function useLiveConnection(userId: string, coupleId: string | null) {
  useEffect(() => {
    let channel = supabase
      .channel(`space:${userId}:${coupleId ?? 'alone'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_members', filter: `user_id=eq.${userId}` }, () => refresh('couple'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'thread_reads', filter: `user_id=eq.${userId}` }, () => refresh('talk'))
    if (coupleId) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_pulse', filter: `couple_id=eq.${coupleId}` },
        ({ new: row }) => {
          const { area } = row as { area: Area }
          refresh(area)
          // Coins are counted from answers, so they live in `talk`, and are spent on pets.
          if (area === 'pets') void queryClient.invalidateQueries({ queryKey: ['talk', coupleId, 'coins'] })
        },
      )
    }
    // Changes start to arrive from this message on, which is a little later than "subscribed". Whatever happened between
    // the first load and now, or while the connection was gone, is fetched here, so nothing falls into the gap.
    channel.on('system', {}, ({ status, extension }: { status?: string; extension?: string }) => {
      if (extension === 'postgres_changes' && status === 'ok') everything.forEach(refresh)
    })
    channel.subscribe()

    const catchUp = () => document.visibilityState === 'visible' && everything.forEach(refresh)
    document.addEventListener('visibilitychange', catchUp)
    addEventListener('online', catchUp)
    return () => {
      document.removeEventListener('visibilitychange', catchUp)
      removeEventListener('online', catchUp)
      void supabase.removeChannel(channel)
    }
  }, [userId, coupleId])
}
