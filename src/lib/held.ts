import { useCallback, useState } from 'react'

/** Things you have just ticked. They stay where they were for a moment, so you see it happen before the list closes up. */
export function useHeld(ms = 750) {
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set())
  const hold = useCallback((id: string) => {
    setHeld((s) => new Set(s).add(id))
    setTimeout(() => setHeld((s) => new Set([...s].filter((x) => x !== id))), ms)
  }, [ms])
  return [held, hold] as const
}
