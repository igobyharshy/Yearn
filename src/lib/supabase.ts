import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import type { Database } from './database.types'

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: 'yearn.auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  // Queries and the outbox decide when to try again. Doing it here as well would hide a lost connection for half a minute.
  db: { retry: false },
})

export type Tables = Database['public']['Tables']
export type Profile = Tables['profiles']['Row']
export type Couple = Tables['couples']['Row']
export type Answer = Tables['answers']['Row']
export type Message = Tables['messages']['Row']
export type Topic = Tables['topics']['Row']

/** Unwraps a Supabase result, throwing a `YearnError` that is safe to show. */
export function must<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw toYearnError(result.error)
  return result.data as NonNullable<T>
}

export class YearnError extends Error {
  /** A stable name for the problem, such as `invite_expired`. */
  readonly code: string
  /** True when trying again later could work: no connection, or the server is having trouble. */
  readonly temporary: boolean
  constructor(message: string, code: string, temporary = false) {
    super(message)
    this.name = 'YearnError'
    this.code = code
    this.temporary = temporary
  }
}

export const OFFLINE = 'You seem to be offline. Try again when you have a connection.'

export function toYearnError(error: unknown): YearnError {
  if (error instanceof YearnError) return error
  const e = (error ?? {}) as { code?: string; hint?: string; message?: string; status?: number; name?: string }
  const text = e.message ?? ''
  if (e.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(text)) {
    return new YearnError(OFFLINE, 'offline', true)
  }
  // Raised on purpose by our own database functions, in words written for people.
  if (e.code && ['P0001', 'P0002'].includes(e.code)) return new YearnError(text, e.hint || 'refused')
  if (e.code === '23514' && e.hint) return new YearnError(text, e.hint)
  if (e.code === 'invalid_credentials') return new YearnError('That email and password do not match.', e.code)
  if (e.code === '28000' || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return new YearnError('Please sign in again.', 'signed_out', true)
  }
  if (e.status === 429 || e.code === 'over_request_rate_limit') {
    return new YearnError('Too many tries. Wait a minute, then try again.', 'slow_down', true)
  }
  if (!e.code || (e.status ?? 0) >= 500 || /^(08|53|57|40|XX)/.test(e.code)) {
    return new YearnError('Something went wrong on our side. Try again in a moment.', 'server', true)
  }
  return new YearnError('That did not work. Try again.', e.code)
}
