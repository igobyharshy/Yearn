import { useSyncExternalStore } from 'react'

/** Every sound, made on the device with Web Audio: no recordings, nothing to download. */
type Ctx = BaseAudioContext
interface Voice { type?: OscillatorType; /** pitch as [seconds, hertz] */ f: [number, number][]; len: number; gain?: number; attack?: number
  band?: [number, number][]; q?: number; /** a rattle: how fast, how deep */ trem?: [number, number]; vib?: [number, number]; noise?: number; at?: number }

let noiseBuffer: AudioBuffer | undefined
function noise(c: Ctx) {
  if (noiseBuffer?.sampleRate !== c.sampleRate) {
    noiseBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = noiseBuffer.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const n = c.createBufferSource()
  n.buffer = noiseBuffer!; n.loop = true
  return n
}
function curve(p: AudioParam, t: number, points: [number, number][], by = 1) {
  points.forEach(([s, v], i) => (i ? p.linearRampToValueAtTime(v * by, t + s) : p.setValueAtTime(v * by, t + s)))
}
function voice(c: Ctx, out: AudioNode, t0: number, v: Voice, pitch: number) {
  const t = t0 + (v.at ?? 0), end = t + v.len
  const env = c.createGain()
  const peak = v.gain ?? 0.3
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(peak, t + (v.attack ?? 0.02))
  env.gain.setValueAtTime(peak, t + Math.max(v.attack ?? 0.02, v.len * 0.55))
  env.gain.exponentialRampToValueAtTime(0.0001, end)
  env.connect(out)
  let into: AudioNode = env
  if (v.trem) {
    const g = c.createGain(), o = c.createOscillator(), d = c.createGain()
    g.gain.value = 1 - v.trem[1] / 2; o.frequency.value = v.trem[0]; d.gain.value = v.trem[1] / 2
    o.connect(d).connect(g.gain); o.start(t); o.stop(end); g.connect(into); into = g
  }
  if (v.band) {
    const b = c.createBiquadFilter()
    b.type = 'bandpass'; b.Q.value = v.q ?? 2; curve(b.frequency, t, v.band, Math.sqrt(pitch)); b.connect(into); into = b
  }
  if (v.noise !== 1) {
    const o = c.createOscillator(), g = c.createGain()
    o.type = v.type ?? 'sine'; g.gain.value = 1 - (v.noise ?? 0); curve(o.frequency, t, v.f, pitch)
    if (v.vib) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = v.vib[0]; d.gain.value = v.vib[1]; l.connect(d).connect(o.frequency); l.start(t); l.stop(end) }
    o.connect(g).connect(into); o.start(t); o.stop(end)
  }
  if (v.noise) { const n = noise(c), g = c.createGain(); g.gain.value = v.noise; n.connect(g).connect(into); n.start(t); n.stop(end) }
}

const blip = (at: number, from: number, to: number, len = 0.09, gain = 0.2): Voice => ({ at, f: [[0, from], [len, to]], len, gain, attack: 0.008 })
const bark = (at: number, p = 1): Voice => ({ at, type: 'sawtooth', f: [[0, 330 * p], [0.04, 520 * p], [0.16, 210 * p]], len: 0.17, gain: 1, attack: 0.006, band: [[0, 700], [0.05, 1250], [0.16, 600]], q: 1.3, noise: 0.22 })
const meow = (len: number, p = 1): Voice => ({ type: 'sawtooth', f: [[0, 480 * p], [len * 0.3, 760 * p], [len * 0.6, 690 * p], [len, 420 * p]], len, gain: 0.85, attack: 0.05, band: [[0, 750], [len * 0.35, 1900], [len, 850]], q: 2.6, vib: [6, 10] })

export const SOUNDS = {
  meow: [meow(0.62)], mew: [meow(0.3, 1.35)],
  purr: [0, 1.05].flatMap((at): Voice[] => [
    { at, f: [], noise: 1, len: 0.95, gain: 1, attack: 0.25, band: [[0, 260], [0.95, 330]], q: 1.2, trem: [25, 1] },
    { at, type: 'sawtooth', f: [[0, 52], [0.95, 58]], len: 0.95, gain: 0.25, attack: 0.25, trem: [25, 1] }]),
  bark: [bark(0)], woof: [bark(0), bark(0.24, 1.08)],
  pant: [0, 0.22, 0.44, 0.66].map((at): Voice => ({ at, f: [], noise: 1, len: 0.14, gain: 0.35, attack: 0.04, band: [[0, 1500], [0.14, 2300]], q: 1 })),
  howl: [{ type: 'triangle', f: [[0, 300], [0.35, 560], [1.1, 540], [1.5, 330]], len: 1.5, gain: 0.4, attack: 0.12, vib: [5, 7] }],
  sniff: [0, 0.16, 0.32].map((at): Voice => ({ at, f: [], noise: 1, len: 0.1, gain: 0.35, attack: 0.03, band: [[0, 2600], [0.1, 3600]], q: 1.5 })),
  bunny: [blip(0, 950, 1250, 0.07, 0.16), blip(0.12, 1050, 1350, 0.07, 0.16), blip(0.3, 900, 1150, 0.09, 0.14)],
  squeak: [blip(0, 2300, 3200, 0.07, 0.15), blip(0.11, 2500, 3400, 0.07, 0.15), blip(0.22, 2300, 2900, 0.09, 0.13)],
  yip: [0, 0.2].map((at): Voice => ({ at, type: 'sawtooth', f: [[0, 700], [0.05, 1150], [0.13, 650]], len: 0.14, gain: 0.75, attack: 0.008, band: [[0, 1300], [0.13, 1900]], q: 2 })),
  rawr: [{ type: 'sawtooth', f: [[0, 120], [0.25, 175], [0.75, 95]], len: 0.8, gain: 1, attack: 0.08, band: [[0, 420], [0.3, 800], [0.8, 380]], q: 1.4, trem: [28, 0.6], noise: 0.15 }],
  honk: [0, 0.2, 0.4].map((at, i): Voice => ({ at, type: 'square', f: [[0, 330 + i * 30], [0.15, 370 + i * 30]], len: 0.17, gain: 0.55, attack: 0.02, band: [[0, 1000], [0.17, 1400]], q: 1.6, trem: [45, 0.7] })),
  ribbit: [
    { type: 'sawtooth', f: [[0, 190], [0.16, 230]], len: 0.17, gain: 1, band: [[0, 700], [0.16, 1000]], q: 3, trem: [38, 1] },
    { at: 0.22, type: 'sawtooth', f: [[0, 230], [0.2, 330]], len: 0.22, gain: 1, band: [[0, 900], [0.2, 1700]], q: 3, trem: [44, 1] }],
  bubbles: [blip(0, 380, 820), blip(0.13, 480, 1000), blip(0.24, 620, 1300, 0.07)],
  blorp: [{ f: [[0, 170], [0.1, 330], [0.24, 150]], len: 0.26, gain: 0.45, attack: 0.02, vib: [18, 30] }, blip(0.3, 300, 620)],
  chime: [[0, 1046], [0.14, 1318], [0.28, 1568]].map(([at, f]): Voice => ({ at, f: [[0, f!], [0.8, f!]], len: 0.8, gain: 0.14, attack: 0.02 })),
  coo: [{ f: [[0, 720], [0.12, 1050], [0.28, 860]], len: 0.3, gain: 0.25, attack: 0.03, vib: [9, 25] }, blip(0.36, 600, 1100, 0.08, 0.12)],
  puff: [{ f: [], noise: 1, len: 0.45, gain: 0.35, attack: 0.3, band: [[0, 500], [0.45, 1800]], q: 1.5 }, { at: 0.1, f: [[0, 300], [0.35, 760]], len: 0.36, gain: 0.2 }],
  pfft: [{ f: [], noise: 1, len: 0.7, gain: 0.4, attack: 0.01, band: [[0, 2400], [0.7, 500]], q: 2, trem: [30, 0.7] }],
  turtle: [{ type: 'triangle', f: [[0, 210], [0.3, 290], [0.7, 190]], len: 0.75, gain: 0.45, attack: 0.1, vib: [5, 6] }],
  munch: [0, 0.2, 0.4].map((at): Voice => ({ at, f: [], noise: 1, len: 0.09, gain: 0.6, attack: 0.005, band: [[0, 1700], [0.09, 700]], q: 1.2 })),
  snore: [{ f: [], noise: 1, len: 1.1, gain: 1, attack: 0.5, band: [[0, 320], [0.6, 620], [1.1, 300]], q: 1.4, trem: [22, 0.5] }],
  hop: [blip(0, 260, 520, 0.09, 0.16)], step: [{ f: [], noise: 1, len: 0.04, gain: 0.1, attack: 0.004, band: [[0, 900], [0.04, 500]] }],
  bounce: [blip(0, 420, 190, 0.09, 0.28)], wheel: [blip(0, 1500, 1750, 0.05, 0.05)],
  rustle: [0, 0.08, 0.19].map((at): Voice => ({ at, f: [], noise: 1, len: 0.12, gain: 0.3, attack: 0.01, band: [[0, 3200], [0.12, 4600]], q: 0.8 })),
  whoosh: [{ f: [], noise: 1, len: 0.5, gain: 0.3, attack: 0.2, band: [[0, 500], [0.25, 1700], [0.5, 600]], q: 1.2 }],
  pop: [blip(0, 500, 1400, 0.05, 0.25)], splash: [{ f: [], noise: 1, len: 0.3, gain: 0.3, attack: 0.008, band: [[0, 2200], [0.3, 700]], q: 0.8 }],
  sparkle: [blip(0, 1568, 1568, 0.12, 0.1), blip(0.08, 2093, 2093, 0.16, 0.1), blip(0.16, 2637, 2637, 0.22, 0.09)],
  tune: ([[0, 523], [0.25, 659], [0.5, 784], [0.75, 659], [1, 698], [1.25, 587], [1.5, 523]] as const).map(([at, f]): Voice => ({ at, type: 'triangle', f: [[0, f], [0.2, f]], len: 0.22, gain: 0.16 })),
} satisfies Record<string, Voice[]>
export type SoundId = keyof typeof SOUNDS

function render(c: Ctx, out: AudioNode, id: SoundId, pitch = 1, at = c.currentTime) {
  for (const v of SOUNDS[id]) voice(c, out, at + 0.01, v, pitch)
}

/** Whether pets may be heard is about this device, so it stays on it. */
const KEY = 'yearn.petSounds'
let on = localStorage.getItem(KEY) !== 'off'
const listeners = new Set<() => void>()
export function useSounds(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => on), (next) => {
    on = next
    if (on) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, 'off')
    listeners.forEach((f) => f())
  }]
}

let ctx: AudioContext | undefined, out: AudioNode | undefined
/** Browsers only allow sound after a press, so this is called from one. Until then the pets are silent. */
export function wakeSounds() {
  if (!on || !('AudioContext' in window)) return
  if (!ctx) {
    ctx = new AudioContext()
    const volume = ctx.createGain()
    volume.gain.value = 0.5
    volume.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
    out = volume
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}
export function play(id: SoundId, pitch = 1) {
  if (on && ctx?.state === 'running' && !document.hidden) render(ctx, out!, id, pitch)
}
