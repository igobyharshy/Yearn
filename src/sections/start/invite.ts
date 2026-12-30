import { SITE_URL } from '@/lib/config'
import { isDesktopApp, isNative } from '@/lib/platform'

/** An invite opened before there was an account waits here until there is one. */
const KEY = 'yearn.invite'
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
export const prettyCode = (s: string) => (s.length > 4 ? `${s.slice(0, 4)} ${s.slice(4)}` : s)
export const pendingInvite = {
  get: () => localStorage.getItem(KEY),
  set: (code: string) => localStorage.setItem(KEY, cleanCode(code)),
  clear: () => localStorage.removeItem(KEY),
}
export const inviteLink = (code: string) => `${isNative || isDesktopApp ? SITE_URL : location.origin}/join/${code}`
