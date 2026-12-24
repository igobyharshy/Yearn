import { radii, type ShapeName, toPath } from '@/design/shapes'
import type { Pack } from '@/lib/explore'
import { useSpace } from '@/lib/space'
import styles from './explore.module.css'

/** A steady number from an id, so a pack always looks the same. */
const seed = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

type Place = [x: number, y: number, scale: number]
/** Ways for two shapes to face each other: corner to corner, side by side, big and small, peeking in. */
const GAMES: [Place, Place][] = [
  [[78, 26, 0.72], [24, 76, 0.72]],
  [[74, 50, 0.46], [26, 50, 0.46]],
  [[66, 34, 0.9], [22, 80, 0.34]],
  [[50, 4, 0.7], [50, 96, 0.7]],
  [[88, 58, 0.8], [30, 32, 0.42]],
]

/**
 * A picture for a pack, made from the couple's own two shapes. How they stand says what kind of thing it is: apart for
 * a game, one inside the other for a quiz, leaning together for a conversation, on a path for a journey.
 */
export function PackArt({ pack, size }: { pack: Pick<Pack, 'id' | 'kind'>; size?: number }) {
  const { me, partner } = useSpace()
  const mine = toPath(radii(me.shape as ShapeName))
  const theirs = toPath(radii((partner?.shape as ShapeName) ?? 'circle'))
  const n = seed(pack.id)
  const turn = n % 60
  const flip = n % 2 ? -1 : 1
  const game = GAMES[(n >>> 3) % GAMES.length]!
  const at = (x: number, y: number, s: number, r = 0) => `translate(${50 + (x - 50) * flip} ${y}) rotate(${r}) scale(${s}) translate(-50 -50)`
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={styles.art} aria-hidden>
      {pack.kind === 'game' && <>
        <path d={theirs} className={styles.artThem} transform={at(...game[0], turn)} />
        <path d={mine} className={styles.artYou} transform={at(...game[1], -turn)} />
      </>}
      {pack.kind === 'quiz' && <>
        <path d={theirs} className={styles.artThemSoft} transform={at(50, 50, 1.16, turn)} />
        <path d={mine} className={styles.artYou} transform={at(50, 50, 0.52, -turn)} />
      </>}
      {pack.kind === 'conversation' && <>
        <path d={theirs} className={styles.artThem} transform={at(64, 56, 0.6, turn)} />
        <path d={mine} className={styles.artYouSoft} transform={at(38, 46, 0.6, -turn)} />
      </>}
      {pack.kind === 'journey' && <>
        <path d={`M${flip > 0 ? 14 : 86} 84 C 50 92, 50 12, ${flip > 0 ? 86 : 14} 18`} className={styles.artPath} />
        <path d={mine} className={styles.artYou} transform={at(20, 82, 0.34, turn)} />
        <path d={theirs} className={styles.artThem} transform={at(82, 20, 0.44, -turn)} />
      </>}
    </svg>
  )
}
