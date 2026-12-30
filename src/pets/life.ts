import { type Activity, ACTIVITIES, arc, FLOOR, type Pose, range, rnd, saw, SEA, Stage } from './activities'
import { type FoodId, foodPixels } from './extras'
import type { SoundId } from './sounds'
import { IN_WATER, LOOKS, type PetKind } from './sprites'
import { paint, type Worn } from './Sprite'

type G = CanvasRenderingContext2D
const VOICE: Record<PetKind, { hello: SoundId[]; happy: SoundId; sleep: SoundId }> = {
  cat: { hello: ['meow', 'mew'], happy: 'purr', sleep: 'purr' }, dog: { hello: ['woof', 'bark'], happy: 'pant', sleep: 'snore' },
  bunny: { hello: ['bunny'], happy: 'bunny', sleep: 'snore' }, hamster: { hello: ['squeak'], happy: 'squeak', sleep: 'snore' }, fox: { hello: ['yip'], happy: 'yip', sleep: 'snore' },
  bear: { hello: ['rawr'], happy: 'rawr', sleep: 'snore' }, penguin: { hello: ['honk'], happy: 'honk', sleep: 'snore' }, frog: { hello: ['ribbit'], happy: 'ribbit', sleep: 'snore' },
  fish: { hello: ['bubbles'], happy: 'bubbles', sleep: 'bubbles' }, octopus: { hello: ['blorp'], happy: 'blorp', sleep: 'bubbles' }, jellyfish: { hello: ['chime'], happy: 'chime', sleep: 'chime' },
  axolotl: { hello: ['coo'], happy: 'coo', sleep: 'bubbles' }, pufferfish: { hello: ['puff', 'bubbles'], happy: 'blorp', sleep: 'bubbles' }, turtle: { hello: ['turtle'], happy: 'turtle', sleep: 'bubbles' },
}
/** A husky howls, a small pet speaks higher. */
const pitchOf = (kind: PetKind, type: string) => 0.9 + LOOKS[kind].findIndex((l) => l.id === type) * 0.07

const HOPS: ReadonlySet<PetKind> = new Set<PetKind>(['bunny', 'frog'])
export type Mode = 'idle' | 'move' | 'tobed' | 'sleep' | 'eat' | 'love' | 'wash' | 'speak' | 'act'
/** A bed in its three colours. */
const BEDS: Record<PetKind, [string, string, string]> = {
  cat: ['#b58be0', '#d9c0f5', '#fff3fb'], dog: ['#5f8fd6', '#9fc0ee', '#eef5ff'], bunny: ['#7fbf86', '#b9e0b4', '#f7fff0'], hamster: ['#d99a4e', '#f3cf8e', '#fff5dc'],
  fox: ['#6d9a72', '#a8cba0', '#f3f9e8'], bear: ['#b3574f', '#e19a8d', '#ffeee8'], penguin: ['#7fb7dc', '#c3e3f5', '#ffffff'], frog: ['#4f9d69', '#86c96b', '#d9f2b8'],
  fish: ['#ee8fb1', '#fbc3d6', '#fff0f5'], octopus: ['#8e7fc9', '#c3b6ee', '#f6f1ff'], jellyfish: ['#6b98d3', '#a9cdf2', '#eef7ff'], axolotl: ['#e58a6a', '#f8c3a8', '#fff3ea'], pufferfish: ['#d9a93f', '#f6d98a', '#fffbe6'], turtle: ['#5fae9a', '#a5dccb', '#effcf6'],
}

/** Somewhere to sleep for everyone: up to four in a row, and two rows for more. */
export function bedOf(i: number, n: number) {
  const row = n > 4 ? 5 : 4
  return { x: n > 4 ? 18 + (i % row) * 33 : [32, 136, 67, 101][i]!, back: n > 4 && i < 5 ? 11 : 0 }
}
/** How long to leave a pet alone before it goes to bed, in seconds. */
const DROWSY = 45

/** One pet, going about its day. It only knows the time that `draw` is told, and never touches what is kept about it. */
export class Life {
  x: number; y: number; mode: Mode = 'idle'
  worn: Worn = {}
  /** With reduced motion it stays where it is, and shows one moment of whatever it does. */
  still = false
  /** How many pets are around. In a full house each one speaks less often. */
  crowd = 1
  bed = { x: 32, back: 0 }
  readonly water: boolean
  private flip = false; private tx: number; private ty: number
  private from = 0; private last = 0; private clock = 0; private next = 0; private speakAt = 0; private quiet = 0; private drowsy = DROWSY
  private act?: Activity; private food?: FoodId

  constructor(readonly kind: PetKind, public type: string, x: number, now: number, private sound: (id: SoundId, pitch?: number) => void, private changed: (mode: Mode) => void = () => {}) {
    this.water = IN_WATER.has(kind)
    this.x = this.tx = x
    this.y = this.ty = this.water ? 30 + (x * 7) % 34 : FLOOR
    this.from = this.quiet = this.clock = now
    this.next = now + 1 + Math.random() * 4
    this.speakAt = now + 5 + Math.random() * 8
    this.drowsy = DROWSY * (1 + Math.random())
  }
  private say = (id: SoundId, p = 1) => this.sound(id, p * pitchOf(this.kind, this.type))
  private set(mode: Mode, now: number) { const was = this.mode; this.mode = mode; this.from = now; this.last = 0; if (was !== mode) this.changed(mode) }
  get activity() { return this.mode === 'act' ? this.act : undefined }
  get resting() { return this.mode === 'sleep' || this.mode === 'tobed' }
  private wake(now: number) {
    this.quiet = now
    if (this.mode === 'act') { this.x = 84; this.y = this.water ? SEA : FLOOR }
    if (this.mode === 'sleep' && !this.water) this.y = FLOOR
  }
  goto(x: number, y: number, now: number) {
    this.wake(now)
    this.tx = Math.min(148, Math.max(20, x)); this.ty = this.water ? Math.min(66, Math.max(26, y)) : FLOOR
    if (this.still) { this.x = this.tx; this.y = this.ty }
    this.set('move', now)
  }
  sleep(now: number) {
    this.wake(now); this.tx = this.bed.x; this.ty = this.water ? 66 - this.bed.back : FLOOR
    if (this.still) { this.x = this.tx; this.y = this.ty }
    this.set('tobed', now)
  }
  love(now: number) { this.wake(now); this.say(VOICE[this.kind].happy); this.set('love', now) }
  wash(now: number) { this.wake(now); this.say('splash'); this.set('wash', now) }
  feed(now: number, food?: FoodId) { this.wake(now); this.food = food; this.set('eat', now) }
  call(now: number) {
    this.wake(now)
    const all = VOICE[this.kind].hello
    this.say(this.type === 'husky' && Math.random() < 0.5 ? 'howl' : all[Math.floor(Math.random() * all.length)]!)
    this.set('speak', now)
  }
  play(id: string, now: number) {
    const act = ACTIVITIES[this.kind].find((a) => a.id === id)
    if (!act) return
    this.wake(now); this.act = act
    if (this.still) this.say(VOICE[this.kind].hello[0]!)
    this.set('act', now)
  }
  hit(x: number, y: number) { return Math.abs(x - this.x) < 16 && Math.abs(y - (this.water ? this.y : this.y - 13)) < 17 }

  /** Take the next step. Called before drawing, so that everyone has moved before anyone is drawn. */
  step(now: number) {
    const t = now - this.from, dt = Math.min(0.2, Math.max(0, now - this.clock))
    this.clock = now
    const ends: Partial<Record<Mode, number>> = { act: this.still ? 4 : this.act?.secs, speak: 1.2, love: 2.3, wash: 2.6 }
    if (t >= (ends[this.mode] ?? Infinity)) {
      if (this.mode === 'act') { this.x = 84; this.y = this.water ? SEA : FLOOR; this.quiet = now }
      this.next = now + 1.5 + Math.random() * 3
      this.set('idle', now)
    } else if (this.mode === 'eat' && t > 3) { this.say(VOICE[this.kind].happy); this.set('love', now) }
    else if (this.mode === 'move' || this.mode === 'tobed') {
      const dx = this.tx - this.x, dy = this.ty - this.y, far = Math.hypot(dx, dy), v = (this.water ? this.kind === 'turtle' ? 16 : 26 : HOPS.has(this.kind) ? 34 : 28) * dt
      if (Math.abs(dx) > 1) this.flip = dx > 0
      if (far <= v + 0.5) { this.x = this.tx; this.y = this.ty; this.next = now + 2 + Math.random() * 5; this.set(this.mode === 'tobed' ? 'sleep' : 'idle', now) }
      else { this.x += dx / far * v; this.y += dy / far * v }
    } else if (this.mode === 'idle' && !this.still) {
      if (now - this.quiet > this.drowsy) this.sleep(now)
      else if (now > this.speakAt) { this.speakAt = now + (11 + Math.random() * 12) * this.crowd; const q = this.quiet; this.call(now); this.quiet = q }
      else if (now > this.next) { this.tx = 24 + Math.random() * 120; this.ty = this.water ? 28 + Math.random() * 38 : FLOOR; this.set('move', now) }
    }
  }

  /** `beds` says whether an empty bed is shown too. */
  draw(g: G, now: number, beds: boolean) {
    const t = now - this.from
    const act = this.activity
    // Held still, it shows the middle of what it does, without the sounds that go with the rest.
    const s = new Stage(g, act && this.still ? act.secs * 0.55 : t, act && this.still ? act.secs * 0.55 : this.last, this.kind, this.type, this.worn, this.say)
    this.last = t
    if (act) return act.run(s)
    if (this.mode === 'sleep') return this.asleep(s, t)
    if (beds || this.mode === 'tobed') { this.basket(s, false); this.basket(s, true) }
    const moving = !this.still, cy = this.water ? this.y : this.y - 13
    let pose: Pose = { x: this.x, y: this.y, flip: this.flip }
    if (this.mode === 'move' || this.mode === 'tobed') {
      const dy = this.ty - this.y
      pose = this.water ? { ...pose, y: this.y + Math.sin(now * 6), rot: (this.flip ? 1 : -1) * Math.max(-0.3, Math.min(0.3, dy / 60)) }
        : HOPS.has(this.kind) ? { ...pose, y: this.y - Math.abs(Math.sin(t * 6)) * 8 } : { ...pose, step: t * 6 }
    } else if (this.mode === 'idle') pose = { ...pose, y: this.y + (this.water && moving ? Math.sin(now * 2.4 + this.bed.x) * 2.5 : 0), sy: this.water || !moving ? 1 : 1 - (Math.floor(now * 1.6 + this.bed.x) % 2) * 0.035, asleep: moving && (now + this.bed.x) % 3.7 < 0.16 }
    else if (this.mode === 'speak') pose = { ...pose, y: this.y - (moving ? Math.abs(Math.sin(t * 9)) * (this.water ? 2 : 3) : 0) }
    else if (this.mode === 'love') pose = { ...pose, asleep: true, rot: moving ? Math.sin(t * 7) * 0.09 : 0 }
    else if (this.mode === 'wash') pose = { ...pose, asleep: true, rot: moving ? Math.sin(t * 16) * 0.07 : 0 }
    else if (this.mode === 'eat') pose = { ...pose, flip: true, rot: moving && Math.floor(t * 4) % 2 ? 0.16 : 0.04 }
    s.pet(pose)
    if (this.mode === 'speak') {
      const side = this.x > 120 ? -22 : 14, up = moving ? t * 5 : 0, top = this.water ? this.y - 6 : this.y - 24
      s.note(this.x + side, top - up); if (t > 0.25) s.note(this.x + side + 6, top + 5 - up, '#6d55b5')
    }
    if (this.mode === 'love') for (const i of range(4)) s.heart(this.x - 18 + i * 10, cy - 10 - (moving ? saw(t + i * 0.45, 1.6) : 0.4) * 24, i % 2 ? '#f58fae' : '#ee5f82')
    if (this.mode === 'wash') { s.every(0.8, 'bubbles', 1, 0.3, 2.4); for (const i of range(9)) s.bubble(this.x + (rnd(i) - 0.5) * 38, cy + 14 - (moving ? saw(t + i * 0.23, 1.3) : rnd(i + 4)) * 32, 2 + (i % 3)) }
    if (this.mode === 'eat') {
      s.every(0.75, 'munch', 1, 0, 2.6)
      const bx = Math.min(156, this.x + 16), by = this.water ? this.y + 8 : FLOOR
      if (this.food) { g.save(); g.translate(Math.round(bx - 7), Math.round(by - 15)); paint(g, foodPixels(this.food)); g.restore() }
      else { s.r(bx - 5, by - 8, 11, 3, '#b9743f'); s.r(bx - 7, by - 5, 15, 4, '#7a9fe0'); s.r(bx - 5, by - 1, 11, 2, '#5b80c4') }
      if (moving) for (const i of range(4)) { const p = saw(t + i * 0.2, 0.5); s.r(bx + (rnd(i) - 0.5) * 22 * p, by - 9 - arc(p, 9), 1, 1, '#b9743f') }
    }
  }
  private asleep(s: Stage, t: number) {
    const { x, back } = this.bed, b = this.still ? 0 : Math.sin(t * 2) * 0.03
    this.basket(s, false)
    s.pet({ x, y: (this.water ? 68 : FLOOR - 1) - back, asleep: true, sy: 0.84 + b, sx: 1.03 - b, shadow: false, clip: FLOOR - back })
    this.basket(s, true)
    if (t > 0.6 || this.still) for (const i of range(3)) { const p = this.still ? 0.3 + i * 0.25 : saw(t / 3 + i / 3, 1); s.art(i === 1 ? ['####', '..#.', '.#..', '####'] : ['###', '.#.', '###'], x + 12 + p * 14, 60 - back - p * 32, { '#': this.water ? '#ffffff' : '#7a5a9e' }) }
    s.every(3.2 * this.crowd, VOICE[this.kind].sleep, 0.9, 1)
  }
  /** Its own bed: a soft basket on land, an open shell in the tank. Drawn in two parts, so that a pet lies in it. */
  private basket(s: Stage, front: boolean) {
    const [dark, mid, soft] = BEDS[this.kind], { x, back } = this.bed
    s.g.save(); s.g.translate(0, -back)
    if (this.water) {
      if (!front) {
        // An open shell: ribs that fan out from the hinge.
        for (let j = 0; j < 26; j++) for (let i = -18; i <= 18; i++) {
          const q = Math.atan2(i, 26 - j + 6), rib = (q / 1.1 + 1) * 4.5, reach = 29 + Math.abs(Math.sin(rib * Math.PI)) * 2.5
          if (Math.hypot(i, 32 - j) < reach && Math.abs(q) < 1.05) s.r(x + i, 54 + j, 1, 1, Math.abs(rib - Math.round(rib)) < 0.14 ? dark : mid)
        }
      }
      else { s.r(x - 18, 78, 36, 5, mid); s.r(x - 15, 83, 30, 3, dark); s.r(x - 18, 78, 36, 1, soft) }
    } else if (!front) { s.r(x - 17, 73, 34, 12, dark); s.r(x - 15, 71, 30, 2, dark); s.r(x - 14, 75, 28, 9, soft) }
    else { s.r(x - 19, 80, 38, 7, mid); s.r(x - 17, 87, 34, 2, dark); s.r(x - 19, 80, 38, 1, soft); for (const o of [-12, -4, 4, 12]) s.r(x + o - 1, 83, 2, 2, soft) }
    s.g.restore()
  }
}
