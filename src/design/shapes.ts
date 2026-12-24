/**
 * Yearn's shapes. Every shape is a radius for each angle, sampled at the same angles, so any shape can morph
 * into any other by moving each point along its own ray. Nothing twists and nothing tears.
 */
export const SHAPES = ['clover', 'cookie', 'sunny', 'flower', 'pebble', 'gem', 'burst', 'heart'] as const
export type ShapeName = (typeof SHAPES)[number] | 'circle'

export const SHAPE_LABELS: Record<(typeof SHAPES)[number], string> = {
  clover: 'Clover', cookie: 'Cookie', sunny: 'Sun', flower: 'Flower',
  pebble: 'Pebble', gem: 'Gem', burst: 'Burst', heart: 'Heart',
}

const POINTS = 144
const TAU = Math.PI * 2

const wave = (petals: number, depth: number, turn = 0) => (a: number) => 1 - depth + depth * Math.cos(petals * (a + turn))

/** A regular polygon with softened corners. */
const polygon = (sides: number, soft: number, turn = 0) => (a: number) => {
  const step = TAU / sides
  const local = ((((a + turn) % step) + step) % step) - step / 2
  const sharp = Math.cos(step / 2) / Math.cos(local)
  return sharp * (1 - soft) + soft * 0.93
}

/** The classic heart curve, read back as a radius for each angle around its middle. */
const heart = (() => {
  const curve = Array.from({ length: 2000 }, (_, i) => {
    const t = (i / 2000) * TAU
    const x = 16 * Math.sin(t) ** 3
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.5
    return { a: (Math.atan2(x, y) + TAU) % TAU, r: Math.hypot(x, y) / 17.2 }
  }).sort((p, q) => p.a - q.a)
  return (a: number) => (curve.find((p) => p.a >= a) ?? curve[0]!).r
})()

/** Four round leaves. The `0.2` rounds off the place where two of them meet. */
const leaves = (a: number) => {
  const soft = (c: number) => Math.hypot(c, 0.2) - 0.2
  return 0.69 + 0.28 * (soft(Math.cos(2 * a)) / soft(1)) ** 0.74
}

const RADIUS: Record<ShapeName, (a: number) => number> = {
  circle: () => 0.94,
  clover: leaves,
  cookie: wave(9, 0.05),
  sunny: wave(8, 0.085),
  flower: wave(6, 0.12),
  pebble: (a) => 0.93 + 0.055 * Math.cos(2 * a + 0.6) + 0.03 * Math.cos(3 * a),
  gem: polygon(6, 0.3, Math.PI / 6),
  burst: wave(12, 0.1),
  heart,
}

const cache = new Map<ShapeName, number[]>()
export function radii(shape: ShapeName): number[] {
  let r = cache.get(shape)
  if (!r) {
    r = Array.from({ length: POINTS }, (_, i) => RADIUS[shape]((i / POINTS) * TAU))
    cache.set(shape, r)
  }
  return r
}

/** Blends two shapes. `t` may go past 0..1, which is how a spring overshoots. */
export function morph(from: number[], to: number[], t: number): number[] {
  return from.map((r, i) => r + (to[i]! - r) * t)
}

/** An SVG path in a 100 × 100 box. Every point bends the line towards itself, so there are no straight pieces to see. */
export function toPath(r: number[], scale = 50): string {
  const at = (i: number): [number, number] => {
    const n = (i + r.length) % r.length
    const a = (n / r.length) * TAU
    return [50 + Math.sin(a) * r[n]! * scale, 50 - Math.cos(a) * r[n]! * scale]
  }
  const between = (i: number) => {
    const [ax, ay] = at(i)
    const [bx, by] = at(i + 1)
    return `${((ax + bx) / 2).toFixed(2)} ${((ay + by) / 2).toFixed(2)}`
  }
  let d = `M${between(-1)}`
  for (let i = 0; i < r.length; i++) {
    const [x, y] = at(i)
    d += `Q${x.toFixed(2)} ${y.toFixed(2)} ${between(i)}`
  }
  return `${d}Z`
}

export const shapePath = (shape: ShapeName) => toPath(radii(shape))
