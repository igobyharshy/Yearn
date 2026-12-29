import { Capacitor, type PluginListenerHandle, registerPlugin } from '@capacitor/core'
import { useSyncExternalStore } from 'react'

/**
 * Updates from inside the Android app. The phone's side (AppUpdate.java) looks for a newer version, downloads it and
 * hands it to Android. This file knows what it is doing, and says it in words.
 */
export interface UpdateView {
  state: 'idle' | 'checking' | 'downloading' | 'installing' | 'failed'
  /** The version that is running. */
  version: string
  /** Only there when it is newer than the one that is running. */
  latest?: { version: string; size: number }
  /** Bytes so far, while downloading. */
  done?: number
  problem?: 'check' | 'download' | 'install' | 'space'
  /** Android lets Yearn install updates. Its person allows that once, in Android's settings. */
  allowed: boolean
}

export interface UpdateBridge {
  view(): Promise<UpdateView>
  check(): Promise<void>
  install(): Promise<void>
  /** Opens Android's settings. The update carries on by itself afterwards. */
  allow(): Promise<void>
  cancel(): Promise<void>
  addListener(event: 'change', heard: (view: UpdateView) => void): Promise<PluginListenerHandle>
}

/** The browser tests put a stand-in here, because a browser has nothing to update. */
const standIn = import.meta.env.DEV ? (globalThis as { yearnUpdate?: UpdateBridge }).yearnUpdate : undefined

export const hasUpdates = !!standIn || (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Update'))
export const update: UpdateBridge = standIn ?? registerPlugin<UpdateBridge>('Update')

let current: UpdateView | null = null
const listeners = new Set<() => void>()
const heard = (view: UpdateView) => { current = view; listeners.forEach((l) => l()) }

if (hasUpdates) {
  void update.addListener('change', heard)
  void update.view().then(heard)
}

/** Null until the phone has said something, and always in a browser. */
export const useUpdate = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, () => current)

const megabytes = (bytes: number) => (bytes / 1e6).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const PROBLEMS = {
  check: ['Could not look for updates', 'Check your connection.'],
  download: ['The download stopped', 'Check your connection.'],
  install: ['Android could not install the update', 'Nothing has changed. You can try again.'],
  space: ['Not enough space on this phone', 'Free some up, then try again.'],
} as const

/** What is going on: a line, and a quieter one below it. */
export function updateWords({ state, version, latest, done = 0, problem }: UpdateView): readonly [string, string] {
  if (state === 'failed') return PROBLEMS[problem ?? 'install']
  if (latest && state === 'downloading') return [`Downloading Yearn ${latest.version}`, `${megabytes(done)} of ${megabytes(latest.size)} MB`]
  if (latest && state === 'installing') return [`Installing Yearn ${latest.version}`, 'Yearn closes when it is done. Then open it again.']
  if (latest) return [`Yearn ${latest.version} is ready`, `${megabytes(latest.size)} MB. Everything in Yearn stays as it is.`]
  if (state === 'checking') return [`Yearn ${version}`, 'Looking for updates']
  return [`Yearn ${version}`, 'This is the newest version.']
}
