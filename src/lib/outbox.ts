import { useSyncExternalStore } from 'react'
import { toYearnError } from './supabase'

/**
 * Things you wrote, kept on this device until the server has them. Nothing you type is lost to a tunnel, a frozen
 * screen or a closed app, and an answer counts from the moment you pressed send, not when it arrived.
 *
 * Every job must be safe to send twice: give it an id made on the device, and let the server ignore a repeat.
 */
export interface Job<T = unknown> {
  id: string
  kind: string
  userId: string
  coupleId: string
  payload: T
  createdAt: string
  attempts: number
  /** Set when the server refused it for good. The person decides what happens next. */
  error?: string
}

type Sender = (job: Job<any>) => Promise<unknown>
type Sent = (job: Job<any>) => void

const KEY = 'yearn.outbox'
const senders = new Map<string, Sender>()
const listeners = new Set<() => void>()
const sentListeners = new Set<Sent>()
let jobs: Job[] = load()
let running: Promise<void> | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function load(): Job[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function commit(next: Job[]) {
  jobs = next
  try {
    localStorage.setItem(KEY, JSON.stringify(jobs))
  } catch {
    // Storage is full or blocked. The jobs still live in memory and will be sent while the app stays open.
  }
  listeners.forEach((l) => l())
}

const patch = (id: string, change: Partial<Job>) => commit(jobs.map((j) => (j.id === id ? { ...j, ...change } : j)))

/** Teach the outbox how to send one kind of job. Call it once, at module level. */
export function registerSender<T>(kind: string, sender: (job: Job<T>) => Promise<unknown>) {
  senders.set(kind, sender)
}

export function onSent(listener: Sent) {
  sentListeners.add(listener)
  return () => void sentListeners.delete(listener)
}

/** Add a job and start sending. `replaces` drops an older unsent job, such as an earlier draft of the same answer. */
export function enqueue<T>(job: Omit<Job<T>, 'attempts' | 'createdAt'> & { createdAt?: string }, replaces?: (j: Job) => boolean) {
  const full: Job<T> = { createdAt: new Date().toISOString(), ...job, attempts: 0 }
  commit([...jobs.filter((j) => j.id !== full.id && !replaces?.(j)), full])
  void flush()
  return full
}

export const discard = (id: string) => commit(jobs.filter((j) => j.id !== id))
export function retry(id: string) {
  patch(id, { error: undefined, attempts: 0 })
  void flush()
}

export function flush(): Promise<void> {
  running ??= run().finally(() => (running = null))
  return running
}

async function run() {
  clearTimeout(timer)
  const skipped = new Set<string>()
  for (;;) {
    // In order, so a message never overtakes the answer that unlocks it.
    const job = jobs.find((j) => !j.error && !skipped.has(j.id) && senders.has(j.kind))
    if (!job) return
    try {
      await senders.get(job.kind)!(job)
      commit(jobs.filter((j) => j !== job && !(j.id === job.id && j.createdAt === job.createdAt)))
      sentListeners.forEach((l) => l(job))
    } catch (cause) {
      const error = toYearnError(cause)
      if (!error.temporary) {
        patch(job.id, { error: error.message })
        continue
      }
      const attempts = job.attempts + 1
      patch(job.id, { attempts })
      // Everything behind it would hit the same problem. Back off, up to a minute.
      timer = setTimeout(() => void flush(), Math.min(60_000, 1000 * 2 ** Math.min(attempts, 6)))
      return
    }
  }
}

/** Forget unsent work that belongs to someone else, or to a couple that has ended. */
export function keepOnly(userId: string, coupleId: string | null) {
  if (jobs.some((j) => j.userId !== userId || j.coupleId !== coupleId)) {
    commit(jobs.filter((j) => j.userId === userId && j.coupleId === coupleId))
  }
}
export function clearOutbox() {
  clearTimeout(timer)
  commit([])
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const getJobs = () => jobs
export const useOutbox = () => useSyncExternalStore(subscribe, getJobs)

if (typeof window !== 'undefined') {
  addEventListener('online', () => void flush())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void flush())
}
