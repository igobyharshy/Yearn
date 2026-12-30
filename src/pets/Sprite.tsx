import { type CSSProperties, useLayoutEffect, useRef } from 'react'
import { type PetKind, petPixels, type Pixel, SIZE } from './sprites'
import styles from './pets.module.css'

export function paint(g: CanvasRenderingContext2D, pixels: readonly Pixel[]) {
  for (const [x, y, color] of pixels) { g.fillStyle = color; g.fillRect(x, y, 1, 1) }
}

const drawn = new Map<string, HTMLCanvasElement>()
/** A finished pet to copy from, drawn once. */
export function sprite(kind: PetKind, type: string, asleep = false): HTMLCanvasElement {
  const key = `${kind}/${type}/${asleep}`
  let canvas = drawn.get(key)
  if (!canvas) {
    canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
    paint(canvas.getContext('2d')!, petPixels(kind, type, asleep))
    drawn.set(key, canvas)
  }
  return canvas
}

/** One pet, still. Decoration: say its name or its type next to it. */
export function Sprite({ kind, type, size, style }: { kind: PetKind; type: string; size: number; style?: CSSProperties }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const g = canvas.current!.getContext('2d')!
    g.clearRect(0, 0, SIZE, SIZE)
    g.drawImage(sprite(kind, type), 0, 0)
  }, [kind, type])
  return <canvas ref={canvas} width={SIZE} height={SIZE} className={styles.sprite} style={{ width: size, ...style }} aria-hidden />
}
