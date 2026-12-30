import { useEffect, useRef } from 'react'
import { type Care, type Pet, useNames } from '@/lib/pets'
import { useReducedMotion } from '@/lib/platform'
import { paintRoom, paintTank, SCENE } from './scenes'
import { SIZE } from './sprites'
import { sprite } from './Sprite'
import styles from './pets.module.css'

/** Something nice that has just happened to a pet. */
export interface Moment { id: string; how: Care; at: number }
export const MOMENT_MS = 1600

/** Where a pet is, from its place in the row. Many pets stand closer together. */
function spot(i: number, n: number, water: boolean, tick: number) {
  const x = SCENE.width / 2 + (i - (n - 1) / 2) * Math.min(water ? 33 : 31, 136 / n) - SIZE / 2
  if (water) return { x: Math.round(x + Math.sin((tick + i * 5) / 6) * 3), y: (i % 2 ? 42 : 22) + Math.round(Math.sin((tick + i * 3) / 3) * 3) }
  return { x: Math.round(x), y: 59 - ((tick + i * 2) % 6 < 2 ? 1 : 0) + (i % 2 ? 2 : 0) }
}

const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..']
const BOWL = ['..##.##..', '.#######.', 'ooooooooo', '.ooooooo.', '..ooooo..']
const BUBBLE = ['.##.', '#o.#', '#..#', '.##.']
function drawing(g: CanvasRenderingContext2D, rows: string[], x: number, y: number, a: string, b: string) {
  rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { g.fillStyle = c === '#' ? a : b; g.fillRect(x + i, y + j, 1, 1) } }))
}
function celebrate(g: CanvasRenderingContext2D, how: Care, x: number, y: number, step: number) {
  if (how === 'pet') { drawing(g, HEART, x + 3, y - 5 - step, '#ee5f82', ''); drawing(g, HEART, x + 19, y - 1 - step * 2, '#f58fae', '') }
  if (how === 'feed') drawing(g, BOWL, x + 9, y + 23, '#b9743f', '#7a9fe0')
  if (how === 'clean') [[-1, 18], [22, 12], [4, 4], [20, 24], [12, 0]].forEach(([dx, dy], i) => drawing(g, BUBBLE, x + dx!, y + dy! - ((step + i) % 3), '#8ccbee', '#ffffff'))
}

/** The room, or the tank, with everyone in it. They breathe and swim, unless reduced motion is on. Tap one to choose it. */
export function Scene({ pets, water, moment, onPick }: { pets: Pet[]; water: boolean; moment: Moment | null; onPick?: (id: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  const names = useNames(pets)
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!
    let tick = 0
    const draw = () => {
      if (water) paintTank(g, tick)
      else paintRoom(g)
      const now = moment && Date.now() - moment.at < MOMENT_MS ? moment : null
      const step = now && !still ? Math.floor((Date.now() - now.at) / 260) : 1
      pets.forEach((p, i) => {
        const { x, y } = spot(i, pets.length, water, tick)
        const mine = now?.id === p.id
        const hop = mine && !still && step % 2 ? 3 : 0
        if (!water) { g.globalAlpha = 0.18; g.fillStyle = '#5a2030'; g.fillRect(x + 5, 86, 18, 2); g.globalAlpha = 1 }
        g.drawImage(sprite(p.kind, p.type, mine), x, y - hop)
        if (mine) celebrate(g, now.how, x, y, step)
      })
    }
    draw()
    if (still) {
      const timer = moment ? setTimeout(draw, MOMENT_MS + 20) : undefined
      return () => clearTimeout(timer)
    }
    const timer = setInterval(() => { if (!document.hidden) { tick++; draw() } }, 260)
    return () => clearInterval(timer)
  }, [pets, water, moment, still])
  const place = water ? 'in the tank' : 'at home'
  return (
    // Choosing by tapping the picture is an extra. The list under it does the same, and works with a keyboard.
    <canvas ref={canvas} width={SCENE.width} height={SCENE.height} className={styles.scene} role="img" aria-label={pets.length ? `${names} ${place}` : `Nobody ${place} yet`}
      onClick={onPick && ((e) => {
        const box = e.currentTarget.getBoundingClientRect()
        const [x, y] = [((e.clientX - box.x) / box.width) * SCENE.width, ((e.clientY - box.y) / box.height) * SCENE.height]
        // The one in front is drawn last.
        const hit = pets.findLast((_, i) => { const s = spot(i, pets.length, water, 0); return x > s.x && x < s.x + SIZE && y > s.y - 4 && y < s.y + SIZE + 4 })
        if (hit) onPick(hit.id)
      })} />
  )
}
