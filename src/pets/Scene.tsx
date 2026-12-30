import { useEffect, useRef } from 'react'
import { type Care, type Pet, useNames, wornBy } from '@/lib/pets'
import { useReducedMotion } from '@/lib/platform'
import type { FoodId } from './extras'
import { bedOf, Life, type Mode } from './life'
import { type HomeId, paintHome, paintTank, SCENE, type Tank } from './scenes'
import { play, wakeSounds } from './sounds'
import styles from './pets.module.css'

/** Something one of you has just asked of a pet: care, or an activity by its id. */
export interface Moment { id: string; how: Care | 'call' | 'sleep' | 'play'; at: number; food?: FoodId; activity?: string }

const seconds = () => performance.now() / 1000
/** Pixels look best at about fifteen pictures a second. */
const FRAME_MS = 62

function start(life: Life, { how, food, activity }: Moment) {
  const now = seconds()
  if (how === 'pet') life.love(now)
  else if (how === 'feed') life.feed(now, food)
  else if (how === 'clean') life.wash(now)
  else if (how === 'sleep') life.sleep(now)
  else if (how === 'play') life.play(activity!, now)
  else life.call(now)
}

type Props = { pets: Pet[]; moment: Moment | null; chosen?: string; onPick?: (id: string) => void; onPet?: () => void; onMode?: (id: string, mode: Mode) => void } & ({ home: HomeId; tank?: never } | { tank: Tank; home?: never })

/**
 * The home, or the tank, with everyone in it, going about their day. Tap one to choose it, tap the one you chose to pet
 * it, and tap anywhere else to send it there. All of that is only on this screen: what is kept goes through `useCare`.
 */
export function Scene(props: Props) {
  const { pets, home, tank, moment } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const lives = useRef(new Map<string, Life>())
  const latest = useRef(props)
  const done = useRef<Moment | null>(null)
  const still = useReducedMotion()
  const names = useNames(pets)

  useEffect(() => { latest.current = props })
  useEffect(() => {
    const all = lives.current
    for (const id of all.keys()) if (!pets.some((p) => p.id === id)) all.delete(id)
    pets.forEach((p, i) => {
      let life = all.get(p.id)
      if (!life) all.set(p.id, (life = new Life(p.kind, p.type, SCENE.width / 2 + (i - (pets.length - 1) / 2) * Math.min(31, 124 / pets.length), seconds(), play, (mode) => latest.current.onMode?.(p.id, mode))))
      Object.assign(life, { type: p.type, worn: wornBy(p), still, crowd: pets.length, bed: bedOf(i, pets.length) })
    })
    const life = moment && all.get(moment.id)
    // The same moment comes by again whenever anything else changes.
    if (life && done.current !== moment) { done.current = moment; start(life, moment) }
  }, [pets, moment, still])

  useEffect(() => {
    const g = canvas.current!.getContext('2d')!
    g.imageSmoothingEnabled = false
    const draw = () => {
      const now = seconds(), all = [...lives.current.values()], tick = still ? 0 : Math.floor(now / 0.26)
      for (const life of all) life.step(now)
      const star = all.find((l) => l.activity)
      if (tank) paintTank(g, tank, tick)
      else paintHome(g, home, tick)
      // Out for a walk there is only the one who went. At home the others watch, if there is room for them.
      const others = star && (star.activity!.outside || all.length > 3) ? [] : all.filter((l) => l !== star)
      for (const life of others.sort((a, b) => b.bed.back - a.bed.back || Number(b.resting) - Number(a.resting))) life.draw(g, now, all.length < 3)
      star?.draw(g, now, false)
    }
    draw()
    let shown = 0, frame = 0, seen = true
    const loop = (ms: number) => {
      if (seen && ms - shown > FRAME_MS) { shown = ms; draw() }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    // A place that is hidden or scrolled away does nothing, and is not heard either.
    const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting })
    watch.observe(canvas.current!)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [home, tank, still])

  const place = tank ? 'in the tank' : 'at home'
  return (
    // Tapping the picture is an extra. The list and the buttons under it do the same, and work with a keyboard.
    <canvas ref={canvas} width={SCENE.width} height={SCENE.height} className={styles.scene} role="img" aria-label={pets.length ? `${names} ${place}` : `Nobody ${place} yet`}
      onClick={(e) => {
        wakeSounds()
        const { chosen, onPick, onPet } = latest.current
        const box = e.currentTarget.getBoundingClientRect()
        const [x, y] = [((e.clientX - box.x) / box.width) * SCENE.width, ((e.clientY - box.y) / box.height) * SCENE.height]
        const near = pets.filter((p) => lives.current.get(p.id)!.hit(x, y))
        const hit = near.find((p) => p.id === chosen) ?? near.at(-1)
        if (!hit) { if (chosen) lives.current.get(chosen)?.goto(x, y, seconds()) }
        else if (hit.id === chosen && onPet) onPet()
        else { onPick?.(hit.id); lives.current.get(hit.id)!.call(seconds()) }
      }} />
  )
}
