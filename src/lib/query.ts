import { QueryClient } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { YearnError } from './supabase'

/**
 * Query keys start with an area, then the couple: `['talk', coupleId, 'inbox']`. The live connection refreshes a whole
 * area when anything in it changes, and unpairing drops every key that belongs to the old couple.
 */
export type Area = 'couple' | 'talk' | 'repair' | 'plans' | 'us'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 3600_000,
      networkMode: 'offlineFirst',
      retry: (count, error) => count < 3 && (!(error instanceof YearnError) || error.temporary),
    },
    mutations: { networkMode: 'always' },
  },
})

const CACHE_KEY = 'yearn.cache'
export const persister = createSyncStoragePersister({ storage: localStorage, key: CACHE_KEY, throttleTime: 1000 })

/** Forget everything on this device about the person who was signed in. */
export function forgetEverything() {
  queryClient.clear()
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('yearn.') && key !== 'yearn.theme' && key !== 'yearn.auth') localStorage.removeItem(key)
  }
}

/** Drop cached content from any couple but this one, so nothing from before unpairing can flash up. */
export function keepOnlyCouple(coupleId: string | null) {
  queryClient.removeQueries({
    predicate: ({ queryKey }) =>
      ['talk', 'repair', 'plans', 'us'].includes(queryKey[0] as string) && queryKey[1] !== coupleId,
  })
}
