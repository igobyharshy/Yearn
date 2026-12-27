import { StatusBar, Style } from '@capacitor/status-bar'
import { useSyncExternalStore } from 'react'
import { type Accent, ACCENTS, DEFAULT_ACCENT } from '@/design/accents'
import { isNative } from './platform'

/** How Yearn looks on this device. `public/theme.js` reads the same three keys before the first paint. */
export type Theme = 'light' | 'dark' | 'system'
export type LookStyle = 'playful' | 'standard'
export interface Look { theme: Theme; style: LookStyle; accent: Accent }

const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
const listeners = new Set<() => void>()

function read(): Look {
  const accent = localStorage.getItem('yearn.accent')
  return {
    theme: (localStorage.getItem('yearn.theme') as Theme | null) ?? 'system',
    style: localStorage.getItem('yearn.style') === 'standard' ? 'standard' : 'playful',
    accent: ACCENTS.find((a) => a.id === accent)?.id ?? DEFAULT_ACCENT,
  }
}
let look = read()

function apply() {
  const isDark = look.theme === 'dark' || (look.theme === 'system' && !!dark?.matches)
  const root = document.documentElement
  Object.assign(root.dataset, { theme: isDark ? 'dark' : 'light', style: look.style, accent: look.accent })
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--wall').trim())
  if (isNative) void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light })
}
dark?.addEventListener('change', apply)

export function setLook(change: Partial<Look>) {
  look = { ...look, ...change }
  for (const [key, value] of Object.entries(change)) localStorage.setItem(`yearn.${key}`, value)
  apply()
  listeners.forEach((l) => l())
}
export const useLook = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, () => look)
export const startTheme = apply
