import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PushNotifications } from '@capacitor/push-notifications'
import { useEffect, useSyncExternalStore } from 'react'
import { isDesktopApp, isNative } from './platform'
import { must, supabase, toYearnError, YearnError } from './supabase'

/**
 * Notifications, called nudges in the code. The database decides who is told what and when, and the function `nudge`
 * sends it. This file is the device's side: turning them on here, saying that someone is in the app, and opening the
 * right place when one is tapped.
 */

const nothing = { data: true as const }

/** Where the push service reaches this device. It is only kept while notifications are on here. */
const ADDRESS = 'yearn.push'
const address = () => localStorage.getItem(ADDRESS)

/**
 * `blocked` means the person said no, and only they can undo that, in the settings of the browser or phone. `install`
 * is an iPhone or iPad, where a web app has to be on the Home Screen first. `none` cannot get them at all.
 */
export type DeviceState = 'loading' | 'on' | 'off' | 'blocked' | 'install' | 'none'

const isIos = /iPhone|iPad/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

let state: DeviceState = 'loading'
const listeners = new Set<() => void>()
const set = (next: DeviceState) => { state = next; listeners.forEach((l) => l()) }
export const useThisDevice = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, () => state)

async function find(): Promise<DeviceState> {
  if (isNative) {
    // Without the Firebase file in the build, asking Android for an address would crash the app.
    if (!import.meta.env.VITE_ANDROID_PUSH) return 'none'
    const { receive } = await PushNotifications.checkPermissions()
    return receive === 'denied' ? 'blocked' : receive === 'granted' && address() ? 'on' : 'off'
  }
  if (isDesktopApp) return 'none'
  if (!canPush()) return isIos ? 'install' : 'none'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && address() ? 'on' : 'off'
}
const look = async () => set(await find().catch(() => 'none' as const))

const within = <T,>(ms: number, work: Promise<T>) => Promise.race([
  work, new Promise<never>((_, no) => setTimeout(() => no(new YearnError('That took too long. Try again.', 'slow', true)), ms)),
])

// The browser ----------------------------------------------------------------

const bytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function subscribe() {
  const key = must(await supabase.rpc('web_push_key'))
  if (!key) throw new YearnError('Notifications are not ready yet. Try again in a minute.', 'not_ready', true)
  const { pushManager } = await within(10_000, navigator.serviceWorker.ready)
  const options = { userVisibleOnly: true, applicationServerKey: bytes(key) }
  const made = await pushManager.subscribe(options).catch(async (e: Error) => {
    if (e.name !== 'InvalidStateError') throw new YearnError('This browser could not turn notifications on. Try again, or use another browser.', 'no_push')
    await (await pushManager.getSubscription())?.unsubscribe() // made with a key we no longer use
    return pushManager.subscribe(options)
  })
  const { endpoint, keys } = made.toJSON()
  return { p_kind: 'web', p_address: endpoint!, p_key: keys!.p256dh, p_auth: keys!.auth }
}

// Android --------------------------------------------------------------------

/** Android lets people quiet each of these on their own, in the phone's settings. */
const CHANNELS = [
  { id: 'partner', name: 'Your partner', description: 'Answers, plans, check-ins and Repair', importance: 4 as const },
  { id: 'messages', name: 'Messages', description: 'When your partner writes to you', importance: 4 as const },
  { id: 'reminders', name: 'Daily reminder', description: 'Once a day, at a time you choose', importance: 3 as const },
]

async function androidAddress() {
  // `visibility` 0 keeps the words off the lock screen of a phone that hides private notifications.
  await Promise.all(CHANNELS.map((c) => PushNotifications.createChannel({ ...c, visibility: 0, lights: true, vibration: true })))
  const stop: (() => Promise<void>)[] = []
  const token = new Promise<string>((yes, no) => {
    void PushNotifications.addListener('registration', ({ value }) => yes(value)).then((l) => stop.push(l.remove))
    void PushNotifications.addListener('registrationError', () => no(new YearnError('Android could not turn notifications on. Try again when you have a connection.', 'no_push', true))).then((l) => stop.push(l.remove))
  })
  try {
    await PushNotifications.register()
    return { p_kind: 'android', p_address: await within(20_000, token) }
  } finally {
    stop.forEach((s) => void s())
  }
}

// Both -----------------------------------------------------------------------

/** Signing this device up, while that is under way. Letting go waits for it, or a slow answer would bring the device back. */
let signingUp: Promise<unknown> = Promise.resolve()
const track = <T,>(work: Promise<T>) => { signingUp = work.catch(() => {}); return work }

async function register() {
  const device = isNative ? await androidAddress() : await within(30_000, subscribe())
  must({ ...(await supabase.rpc('register_device', device)), ...nothing })
  const before = address()
  localStorage.setItem(ADDRESS, device.p_address)
  if (before && before !== device.p_address) void supabase.rpc('forget_device', { p_address: before }).then(() => {})
}

/** Asks the person first, so call it straight from a press: a browser refuses the question at any other time. */
export async function turnOn(): Promise<DeviceState> {
  try {
    const answer = isNative ? (await PushNotifications.requestPermissions()).receive : await Notification.requestPermission()
    if (answer === 'granted') await track(register())
  } catch (e) {
    throw toYearnError(e)
  } finally {
    await look()
  }
  return state
}

/** Lets go of this device's address, without needing a connection. */
async function letGo() {
  localStorage.removeItem(ADDRESS)
  if (isNative) {
    if (import.meta.env.VITE_ANDROID_PUSH) await PushNotifications.unregister()
  } else if (canPush()) {
    await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe()
  }
}

/** Without a connection the server hears it from the push service, the first time it finds nobody there. */
async function forgetDevice() {
  await within(3000, signingUp).catch(() => {})
  const here = address()
  if (!here) return
  await Promise.allSettled([within(3000, Promise.resolve(supabase.rpc('forget_device', { p_address: here }))), letGo()])
}

export async function turnOff() {
  await forgetDevice()
  await look()
}

/** The last person's nudges must not reach the next one. Called for every way of being signed out. */
export function forgetNudges() {
  void letGo().catch(() => {}).then(look)
}

export async function signOut() {
  await forgetDevice()
  await supabase.auth.signOut({ scope: 'local' })
}

/** After a new password, only the device in your hand is still told anything. */
export const forgetOtherDevices = async () => must({ ...(await supabase.rpc('forget_other_devices', { p_address: address() ?? undefined })), ...nothing })

export const sendTest = async () => must({ ...(await supabase.rpc('test_nudge')), ...nothing })

/** Once each time the app opens: the address may have changed, and a device not seen for months is dropped. */
async function renew() {
  await look()
  if (state === 'on') await register()
  else if (address() && (state === 'off' || state === 'blocked')) await letGo()
}

const IN_USE = 2 * 60_000

/** Tells the server that you are here, so it does not send your phone what you are already looking at. */
export function usePresence(userId: string) {
  useEffect(() => {
    let touched = Date.now()
    const touch = () => { touched = Date.now() }
    const here = () => {
      if (document.visibilityState === 'visible' && Date.now() - touched < IN_USE) void supabase.rpc('i_am_here').then(() => {})
    }
    const back = () => {
      if (document.visibilityState !== 'visible') return
      touch()
      here()
      void look()
      void clearShown()
    }
    here()
    void clearShown()
    void track(renew()).catch(() => {}) // the next time it opens will do
    const beat = setInterval(here, 60_000)
    const signs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
    signs.forEach((s) => addEventListener(s, touch, { passive: true, capture: true }))
    document.addEventListener('visibilitychange', back)
    return () => {
      clearInterval(beat)
      signs.forEach((s) => removeEventListener(s, touch, { capture: true }))
      document.removeEventListener('visibilitychange', back)
    }
  }, [userId])
}

/** Once you are in the app, what is still in the tray has nothing left to say. */
async function clearShown() {
  try {
    if (isNative) {
      if (import.meta.env.VITE_ANDROID_PUSH) await PushNotifications.removeAllDeliveredNotifications()
    } else if (canPush()) {
      const shown = await (await navigator.serviceWorker.getRegistration())?.getNotifications()
      shown?.forEach((n) => n.close())
    }
  } catch { /* they can swipe them away */ }
}

/** A place in this app, and nothing else: what arrives with a nudge is not allowed to lead anywhere outside it. */
export const isPlace = (path: unknown): path is string => typeof path === 'string' && /^\/(?![/\\])/.test(path)

/** Goes to the right screen when a nudge is tapped. */
export function listenForTaps(open: (path: string) => void) {
  const go = (path: unknown) => { if (isPlace(path)) open(path) }
  if (isNative) void PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => go(notification.data?.path))
  else navigator.serviceWorker?.addEventListener('message', ({ data }) => { if (data?.type === 'open') go(data.path) })
}

// What you want to hear about --------------------------------------------------

export const DEFAULTS = {
  answers: true, messages: true, plans: true, checkins: true, repair: true,
  reminder: true, reminder_at: '19:00', quiet: true, quiet_from: '22:00', quiet_to: '08:00',
}
export type NudgeSettings = typeof DEFAULTS

/** Your choices, the same on every device. Someone who never changed anything has the ones above. */
export function useNudgeSettings(userId: string) {
  const client = useQueryClient()
  const key = ['couple', userId, 'nudges']
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<NudgeSettings> => {
      const { data, error } = await supabase.from('nudge_settings').select('*').eq('user_id', userId).maybeSingle()
      if (error) throw toYearnError(error)
      if (!data) return DEFAULTS
      const time = (t: string) => t.slice(0, 5)
      return { ...data, reminder_at: time(data.reminder_at), quiet_from: time(data.quiet_from), quiet_to: time(data.quiet_to) }
    },
  })
  const save = useMutation({
    scope: { id: 'nudges' }, // one after the other, so the last choice wins
    mutationFn: async (v: Partial<NudgeSettings>) => must({ ...(await supabase.from('nudge_settings').upsert({ user_id: userId, ...v })), ...nothing }),
    onMutate: async (v) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData<NudgeSettings>(key)
      client.setQueryData(key, { ...DEFAULTS, ...before, ...v })
      return { before }
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.before),
    onSettled: () => { if (client.isMutating({ mutationKey: key }) <= 1) void client.invalidateQueries({ queryKey: key }) },
    mutationKey: key,
  })
  return { ...query, save }
}
