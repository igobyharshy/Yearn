import { useEffect, useSyncExternalStore } from 'react'

/** Something the command palette can do. `keys` is a shortcut such as `alt+1`, `mod+k` or `n`. */
export interface Command { id: string; label: string; about?: string; keys?: string; run: () => void }

let registered: Command[] = []
const listeners = new Set<() => void>()
const publish = (next: Command[]) => { registered = next; listeners.forEach((l) => l()) }

export const useRegisteredCommands = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, () => registered)

/** Offer commands while a screen is open. Keep `commands` stable with useMemo. */
export function useCommands(commands: Command[]) {
  useEffect(() => {
    publish([...registered, ...commands])
    return () => publish(registered.filter((c) => !commands.includes(c)))
  }, [commands])
}

function matches(e: KeyboardEvent, keys: string) {
  const parts = keys.split('+')
  const key = parts.at(-1)!
  const mod = e.metaKey || e.ctrlKey
  const digit = /^\d$/.test(key) ? e.code === `Digit${key}` : e.key.toLowerCase() === key
  return digit && mod === parts.includes('mod') && e.altKey === parts.includes('alt')
}

export function useShortcuts() {
  const commands = useRegisteredCommands()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      const hit = commands.findLast((c) => c.keys && matches(e, c.keys))
      if (!hit || (typing && !/mod|alt/.test(hit.keys!))) return
      if (document.querySelector('[role="dialog"]') && !hit.keys!.includes('mod')) return
      e.preventDefault()
      hit.run()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [commands])
}
