import { Capacitor } from '@capacitor/core'
import { useSyncExternalStore } from 'react'

export const isNative = Capacitor.isNativePlatform()
export const isDesktopApp = typeof navigator !== 'undefined' && navigator.userAgent.includes('YearnDesktop')
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const modKey = isMac ? '⌘' : 'Ctrl'

/** True while a media query matches. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

export type Frame = 'phone' | 'tablet' | 'desktop'

/**
 * Which app frame to show. A desktop needs room and a precise pointer: a large tablet held in two hands gets the
 * tablet frame, and a small browser window on a PC gets the phone frame.
 */
export function useFrame(): Frame {
  const phone = useMedia('(max-width: 639.98px)')
  const desktop = useMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)')
  return phone ? 'phone' : desktop ? 'desktop' : 'tablet'
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')

export function useOnline(): boolean {
  return useSyncExternalStore(
    (notify) => {
      addEventListener('online', notify)
      addEventListener('offline', notify)
      return () => {
        removeEventListener('online', notify)
        removeEventListener('offline', notify)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}
