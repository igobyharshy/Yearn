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

const RADIUS: Record<ShapeName, (a: number) => number> = {
  circle: () => 0.94,
  clover: (a) => 0.7 + 0.28 * Math.abs(Math.cos(2 * a)) ** 0.62,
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

/** An SVG path in a 100 × 100 box. */
export function toPath(r: number[], scale = 50): string {
  let d = ''
  for (let i = 0; i < r.length; i++) {
    const a = (i / r.length) * TAU
    const x = 50 + Math.sin(a) * r[i]! * scale
    const y = 50 - Math.cos(a) * r[i]! * scale
    d += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return `${d}Z`
}

export const shapePath = (shape: ShapeName) => toPath(radii(shape))
