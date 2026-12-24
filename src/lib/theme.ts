import { StatusBar, Style } from '@capacitor/status-bar'
import { useSyncExternalStore } from 'react'
import { isNative } from './platform'

export type Theme = 'light' | 'dark' | 'system'
const KEY = 'yearn.theme'
const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
const listeners = new Set<() => void>()

const read = (): Theme => (localStorage.getItem(KEY) as Theme | null) ?? 'system'

function apply() {
  const isDark = read() === 'dark' || (read() === 'system' && !!dark?.matches)
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  const bar = getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-surface').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar)
  if (isNative) void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light })
}
dark?.addEventListener('change', apply)

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  apply()
  listeners.forEach((l) => l())
}
export const useTheme = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, read)
export const startTheme = apply
