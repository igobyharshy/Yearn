import { type FruitLook, fruitOf } from '@/design/fruits'
import type { Pack } from '@/lib/explore'
import { useSpace } from '@/lib/space'
import { FruitDrawing } from '@/ui/Fruit'
import styles from './explore.module.css'

/** A steady number from an id, so a pack always looks the same. */
const seed = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

type Place = [x: number, y: number, scale: number]
/** Where my fruit stands, then my partner's. Each pack has its own picture, and across a list neither person is always the big one. */
const PLACES: Record<string, [mine: Place, theirs: Place]> = {
  'pack-this-or-that': [[26, 50, 0.46], [74, 50, 0.46]],
  'pack-most-likely': [[24, 76, 0.72], [78, 26, 0.72]],
  'pack-most-likely-home': [[50, 92, 0.78], [50, 8, 0.78]],
  'pack-most-likely-future': [[22, 78, 0.32], [68, 36, 0.86]],
  'pack-home-habits': [[34, 62, 0.86], [80, 20, 0.32]],
  'pack-travel-pair': [[30, 32, 0.44], [70, 68, 0.44]],
  'pack-big-decision': [[36, 50, 0.6], [64, 50, 0.6]],
  'pack-desire': [[43, 50, 0.76], [57, 50, 0.76]],
  'pack-gratitude': [[50, 64, 0.62], [50, 36, 0.62]],
  'pack-long-distance': [[22, 74, 0.36], [78, 26, 0.36]],
  'pack-money-first-talk': [[38, 38, 0.6], [62, 62, 0.6]],
  'pack-new-us': [[38, 58, 0.66], [66, 40, 0.5]],
  'pack-slow-evening': [[32, 86, 0.84], [72, 90, 0.72]],
}
const PLACE: Record<Pack['kind'], [mine: Place, theirs: Place]> = {
  game: [[24, 76, 0.6], [76, 24, 0.6]], conversation: [[38, 46, 0.6], [64, 56, 0.6]], quiz: [[30, 50, 0.4], [70, 50, 0.4]], journey: [[20, 82, 0.34], [82, 20, 0.44]],
}
/** A quiz sets your answers beside each other: the same small fruits, laid out in a different pattern for each. */
const PATTERNS: Record<string, string> = {
  'pack-care-quiz': 'my/ym', 'pack-conflict-quiz': 'mmm/yyy', 'pack-friends-quiz': '.y./m.m/.y.', 'pack-how-we-talk': 'm.y/.m./y.m',
}

/**
 * A picture for a pack, made from the couple's own two fruits. How they stand says what kind of thing it is: apart for
 * a game, side by side many times over for a quiz, leaning together for a conversation, on a path for a journey.
 */
export function PackArt({ pack, size }: { pack: Pick<Pack, 'id' | 'kind'>; size?: number }) {
  const { me, partner } = useSpace()
  const mine = fruitOf(me)
  const theirs = partner && fruitOf(partner)
  const n = seed(pack.id)
  const turn = 4 + (n % 9) // a tilt, never so far that a face lies on its side
  const flip = n % 2 ? -1 : 1
  const at = ([x, y, s]: Place, r = 0) => `translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -50)`
  const [m, y] = PLACES[pack.id] ?? PLACE[pack.kind]
  const rows = (PATTERNS[pack.id] ?? 'my/ym').split('/')
  const step = 92 / Math.max(rows.length, rows[0]!.length)
  // The picture is framed around the two fruits, so they are whole and as large as the place for them allows.
  const flipped = pack.kind === 'journey' && flip < 0
  const [mineAt, theirsAt]: [Place, Place] = flipped ? [[100 - m[0], m[1], m[2]], [100 - y[0], y[1], y[2]]] : [m, y]
  const edge = (i: 0 | 1, side: -1 | 1) => [mineAt, theirsAt].map((p) => p[i] + side * 49 * p[2])
  const left = Math.min(...edge(0, -1)), top = Math.min(...edge(1, -1))
  const wide = Math.max(...edge(0, 1)) - left, high = Math.max(...edge(1, 1)) - top
  return (
    <svg viewBox={pack.kind === 'quiz' ? '0 0 100 100' : `${left} ${top} ${wide} ${high}`} width={size} height={size} className={styles.art} aria-hidden>
      {pack.kind === 'quiz' && rows.flatMap((row, r) => [...row].map((who, c) => who !== '.' && (
        <g key={`${r}${c}`} transform={at([50 + (c - (row.length - 1) / 2) * step, 50 + (r - (rows.length - 1) / 2) * step, (step / 100) * 0.84], who === 'm' ? -turn : turn)}><Drawn look={who === 'm' ? mine : theirs} plain={row.length > 2} /></g>
      )))}
      {pack.kind === 'journey' && <path d={`M${flip > 0 ? 14 : 86} 84 C 50 92, 50 12, ${flip > 0 ? 86 : 14} 18`} className={styles.artPath} />}
      {pack.id === 'pack-long-distance' && <path d="M34 62 L66 38" className={styles.artPath} />}
      {pack.kind !== 'quiz' && <>
        <g transform={at(mineAt, -turn)}><Drawn look={mine} /></g>
        <g transform={at(theirsAt, turn)}><Drawn look={theirs} /></g>
      </>}
    </svg>
  )
}

/** A fruit, or the outline of a partner who is still to come. */
const Drawn = ({ look, plain }: { look: FruitLook | null; plain?: boolean }) => (look ? <FruitDrawing look={look} plain={plain} /> : <circle cx="50" cy="56" r="38" className={styles.artGone} />)
