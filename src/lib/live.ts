import { useEffect } from 'react'
import { type Area, queryClient } from './query'
import { supabase } from './supabase'

const refresh = (area: Area) => void queryClient.invalidateQueries({ queryKey: [area] })
const everything: Area[] = ['couple', 'talk', 'repair', 'plans', 'us']

/**
 * Keeps both people's screens in step. The server only says which area changed, never what, and we refetch it.
 * If the connection drops, coming back to the app or going online catches up, so nothing depends on a missed event.
 */
export function useLiveConnection(userId: string, coupleId: string | null) {
  useEffect(() => {
    let connectedBefore = false
    let channel = supabase
      .channel(`space:${userId}:${coupleId ?? 'alone'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_members', filter: `user_id=eq.${userId}` }, () => refresh('couple'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'thread_reads', filter: `user_id=eq.${userId}` }, () => refresh('talk'))
    if (coupleId) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_pulse', filter: `couple_id=eq.${coupleId}` },
        ({ new: row }) => refresh((row as { area: Area }).area),
      )
    }
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      if (connectedBefore) everything.forEach(refresh)
      connectedBefore = true
    })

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
