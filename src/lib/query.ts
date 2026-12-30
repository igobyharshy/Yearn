import { defaultShouldDehydrateQuery, onlineManager, type Query, QueryClient } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { forgetAllFiles, tidyFiles } from './files'
import { OFFLINE, YearnError } from './supabase'

/**
 * Query keys start with an area, then the couple: `['talk', coupleId, 'inbox']`. The live connection refreshes a whole
 * area when anything in it changes, and unpairing drops every key that belongs to the old couple.
 */
export type Area = 'couple' | 'talk' | 'repair' | 'plans' | 'us' | 'pets'

// It starts out assuming a connection, and an app opened in a tunnel has none.
onlineManager.setOnline(navigator.onLine)

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 3600_000,
      networkMode: 'offlineFirst',
      // Without a connection there is nothing to wait for: say so at once, and ask again when it is back.
      retry: (count, error) => navigator.onLine && count < 3 && (!(error instanceof YearnError) || error.temporary),
    },
    mutations: { networkMode: 'always' },
  },
})

/** Areas being fetched again. True when something changed after that began. */
const refreshing = new Map<Area, boolean>()

/**
 * Fetch everything in an area again. While that is under way, more changes ask for one more round after it, not for a new
 * start: on a slow connection, a row of changes would otherwise throw away every answer just before it arrives.
 */
export function refresh(area: Area) {
  if (refreshing.has(area)) return void refreshing.set(area, true)
  refreshing.set(area, false)
  void queryClient.invalidateQueries({ queryKey: [area] }).finally(() => {
    const again = refreshing.get(area)
    refreshing.delete(area)
    if (again) refresh(area)
  })
}

/** Before putting something new in the cache by hand: a fetch that began earlier does not know about it, and may not undo it. */
export const dropOldFetches = (area: Area) =>
  queryClient.cancelQueries({ queryKey: [area], predicate: (q) => q.state.data !== undefined })

/** Kept for the next time the app opens. Addresses of photos are not, because they only work in this window, and neither is what you searched for. */
export const keepBetweenVisits = (query: Query) => defaultShouldDehydrateQuery(query) && query.queryKey[0] !== 'file' && query.queryKey[2] !== 'search'

const CACHE_KEY = 'yearn.cache'
export const persister = createSyncStoragePersister({ storage: localStorage, key: CACHE_KEY, throttleTime: 1000 })

/** How this device looks is not about the person, so it stays when they sign out. */
const KEPT = ['yearn.theme', 'yearn.style', 'yearn.accent', 'yearn.petSounds', 'yearn.auth']

/** Forget everything on this device about the person who was signed in. */
export function forgetEverything() {
  queryClient.clear()
  void forgetAllFiles()
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('yearn.') && !KEPT.includes(key)) localStorage.removeItem(key)
  }
}

/**
 * Drop what this device holds from any couple but this one, so nothing from before unpairing can flash up, and half a
 * sentence about one person is never waiting in the box for the next.
 */
export function keepOnlyCouple(coupleId: string | null) {
  const before = localStorage.getItem('yearn.space')
  if (before && before !== coupleId) {
    for (const key of Object.keys(localStorage)) if (key.startsWith('yearn.draft.') && key !== 'yearn.draft.help') localStorage.removeItem(key)
  }
  if (coupleId) localStorage.setItem('yearn.space', coupleId)
  else localStorage.removeItem('yearn.space')
  queryClient.removeQueries({
    predicate: ({ queryKey }) =>
      ['talk', 'repair', 'plans', 'us', 'pets', 'file'].includes(queryKey[0] as string) && queryKey[1] !== coupleId,
  })
  void tidyFiles(coupleId)
}

/**
 * What went wrong with a query that has nothing to show. Without a connection a first load waits quietly rather than
 * failing, so a screen that only checked `error` would show a loading shape for as long as the tunnel lasts.
 */
export const problemOf = (query: { data: unknown; error: Error | null; fetchStatus: string }): Error | null =>
  query.data !== undefined ? null : query.error ?? (query.fetchStatus === 'paused' ? new YearnError(OFFLINE, 'offline', true) : null)
