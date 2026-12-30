import { useLayoutEffect, useRef } from 'react'
import { type FoodId, foodPixels, foodSize, type OutfitId, outfitPixels, OUTFITS, WEAR_SPOTS, type WearSpot } from './extras'
import { type PetKind, petPixels, type Pixel, SIZE } from './sprites'
import styles from './pets.module.css'

export function paint(g: CanvasRenderingContext2D, pixels: readonly Pixel[]) {
  for (const [x, y, color] of pixels) { g.fillStyle = color; g.fillRect(x, y, 1, 1) }
}

/** What a pet has on, as ids without their spot: `{ head: 'crown' }`. */
export type Worn = Partial<Record<WearSpot, string | null>>
/** Rows above a pet, for hats. */
export const HAT = 6

const drawn = new Map<string, HTMLCanvasElement>()
/** A finished pet to copy from, drawn once. It starts `HAT` rows above the pet. */
export function sprite(kind: PetKind, type: string, worn: Worn = {}, asleep = false): HTMLCanvasElement {
  const on = WEAR_SPOTS.map((s) => worn[s]).filter((id): id is OutfitId => !!id && id in OUTFITS)
  const key = `${kind}/${type}/${on.join()}/${asleep}`
  let canvas = drawn.get(key)
  if (!canvas) {
    canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE + HAT })
    const g = canvas.getContext('2d')!
    g.translate(0, HAT)
    paint(g, petPixels(kind, type, asleep))
    for (const id of on) paint(g, outfitPixels(id, kind))
    drawn.set(key, canvas)
  }
  return canvas
}

/** One pet, still. Decoration: say its name or its type next to it. A hat reaches a little above its box. */
export function Sprite({ kind, type, worn, size }: { kind: PetKind; type: string; worn?: Worn; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const g = canvas.current!.getContext('2d')!
    g.clearRect(0, 0, SIZE, SIZE + HAT)
    g.drawImage(sprite(kind, type, worn), 0, 0)
  }, [kind, type, worn])
  return <canvas ref={canvas} width={SIZE} height={SIZE + HAT} className={styles.sprite} style={{ width: size, marginTop: (-size * HAT) / SIZE }} aria-hidden />
}

/** A special food. */
export function FoodPicture({ id, size }: { id: FoodId; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const { width, height } = foodSize(id)
    const g = canvas.current!.getContext('2d')!
    g.clearRect(0, 0, FOOD, FOOD)
    g.save(); g.translate(Math.floor((FOOD - width) / 2), FOOD - height); paint(g, foodPixels(id)); g.restore()
  }, [id])
  return <canvas ref={canvas} width={FOOD} height={FOOD} className={styles.sprite} style={{ width: size }} aria-hidden />
}
const FOOD = 16
