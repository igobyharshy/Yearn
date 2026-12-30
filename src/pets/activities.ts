import { IN_WATER, LOOKS, type PetKind } from './sprites'
import { sprite, type Worn } from './Sprite'
import { SCENE } from './scenes'
import type { SoundId } from './sounds'

/**
 * What each kind of pet can do, drawn on the same small canvas as its home. An activity is a function of time, so it looks
 * the same on every device and can be looked at anywhere in the middle.
 */
const { width: W, height: H } = SCENE
/** Where feet stand, and the middle of the water. */
export const FLOOR = 86
export const SEA = 48
type G = CanvasRenderingContext2D
export interface Pose { x: number; y: number; flip?: boolean; rot?: number; sx?: number; sy?: number; step?: number; asleep?: boolean; type?: string; shadow?: boolean; clip?: number }
const TAU = Math.PI * 2
export const arc = (p: number, h: number) => (p <= 0 || p >= 1 ? 0 : 4 * h * p * (1 - p))
const mix = (a: number, b: number, p: number) => a + (b - a) * Math.min(1, Math.max(0, p))
export const saw = (t: number, d: number) => (t % d) / d
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v) }

/** What an activity is given each time it is drawn. */
export class Stage {
  constructor(readonly g: G, readonly t: number, private before: number, readonly kind: PetKind, readonly type: string, readonly worn: Worn, private say: (id: SoundId, p?: number) => void) {}
  r = (x: number, y: number, w: number, h: number, c: string) => { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  /** A small picture, one letter for each colour. */
  art(rows: string[], x: number, y: number, colors: Record<string, string>) { rows.forEach((row, j) => [...row].forEach((c, i) => { if (colors[c]) this.r(Math.round(x) + i, Math.round(y) + j, 1, 1, colors[c]) })) }
  /** A round thing without soft edges. */
  disc(cx: number, cy: number, rad: number, c: string, hole = 0) {
    for (let j = Math.floor(-rad); j <= rad; j++) for (let i = Math.floor(-rad); i <= rad; i++) { const d = Math.hypot(i, j); if (d <= rad && d >= hole) this.r(Math.round(cx) + i, Math.round(cy) + j, 1, 1, c) }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string) { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) this.r(mix(x0, x1, i / n), mix(y0, y1, i / n), 1, 1, c) }
  at(when: number, id: SoundId, p?: number) { if (this.before < when && this.t >= when) this.say(id, p) }
  every(d: number, id: SoundId, p?: number, from = 0, to = 1e9) { if (this.t >= from && this.t < to && Math.floor(this.before / d) !== Math.floor(this.t / d)) this.say(id, p) }
  pet({ x, y, flip, rot = 0, sx = 1, sy = 1, step, asleep = false, type = this.type, shadow, clip }: Pose) {
    const { g } = this, water = IN_WATER.has(this.kind)
    if (!water && shadow !== false) { g.globalAlpha = 0.18; const w = Math.max(6, 18 * sx - (FLOOR - y) / 5); this.r(x - w / 2, FLOOR, w, 2, '#5a2030'); g.globalAlpha = 1 }
    const img = sprite(this.kind, type, this.worn, asleep)
    g.save()
    if (clip !== undefined) { g.beginPath(); g.rect(0, 0, W, clip); g.clip() }
    g.translate(Math.round(x), Math.round(y))
    // On land `y` is where the feet are. In water it is the middle.
    if (!water) { g.scale(flip ? -sx : sx, sy); if (rot) { g.translate(0, -13); g.rotate(rot); g.translate(0, 13) } g.translate(-14, -32) }
    else { g.rotate(rot); g.scale(flip ? -sx : sx, sy); g.translate(-14, -20) }
    if (step === undefined || water) g.drawImage(img, 0, 0)
    else {
      const odd = Math.floor(step) % 2, up = Math.floor(step * 2) % 2
      g.drawImage(img, 0, 0, 28, 28, 0, -up, 28, 28)
      g.drawImage(img, 0, 28, 14, 6, 0, 28 - (odd ? 2 : 0), 14, 6)
      g.drawImage(img, 14, 28, 14, 6, 14, 28 - (odd ? 0 : 2), 14, 6)
    }
    g.restore()
  }
  heart(x: number, y: number, c = '#ee5f82') { this.art(['.#.#.', '#####', '#####', '.###.', '..#..'], x, y, { '#': c }) }
  note(x: number, y: number, c = '#a8325a') { this.art(['.###', '.#.#', '.#.#', '##.#', '##..'], x, y, { '#': c }) }
  bubble(x: number, y: number, rad = 2) { this.disc(x, y, rad, '#d9f3ff', rad - 1); this.r(x - rad / 2, y - rad / 2, 1, 1, '#ffffff') }
}

export interface Activity { id: string; label: string; secs: number; outside?: boolean; run: (s: Stage) => void }
const LEAF = ['#e9833f', '#d9583f', '#f3bf4c', '#c97a3a']

/** Down the path and past the trees. `d` is how far they have walked. */
function park(s: Stage, d: number) {
  const { r } = s
  r(0, 0, W, 60, '#bfe6f7'); r(0, 40, W, 20, '#d8f0f5'); s.disc(136, 14, 7, '#ffe08a')
  for (const i of range(4)) { const x = ((i * 62 - d * 0.1) % 248 + 248) % 248 - 30; r(x, 12 + (i % 2) * 8, 22, 4, '#fff'); r(x + 5, 9 + (i % 2) * 8, 11, 4, '#fff') }
  for (const i of range(5)) { const x = ((i * 52 - d * 0.25) % 260 + 260) % 260 - 50; for (const j of range(9)) r(x + 20 - j * 3, 44 + j * 2, 14 + j * 6, 2, '#a5d8a0') }
  r(0, 60, W, 36, '#8fcb84'); r(0, 74, W, 16, '#ecd3a2'); r(0, 74, W, 1, '#d9b97f'); r(0, 89, W, 1, '#d9b97f')
  for (const i of range(5)) {
    const x = ((i * 58 - d * 0.6) % 290 + 290) % 290 - 40
    r(x + 9, 48, 5, 18, '#9a6748')
    if (i % 2) { s.disc(x + 11, 36, 13, '#5fae69'); s.disc(x + 7, 32, 5, '#7bc47f') } else for (const j of range(6)) r(x + 9 - j * 2, 22 + j * 5, 5 + j * 4, 5, j % 2 ? '#4f9d69' : '#5fae76')
  }
  for (const i of range(12)) { const x = ((i * 31 - d) % 372 + 372) % 372 - 10; const y = i % 2 ? 68 : 92; r(x, y, 1, 3, '#4f9d5b'); r(x - 1, y - 2, 3, 2, ['#fff', '#f7a8bd', '#f6d35f'][i % 3]!) }
  for (const i of range(9)) r(((i * 43 - d) % 387 + 387) % 387 - 6, 78 + (i % 3) * 4, 3, 1, '#d9b97f')
}
/** Snow and ice, for penguins. */
function snow(s: Stage) {
  const { r } = s
  r(0, 0, W, 80, '#a9d3ee'); r(0, 34, W, 46, '#c9e6f5'); s.disc(28, 16, 7, '#fff3c9')
  for (const [cx, h] of [[24, 34], [70, 46], [122, 38], [160, 30]] as const) for (let j = 0; j < h; j += 2) r(cx - j * 0.9, 74 - h + j, j * 1.8 + 2, 2, j < 10 ? '#ffffff' : '#8fbfdf')
  r(0, 72, W, 10, '#f4fbff'); r(0, 80, W, 16, '#dff2fb'); r(0, 80, W, 1, '#ffffff'); for (const i of range(7)) r(i * 27 + 4, 87 + (i % 3) * 3, 12, 1, '#b9dff0')
  for (const i of range(18)) r((rnd(i) * W + Math.sin(s.t + i) * 4), (rnd(i + 30) * 80 + s.t * (8 + rnd(i) * 8)) % 80, 1 + (i % 3 ? 0 : 1), 1 + (i % 3 ? 0 : 1), '#ffffff')
}
/** A pond with reeds, for frogs. */
function pond(s: Stage) {
  const { r } = s
  r(0, 0, W, 70, '#c6ebe4'); s.disc(138, 16, 7, '#ffe08a')
  for (const i of range(7)) s.disc(i * 28, 56, 16, i % 2 ? '#8ccf98' : '#7bc28b')
  r(0, 60, W, 14, '#74b783'); r(0, 72, W, 24, '#5fb4d4'); r(0, 72, W, 1, '#a7deee')
  for (const i of range(10)) r(((i * 37 + s.t * 4) % (W + 12)) - 12, 76 + (i % 4) * 5, 9, 1, '#a7deee')
  for (const x of [6, 12, 60, 110, 156, 162]) { const w = Math.sin(s.t * 1.5 + x) > 0 ? 1 : 0; r(x, 52, 1, 24, '#4a9156'); r(x + w - 1, 46, 3, 8, '#9a6748') }
}
const yarn = (s: Stage, x: number, y: number, turn: number) => { s.disc(x, y, 5, '#ee7f9b'); s.line(x - 3 * Math.cos(turn), y - 3 * Math.sin(turn), x + 3 * Math.cos(turn), y + 3 * Math.sin(turn), '#c9476c'); s.line(x - 2, y + 2, x + 2, y - 2, '#ffc2d1') }
const ball = (s: Stage, x: number, y: number) => { s.disc(x, y, 3, '#e2574c'); s.r(x - 1, y - 2, 2, 1, '#ffb3a8') }
const dance = (s: Stage) => {
  s.at(0.1, 'tune'); s.at(2.1, 'tune', 1.12); s.at(4.1, 'tune')
  const b = Math.floor(s.t * 4)
  s.pet({ x: 84 + [0, 8, 0, -8][Math.floor(b / 2) % 4]!, y: FLOOR - (b % 2 ? 4 : 0), rot: b % 2 ? 0.14 : -0.14, flip: b % 8 > 3 })
  s.note(60 - saw(s.t, 1.4) * 8, 54 - saw(s.t, 1.4) * 26); s.note(108 + saw(s.t + 0.7, 1.4) * 8, 54 - saw(s.t + 0.7, 1.4) * 26, '#6d55b5')
}

export const ACTIVITIES: Record<PetKind, Activity[]> = {
  dog: [
    { id: 'walk', label: 'Go for a walk', secs: 13, outside: true, run(s) {
      const sniff = s.t > 6 && s.t < 8, d = (s.t < 6 ? s.t : s.t < 8 ? 6 : s.t - 2) * 34
      park(s, d)
      const fx = 84 + 24 - (d - 6 * 34)
      if (fx > -9 && fx < W) { s.r(fx, 76, 1, 10, '#4f9d5b'); s.disc(fx, 74, 3, '#f7a8bd'); s.r(fx, 74, 1, 1, '#f6d35f') }
      s.line(0, 38, 74, 72, '#c9476c')
      const bx = 160 - s.t * 13
      s.r(bx, 40 + Math.sin(s.t * 5) * 6, Math.floor(s.t * 8) % 2 ? 2 : 1, 3, '#fff'); s.r(bx + 2, 40 + Math.sin(s.t * 5) * 6, Math.floor(s.t * 8) % 2 ? 2 : 1, 3, '#ffd1dd')
      s.pet({ x: sniff ? 88 : 82, y: FLOOR, flip: true, step: sniff ? undefined : s.t * 5, rot: sniff ? (Math.floor(s.t * 6) % 2 ? 0.2 : 0.14) : 0 })
      s.at(1, 'woof'); s.at(3.5, 'pant'); s.at(6.2, 'sniff'); s.at(7.1, 'sniff'); s.at(8.3, 'woof'); s.at(10.5, 'pant')
    } },
    { id: 'fetch', label: 'Play fetch', secs: 10, run(s) {
      const t = s.t % 5, far = s.t < 5 ? 146 : 22, dir = s.t < 5
      if (t < 0.9) { const p = t / 0.9; ball(s, mix(84, far, p), 82 - arc(p, 48)) } else if (t < 2) ball(s, far, 82 - Math.abs(Math.sin((t - 0.9) * 7)) * 8 * Math.max(0, 1 - (t - 0.9)))
      const x = t < 0.4 ? 84 : t < 2 ? mix(84, far + (dir ? -8 : 8), (t - 0.4) / 1.6) : mix(far + (dir ? -8 : 8), 84, (t - 2) / 1.9)
      const back = t >= 2, idle = t < 0.4 || t > 3.9
      s.pet({ x, y: FLOOR - (idle && t > 3.9 ? Math.abs(Math.sin(t * 9)) * 5 : 0), flip: back ? !dir : dir, step: idle ? undefined : t * 8 })
      if (back) ball(s, x, 72 - (t > 3.9 ? Math.abs(Math.sin(t * 9)) * 5 : 0))
      for (const o of [0, 5]) { s.at(o + 0.1, 'bark'); s.at(o + 0.9, 'bounce'); s.at(o + 1.35, 'bounce', 0.9); s.at(o + 4.1, 'pant') }
    } },
    { id: 'roll', label: 'Roll over', secs: 4.4, run(s) {
      const t = s.t % 2.2, p = Math.min(1, Math.max(0, (t - 0.4) / 1.2)), way = s.t < 2.2 ? 1 : -1
      s.pet({ x: 84 + way * (p < 1 ? Math.sin(p * Math.PI) * 26 : 0), y: FLOOR - (t > 1.7 ? arc((t - 1.7) / 0.4, 6) : 0), rot: way * p * TAU, sy: t < 0.4 ? 0.88 : 1 })
      s.at(0.4, 'rustle'); s.at(1.8, 'woof'); s.at(2.6, 'rustle'); s.at(4, 'woof', 1.1)
    } },
  ],
  cat: [
    { id: 'yarn', label: 'Chase the yarn', secs: 9, run(s) {
      const p = s.t / 9 * 3, leg = Math.floor(p), q = p - leg, ends = [120, 42, 128, 60]
      const from = leg ? ends[leg - 1]! : 70, to = ends[leg] ?? 60
      const bx = mix(from, to, Math.min(1, q / 0.45)), cx = mix(leg ? from + (to > from ? -16 : 16) * -1 : 50, to + (to > from ? -16 : 16), q < 0.15 ? 0 : (q - 0.15) / 0.6)
      s.line(from, 85, bx, 85, '#ee7f9b'); yarn(s, bx, 81 - arc(q / 0.45, 5), bx / 5)
      const bat = q > 0.78
      s.pet({ x: cx, y: FLOOR - (bat ? arc((q - 0.78) / 0.2, 8) : 0), flip: to > from, step: q > 0.15 && q < 0.75 ? s.t * 8 : undefined, rot: bat ? (to > from ? 0.2 : -0.2) : 0 })
      s.at(0.1, 'mew'); for (const k of [0, 1, 2]) { s.at(k * 3 + 0.05, 'whoosh'); s.at(k * 3 + 2.4, 'hop') } s.at(8.4, 'meow')
    } },
    { id: 'box', label: 'Hide in a box', secs: 8, run(s) {
      const t = s.t, jump = Math.min(1, Math.max(0, (t - 0.5) / 0.7)), peek = t < 1.4 ? 0 : [22, 22, 9, 22, 2, 2, 22, 0][Math.floor((t - 1.4) / 0.8)] ?? 0
      s.r(62, 66, 44, 4, '#a8764a')
      const inside = jump >= 1 && t < 7.4, out = Math.max(0, (t - 7.4) / 0.6)
      s.pet({ x: t < 7.4 ? mix(34, 84, jump) : mix(84, 130, out), y: (inside ? FLOOR - 7 + peek * 0.9 : FLOOR) - arc(jump, 30) - arc(out, 26), flip: jump < 1 || out > 0, shadow: !inside, clip: inside ? 86 : undefined })
      s.r(62, 70, 44, 17, '#d9a673'); s.r(62, 70, 44, 1, '#efc595'); s.r(82, 70, 5, 17, '#c48f5c'); s.r(56, 68, 8, 3, '#c48f5c'); s.r(104, 68, 8, 3, '#c48f5c'); s.r(67, 77, 9, 5, '#c48f5c')
      s.at(0.5, 'hop'); s.at(1.2, 'rustle'); s.at(3.1, 'mew'); s.at(4.7, 'meow'); s.at(6.3, 'rustle'); s.at(7.4, 'hop')
    } },
  ],
  bunny: [
    { id: 'hurdles', label: 'Jump the hurdles', secs: 8, run(s) {
      const back = s.t >= 4, p = (s.t % 4) / 4, x = back ? mix(152, 16, p) : mix(16, 152, p)
      const bars = [50, 84, 118]
      const near = Math.min(...bars.map((b) => Math.abs(b - x)))
      const y = near < 13 ? 26 * (1 - (near / 13) ** 2) : Math.abs(Math.sin(x / 5)) * 5
      const draw = () => { for (const b of bars) { s.r(b - 6, 73, 2, 13, '#fff7f0'); s.r(b + 5, 73, 2, 13, '#fff7f0'); s.r(b - 5, 75, 11, 2, '#ee7f9b'); s.r(b - 5, 80, 11, 2, '#8fb8e8') } }
      draw(); s.pet({ x, y: FLOOR - y, flip: !back, rot: near < 13 ? (back ? -1 : 1) * (x < bars.find((b) => Math.abs(b - x) === near)! === !back ? -0.2 : 0.2) : 0 })
      for (const o of [0, 4]) for (const b of [0.75, 1.75, 2.75]) s.at(o + b, 'hop', 1.2)
      s.at(7.8, 'sparkle')
    } },
    { id: 'binky', label: 'Happy hop', secs: 6, run(s) {
      const t = s.t % 1.5, n = Math.floor(s.t / 1.5), p = Math.min(1, t / 0.85), way = n % 2 ? -1 : 1
      s.pet({ x: 84 + way * mix(-18, 18, p), y: FLOOR - arc(p, 42), rot: n > 1 ? way * p * TAU : way * Math.sin(p * Math.PI) * 0.5, flip: p > 0.3 && p < 0.7 ? way < 0 : way > 0, sy: t > 0.85 && t < 1 ? 0.85 : 1 })
      for (const k of range(4)) { s.at(k * 1.5 + 0.02, 'hop', 1 + k * 0.12); s.at(k * 1.5 + 0.9, k === 3 ? 'sparkle' : 'bunny') }
    } },
    { id: 'hoop', label: 'Through the hoop', secs: 6, run(s) {
      const back = s.t >= 3, p = Math.max(0, Math.min(1, ((s.t % 3) - 0.5) / 1.6)), x = back ? mix(136, 32, p) : mix(32, 136, p)
      s.disc(84, 50, 20, '#f3bf4c', 18); s.r(83, 70, 3, 17, '#c97a3a'); s.r(77, 85, 15, 2, '#c97a3a')
      s.pet({ x, y: FLOOR - arc((p - 0.2) / 0.6, 23), flip: !back, rot: p > 0.2 && p < 0.8 ? (back ? -1 : 1) * (p - 0.5) * 0.9 : 0 })
      s.g.save(); s.g.beginPath(); s.g.rect(84, 0, 40, H); s.g.clip(); s.disc(84, 50, 20, '#ffd978', 18); s.g.restore()
      s.at(0.8, 'hop', 1.2); s.at(1.4, 'sparkle'); s.at(3.8, 'hop', 1.2); s.at(4.4, 'sparkle'); s.at(5.4, 'bunny')
    } },
  ],
  hamster: [
    { id: 'wheel', label: 'Run in the wheel', secs: 9, run(s) {
      const v = Math.min(1, s.t / 2) * Math.min(1, (9 - s.t) / 1.5), a = s.t * 7 * (0.4 + v * 0.6)
      s.r(83, 52, 3, 34, '#8e7fc9'); s.r(68, 84, 33, 3, '#8e7fc9')
      s.disc(84, 52, 31, '#c9b8f5', 28)
      for (const i of range(6)) { const q = a + i * TAU / 6; s.line(84 + 4 * Math.cos(q), 52 + 4 * Math.sin(q), 84 + 28 * Math.cos(q), 52 + 28 * Math.sin(q), '#ded2fb') }
      s.pet({ x: 84 - v * 3, y: 80 - (Math.floor(s.t * 10 * v) % 2), flip: false, step: s.t * 9, sx: 1, sy: 1, rot: -0.12 * v, shadow: false })
      s.disc(84, 52, 31, '#b7a3ee', 29.4)
      for (const i of range(12)) { const q = a + i * TAU / 12; s.r(84 + 29 * Math.cos(q), 52 + 29 * Math.sin(q), 2, 2, '#f3edff') }
      s.every(0.22, 'wheel', 1, 0.4, 8.6); s.at(1, 'squeak'); s.at(5, 'squeak', 1.1); s.at(8.7, 'squeak')
    } },
    { id: 'ball', label: 'Roll in the ball', secs: 9, run(s) {
      const x = 84 - Math.sin(s.t / 9 * TAU) * 56, dir = Math.cos(s.t / 9 * TAU) > 0, a = -(84 - x) / 20
      s.g.globalAlpha = 0.3; s.disc(x, 65, 21, '#bfe6ff'); s.g.globalAlpha = 1
      s.pet({ x, y: 83, flip: !dir, step: s.t * 8 })
      s.disc(x, 65, 21.5, '#7fbfe6', 20.3)
      for (const i of range(4)) { const q = a + i * TAU / 4; s.line(x + 17 * Math.cos(q), 65 + 17 * Math.sin(q), x + 20 * Math.cos(q), 65 + 20 * Math.sin(q), '#ffffff') }
      s.r(x - 12, 52, 5, 2, '#fff'); s.r(x - 14, 54, 2, 4, '#fff')
      s.at(0.2, 'squeak'); s.at(2.4, 'bounce'); s.at(4.5, 'squeak', 1.1); s.at(6.7, 'bounce')
    } },
  ],
  fox: [
    { id: 'leaves', label: 'Dive in the leaves', secs: 7.5, run(s) {
      const t = s.t, pile = (n: number, up: number) => { for (const i of range(n)) { const h = rnd(i + 1); s.r(100 + rnd(i) * 44 - h * 8 + 4, 84 - h * (14 - Math.abs(rnd(i) - 0.5) * 20) - up * rnd(i + 9), 4, 3, LEAF[i % 4]!) } }
      const j = Math.min(1, Math.max(0, (t - 1.4) / 0.8)), hidden = t > 2.2 && t < 4.4
      if (!hidden) s.pet({ x: t < 4.4 ? mix(40, 120, j) : 120, y: FLOOR - arc(j, 44) - (t > 4.4 ? arc((t - 4.4) / 0.5, 16) : 0), flip: t < 4.4, rot: j > 0 && j < 1 ? mix(-0.4, 1.4, j) : 0, sy: t < 1.4 && t > 0.6 ? 0.8 : 1, sx: t < 1.4 && Math.floor(t * 8) % 2 ? 1.04 : 1, clip: t > 4.4 ? undefined : 86 })
      pile(60, hidden && Math.floor(t * 6) % 3 === 0 ? 3 : 0)
      for (const o of [2.2, 4.4]) { const p = (t - o) / 1.2; if (p > 0 && p < 1) for (const i of range(16)) s.r(120 + (rnd(i) - 0.5) * 90 * p, 78 - arc(p, 20 + rnd(i + 5) * 34), 3, 2, LEAF[i % 4]!) }
      if (t > 4.4) s.r(118, 57 - arc((t - 4.4) / 0.5, 16), 5, 3, LEAF[0]!)
      s.at(0.6, 'yip'); s.at(1.4, 'whoosh'); s.at(2.2, 'rustle'); s.at(3.2, 'rustle'); s.at(4.4, 'rustle'); s.at(5, 'yip', 1.1)
    } },
    { id: 'tail', label: 'Chase its tail', secs: 5, run(s) {
      const v = s.t < 4 ? s.t : 4, a = v * v * 1.6, dizzy = s.t > 4
      s.pet({ x: 84 + (dizzy ? 0 : Math.cos(a) * 12), y: FLOOR - 3 + (dizzy ? 3 : Math.sin(a) * 4), flip: Math.sin(a) > 0, step: dizzy ? undefined : s.t * 9, rot: dizzy ? Math.sin(s.t * 9) * 0.12 : 0, asleep: dizzy && Math.floor(s.t * 5) % 2 > 0 })
      if (dizzy) for (const i of range(3)) s.r(84 + Math.cos(s.t * 6 + i * 2.1) * 12, 54 + Math.sin(s.t * 6 + i * 2.1) * 3, 2, 2, '#f3bf4c')
      s.at(0.2, 'yip'); s.at(2, 'whoosh'); s.at(3, 'whoosh', 1.2); s.at(4.3, 'yip', 0.85)
    } },
  ],
  bear: [
    { id: 'honey', label: 'Find the honey', secs: 8, run(s) {
      const p = Math.min(1, s.t / 2), eat = s.t > 2.2 && s.t < 6.6
      s.pet({ x: mix(36, 88, p), y: FLOOR, flip: true, step: p < 1 ? s.t * 5 : undefined, rot: eat ? (Math.floor(s.t * 4) % 2 ? 0.22 : 0.12) : 0 })
      s.r(106, 70, 18, 16, '#d98a3d'); s.r(104, 73, 22, 10, '#d98a3d'); s.r(108, 67, 14, 3, '#b86d2c'); s.r(109, 76, 12, 5, '#ffe9b0'); s.r(107, 69, 3, 6, '#ffc53d'); s.r(115, 69, 2, 4, '#ffc53d')
      if (eat) { s.r(98, 69, 3, 2, '#ffc53d'); s.r(99, 71, 1, 2, '#ffc53d') }
      const q = s.t * 2.2, bx = 128 + Math.sin(q) * 14, by = 52 + Math.sin(q * 2) * 6
      s.r(bx, by, 4, 3, '#f7c83e'); s.r(bx + 1, by, 1, 3, '#3f3436'); s.r(bx + 1, by - 2, 2, 2, '#ffffff')
      if (s.t > 6.6) { s.heart(74, 44 - (s.t - 6.6) * 5); s.heart(92, 40 - (s.t - 6.6) * 6, '#f58fae') }
      s.at(0.1, 'sniff'); s.at(1.1, 'sniff'); s.every(0.9, 'munch', 0.8, 2.3, 6.4); s.at(6.7, 'rawr')
    } },
    { id: 'dance', label: 'Dance', secs: 6.2, run: dance },
  ],
  penguin: [
    { id: 'slide', label: 'Slide on its tummy', secs: 7, outside: true, run(s) {
      snow(s)
      const back = s.t >= 3.5, t = s.t % 3.5, p = t < 0.8 ? t / 0.8 * 0.15 : 0.15 + (1 - (1 - (t - 0.8) / 2.7) ** 2) * 0.85, x = back ? mix(150, 18, p) : mix(18, 150, p), down = t > 0.8 && t < 3
      s.pet({ x, y: down ? FLOOR + 5 : FLOOR, flip: !back, rot: down ? Math.PI / 2 * 0.98 : 0, step: down ? undefined : s.t * 6 })
      if (down && t < 2.2) for (const i of range(6)) s.r(x + (back ? 1 : -1) * (14 + rnd(i + Math.floor(s.t * 8)) * 14), 84 - rnd(i * 3 + Math.floor(s.t * 8)) * 9, 2, 2, '#ffffff')
      s.at(0.8, 'whoosh'); s.at(3, 'honk'); s.at(4.3, 'whoosh'); s.at(6.5, 'honk', 1.1)
    } },
    { id: 'fish', label: 'Catch a fish', secs: 7.5, outside: true, run(s) {
      snow(s); s.r(96, 84, 36, 6, '#4f9fd0'); s.r(99, 83, 30, 1, '#8fc7e6'); s.r(99, 90, 30, 1, '#3c86b5')
      const t = s.t % 2.5, n = Math.floor(s.t / 2.5), p = (t - 0.5) / 1.1, got = p >= 0.5
      const j = Math.max(0, (t - 0.65) / 0.8), px = 70 + arc(j, 16)
      s.pet({ x: px, y: FLOOR - arc(j, 20), flip: true, rot: arc(j, 0.3) })
      if (p > 0 && !got) s.art(['..##..#', '.#####.', '#W#####', '.#####.', '..##..#'], mix(120, px + 8, p), 82 - arc(p, 44), { '#': '#f58439', W: '#ffffff' })
      for (const i of range(n + (got ? 1 : 0))) s.heart(30 + i * 8, 30)
      for (const k of range(3)) { s.at(k * 2.5 + 0.5, 'splash'); s.at(k * 2.5 + 1.1, 'pop'); s.at(k * 2.5 + 1.7, 'munch') } s.at(6.9, 'honk')
    } },
    { id: 'dance', label: 'Dance', secs: 6.2, run: dance },
  ],
  frog: [
    { id: 'pads', label: 'Leap the lily pads', secs: 8, outside: true, run(s) {
      pond(s)
      const xs = [30, 84, 138, 84, 30], n = Math.min(3, Math.floor(s.t / 2)), t = s.t % 2, j = Math.min(1, Math.max(0, (t - 0.6) / 0.7))
      for (const x of [30, 84, 138]) { const sink = Math.abs((j >= 1 ? xs[n + 1]! : xs[n]!) - x) < 1 ? 1 : 0; s.r(x - 14, 82 + sink, 28, 4, '#5fae69'); s.r(x - 11, 81 + sink, 22, 1, '#83cb86'); s.r(x - 11, 86 + sink, 22, 1, '#4a9156') }
      s.pet({ x: mix(xs[n]!, xs[n + 1]!, j), y: 84 - arc(j, 40), sy: t > 0.35 && t < 0.6 ? 0.8 : j > 0 && j < 1 ? 1.08 : 1, flip: xs[n + 1]! > xs[n]!, shadow: false })
      for (const k of range(4)) { s.at(k * 2 + 0.6, 'hop', 0.8); s.at(k * 2 + 1.3, 'splash'); } s.at(1.6, 'ribbit'); s.at(5.6, 'ribbit', 1.1)
    } },
    { id: 'flies', label: 'Catch flies', secs: 7.5, run(s) {
      const t = s.t % 2.5, n = Math.floor(s.t / 2.5), side = n % 2 ? -1 : 1, fx = 84 + side * (36 + Math.sin(s.t * 6) * 7), fy = 46 + Math.sin(s.t * 9) * 5
      const lick = t > 1.4 && t < 1.8, p = Math.sin((t - 1.4) / 0.4 * Math.PI), tx = 84 + side * 38, ty = 48
      s.pet({ x: 84, y: FLOOR, flip: side > 0, sy: t > 1.8 && t < 2.2 ? (Math.floor(t * 10) % 2 ? 0.92 : 1) : 1 })
      if (lick) { const ex = mix(84, tx, p), ey = mix(75, ty, p); s.line(84, 75, ex, ey, '#ee6f8e'); s.line(84, 76, ex, ey + 1, '#ee6f8e'); s.disc(ex, ey, 2, '#f58fae') }
      if (t < 1.6) { const [x, y] = lick ? [tx, ty] : [fx, fy]; s.r(x, y, 3, 2, '#4a4350'); s.r(x - 1, y - 2, 2, 2, Math.floor(s.t * 12) % 2 ? '#fff' : '#d4ecf7'); s.r(x + 2, y - 2, 2, 2, Math.floor(s.t * 12) % 2 ? '#fff' : '#d4ecf7') }
      for (const k of range(3)) { s.at(k * 2.5 + 1.4, 'pop', 0.7); s.at(k * 2.5 + 1.9, 'munch') } s.at(7, 'ribbit')
    } },
  ],
  fish: [
    { id: 'hoops', label: 'Swim through hoops', secs: 9, run(s) {
      const a = s.t / 9 * TAU * 2, x = 84 - Math.sin(a) * 58, left = Math.cos(a) > 0, y = 44 + Math.sin(a * 2) * 12, hoops = [[48, 44, '#f7a8bd'], [84, 44, '#ffd978'], [120, 44, '#b7a3ee']] as const
      const ring = (front: boolean) => { for (const [cx, cy, c] of hoops) for (const i of range(40)) { const q = i / 40 * TAU; if (Math.cos(q) > 0 === front) s.r(cx + Math.cos(q) * 5, cy + Math.sin(q) * 21, 2, 2, c) } }
      ring(false); s.pet({ x, y, flip: !left, rot: Math.cos(a * 2) * 0.2 * (left ? -1 : 1) }); ring(true)
      s.every(1.5, 'bubbles'); s.at(8.6, 'sparkle')
    } },
    { id: 'pop', label: 'Pop the bubbles', secs: 9, run(s) {
      const t = s.t % 1.5, n = Math.floor(s.t / 1.5), at = (k: number) => [34 + rnd(k + 3) * 100, 30 + rnd(k + 11) * 32] as const
      const [ax, ay] = n ? at(n - 1) : [84, SEA] as const, [bx, by] = at(n), p = Math.min(1, t / 1.1), e = p * p * (3 - 2 * p)
      if (p < 1) { s.bubble(bx, by, 5) } else for (const i of range(6)) s.r(bx + Math.cos(i) * (t - 1.1) * 26, by + Math.sin(i) * (t - 1.1) * 26, 1, 1, '#fff')
      s.bubble(at(n + 1)[0], at(n + 1)[1] + 3 - t * 2, 4)
      s.pet({ x: mix(ax, bx, e), y: mix(ay, by, e) + Math.sin(s.t * 5), flip: bx > ax })
      for (const k of range(6)) s.at(k * 1.5 + 1.1, 'pop', 1 + k * 0.1)
    } },
  ],
  octopus: [
    { id: 'juggle', label: 'Juggle', secs: 8, run(s) {
      const cs = ['#ffd978', '#f7a8bd', '#8fd0a8', '#f58439']
      s.pet({ x: 84, y: 60 + Math.sin(s.t * 4) * 2, rot: Math.sin(s.t * 4) * 0.08 })
      cs.forEach((c, i) => { const p = saw(s.t + i * 0.4, 1.6), up = p < 0.5, q = up ? p * 2 : (p - 0.5) * 2; s.disc(up ? mix(66, 102, q) : mix(102, 66, q), up ? 60 - arc(q, 44) : 72, 3, c) })
      s.every(0.4, 'pop', 0.8, 0.1, 7.6); s.at(7.6, 'blorp')
    } },
    { id: 'colour', label: 'Change colour', secs: 7, run(s) {
      const all = LOOKS.octopus.map((l) => l.id), n = Math.floor(s.t / 0.7), last = s.t > 6.3
      const type = last ? s.type : all[(all.indexOf(s.type as never) + n) % all.length]!, p = s.t % 0.7
      s.pet({ x: 84 + Math.sin(s.t * 1.8) * 34, y: SEA + 4 + Math.sin(s.t * 3) * 6, type, sx: p < 0.15 ? 1.12 : 1, sy: p < 0.15 ? 1.12 : 1 })
      if (p < 0.35) for (const i of range(8)) s.r(84 + Math.sin(s.t * 1.8) * 34 + Math.cos(i * TAU / 8) * (14 + p * 30), SEA + 4 + Math.sin(i * TAU / 8) * (14 + p * 30), 2, 2, '#fff')
      for (const k of range(9)) s.at(0.7 * (k + 1), k % 2 ? 'sparkle' : 'blorp', 1 + k * 0.05)
    } },
  ],
  jellyfish: [
    { id: 'glow', label: 'Glow in the dark', secs: 9, run(s) {
      const k = Math.min(1, s.t / 1.2, (9 - s.t) / 1.2), x = 84 + Math.sin(s.t * 0.9) * 32, y = SEA + Math.sin(s.t * 1.6) * 12, pulse = 1 + Math.sin(s.t * 3) * 0.15
      const c = LOOKS.jellyfish.find((l) => l.id === s.type)?.d ?? 'a5c2ec'
      s.g.globalAlpha = 0.72 * k; s.r(0, 0, W, H, '#1c1f4f')
      for (const [rad, o] of [[36, 0.14], [27, 0.2], [19, 0.3]] as const) { s.g.globalAlpha = o * k; s.disc(x, y, rad * pulse, '#' + c) }
      s.g.globalAlpha = 1
      s.pet({ x, y, sy: 1 + Math.sin(s.t * 3) * 0.08 })
      for (const i of range(12)) if (Math.floor(s.t * 2 + i * 1.7) % 3 === 0) s.r(14 + rnd(i) * 140, 12 + rnd(i + 20) * 60, 1, 1, '#fff6c9')
      s.at(0.8, 'chime'); s.at(3.4, 'chime', 1.2); s.at(6, 'chime', 0.9)
    } },
    { id: 'float', label: 'Water ballet', secs: 8, run(s) {
      const p = saw(s.t, 1), push = p < 0.3, x = 84 + Math.sin(s.t / 8 * TAU * 2) * 44, y = SEA + Math.cos(s.t / 8 * TAU * 2) * 16
      s.pet({ x, y, rot: Math.cos(s.t / 8 * TAU * 2) * 0.35, sx: push ? 0.86 : 1.06, sy: push ? 1.12 : 0.96 })
      for (const i of range(4)) { const by = y + 18 + p * 8 + (i % 2) * 3; if (by < 82) s.bubble(x + (i - 1.5) * 6, by, 1.6) }
      s.at(0.2, 'tune', 1.5); s.at(2.4, 'tune', 1.7); s.at(4.6, 'tune', 1.5); s.at(7, 'chime')
    } },
  ],
  axolotl: [
    { id: 'ride', label: 'Ride a bubble', secs: 7, run(s) {
      const t = s.t % 3.5, up = t < 2.4, x = 84 + Math.sin(s.t * 2) * 20, y = up ? mix(70, 26, t / 2.2) : mix(26, 70, (t - 2.4) / 1)
      s.pet({ x, y, rot: up ? Math.sin(s.t * 4) * 0.15 : (t - 2.4) * 6 })
      if (up) { s.g.globalAlpha = 0.35; s.disc(x, y, 19, '#d9f3ff'); s.g.globalAlpha = 1; s.disc(x, y, 19.5, '#ffffff', 18.4); s.r(x - 10, y - 11, 5, 2, '#fff') }
      else if (t < 2.7) for (const i of range(10)) s.r(x + Math.cos(i * 0.63) * (18 + (t - 2.4) * 30), 26 + Math.sin(i * 0.63) * (18 + (t - 2.4) * 30), 2, 2, '#fff')
      for (const o of [0, 3.5]) { s.at(o + 0.2, 'bubbles'); s.at(o + 1.2, 'coo'); s.at(o + 2.4, 'pop'); s.at(o + 2.6, 'coo', 0.85) }
    } },
    { id: 'dig', label: 'Dig for a pearl', secs: 8, run(s) {
      const dig = s.t < 5, x = dig ? 84 + Math.floor(s.t / 1.7) * 14 - 14 : 98
      s.pet({ x, y: dig ? 68 + (Math.floor(s.t * 7) % 2) * 2 : 56 + Math.sin(s.t * 6) * 4, rot: dig ? 0.12 * (Math.floor(s.t * 7) % 2 ? 1 : -1) : 0 })
      if (dig) for (const i of range(9)) { const p = saw(s.t + i * 0.13, 0.7); s.r(x + (rnd(i) - 0.5) * 50 * p, 82 - arc(p, 18), 2, 1, '#f3d9a0') }
      else { s.disc(98, 33 + Math.sin(s.t * 6) * 4, 4, '#fff4fa'); s.r(96, 31 + Math.sin(s.t * 6) * 4, 2, 2, '#ffffff'); s.r(99, 35 + Math.sin(s.t * 6) * 4, 2, 1, '#f3c6dc') }
      s.every(0.7, 'rustle', 0.7, 0, 5); s.at(5.1, 'sparkle'); s.at(5.6, 'coo', 1.1)
    } },
  ],
  pufferfish: [
    { id: 'puff', label: 'Puff up', secs: 6, run(s) {
      const t = s.t, k = t < 1.6 ? mix(1, 1.75, Math.floor(t / 0.4) / 4) : t < 3.2 ? 1.75 : mix(1.75, 1, (t - 3.2) / 1.6), zip = t > 3.2 && t < 4.8
      const a = (t - 3.2) / 1.6 * TAU * 2, x = zip ? 84 + Math.sin(a) * 46 : 84, y = zip ? SEA + Math.sin(a * 2) * 18 : SEA + Math.sin(t * 3) * 2
      s.pet({ x, y, sx: k, sy: k, rot: zip ? a : 0 })
      if (zip) for (const i of range(4)) s.bubble(x - Math.cos(a) * (18 + i * 6), y + (i % 2 ? 3 : -3), 2)
      s.at(0.05, 'puff', 0.8); s.at(0.5, 'puff', 0.9); s.at(1, 'puff'); s.at(2.4, 'blorp', 1.3); s.at(3.2, 'pfft'); s.at(4, 'pfft', 1.2); s.at(5.2, 'bubbles', 1.2)
    } },
    { id: 'bounce', label: 'Bounce around', secs: 8, run(s) {
      const tri = (v: number, a: number, b: number) => { const p = Math.abs(((v / (b - a)) % 2 + 2) % 2 - 1); return mix(b, a, p) }
      const x = tri(s.t * 46 + 54, 30, 138), y = tri(s.t * 32 + 22, 30, 66)
      s.pet({ x, y, sx: 1.4, sy: 1.4, rot: s.t * 1.5 })
      for (const k of range(5)) s.at(k * 1.7 + 0.6, 'bounce', 1 + k * 0.08); s.at(7.6, 'bubbles')
    } },
  ],
  turtle: [
    { id: 'surf', label: 'Surf the current', secs: 9, run(s) {
      for (const i of range(16)) { const x = W - ((s.t * (70 + rnd(i) * 60) + i * 37) % (W + 40)); s.g.globalAlpha = 0.55; s.r(x, 14 + rnd(i + 4) * 62, 16 + rnd(i) * 14, 1, '#ffffff') } s.g.globalAlpha = 1
      const flip = s.t > 4 && s.t < 5.2
      s.pet({ x: 90 + Math.sin(s.t) * 22, y: SEA + Math.sin(s.t * 1.7) * 18, flip: true, rot: Math.cos(s.t * 1.7) * 0.4 + (flip ? (s.t - 4) / 1.2 * TAU : 0) })
      s.every(1.4, 'whoosh', 0.8, 0, 8); s.at(4, 'sparkle'); s.at(6, 'turtle', 1.2)
    } },
    { id: 'spin', label: 'Spin in its shell', secs: 5, run(s) {
      const v = Math.sin(Math.min(1, s.t / 4.4) * Math.PI)
      const a = s.t < 4.4 ? Math.floor((1 - Math.cos(s.t / 4.4 * Math.PI)) * 5 * 8) / 8 * TAU : 0
      s.pet({ x: 84, y: SEA + 8 - v * 10, rot: a })
      if (v > 0.5) for (const i of range(10)) s.r(84 + Math.cos(i * 0.63 + s.t * 8) * 22, SEA - 2 + Math.sin(i * 0.63 + s.t * 8) * 22, 2, 1, '#fff')
      s.at(0.4, 'whoosh'); s.at(1.5, 'whoosh', 1.2); s.at(2.6, 'whoosh'); s.at(4.5, 'turtle')
    } },
  ],
}
