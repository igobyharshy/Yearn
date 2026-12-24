import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useSyncExternalStore } from 'react'
import { springs } from '@/design/motion'
import { Button } from './Button'
import styles from './Snack.module.css'

interface Snack { id: number; text: string; action?: { label: string; run: () => void } }
let current: Snack | null = null
let nextId = 1
const listeners = new Set<() => void>()
const set = (s: Snack | null) => { current = s; listeners.forEach((l) => l()) }

/** Brief word about something that just happened. Offer Undo whenever it can be undone. */
export const snack = (text: string, action?: Snack['action']) => set({ id: nextId++, text, action })

export function SnackHost() {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l) }, () => current)
  useEffect(() => {
    if (!s) return
    const t = setTimeout(() => current?.id === s.id && set(null), s.action ? 8000 : 4500)
    return () => clearTimeout(t)
  }, [s])
  return (
    <div className={styles.host} role="status">
      <AnimatePresence mode="popLayout">
        {s && (
          <motion.div key={s.id} className={styles.snack} initial={{ opacity: 0, y: 32, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }} transition={{ default: springs.spatialFast, opacity: springs.effects }}>
            <span>{s.text}</span>
            {s.action && <Button look="text" size="s" className={styles.action} onPress={() => { s.action!.run(); set(null) }}>{s.action.label}</Button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
