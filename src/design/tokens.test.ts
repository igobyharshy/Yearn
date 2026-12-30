import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS } from './accents'

const css = readFileSync('src/design/tokens.css', 'utf8')
type Colours = Record<string, string>

/** What one block of tokens.css sets, found by the start of its selector. */
function block(root: string, accent: string, tail = ''): Colours {
  const selector = `:root${root}[data-accent='${accent}']${tail}`
  const found: Colours = {}
  for (const [, selectors, body] of css.matchAll(/^(:root[^{]+)\{([^}]+)\}/gm)) {
    if (!selectors!.split(',').includes(selector)) continue
    for (const line of body!.split(';')) { const [k, v] = line.split(':'); found[k!.trim().replace(/^--(md-sys-color-)?/, '')] = v! }
  }
  // Both ends of a gradient are colours that words stand on.
  for (const [name, value] of Object.entries(found)) if (value.startsWith('linear-gradient')) value.match(/#[0-9a-f]{6}/g)!.forEach((hex, i) => { found[`${name}-${i ? 'to' : 'from'}`] = hex })
  if (!Object.keys(found).length) throw new Error(`No colours for ${selector}`)
  return found
}
const DARK = "[data-theme='dark']"
const PLAY = "[data-style='playful']"
const MORE = "[data-contrast='more']"
const DEEP = " [data-tone='deep']"

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
const light = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }
/** color-mix(in srgb, a share, b), as base.css does for the softer words on a coloured tile. */
const mix = (a: string, share: number, b: string) => `#${channels(a).map((v, i) => Math.round(v * share + channels(b)[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`

/** Everything we write, and what we write it on. */
function pairs(c: Colours, on: string[]): [string, number][] {
  const list: [string, string, string][] = on.flatMap((s) => [['on-surface', c['on-surface']!, c[s]!], ['on-surface-variant', c['on-surface-variant']!, c[s]!], ['primary', c.primary!, c[s]!]].map(([n, a, b]) => [`${n} on ${s}`, a!, b!] as [string, string, string]))
  for (const role of ['primary', 'tertiary', 'error']) list.push([`on-${role}`, c[`on-${role}`]!, c[role]!])
  for (const role of ['primary', 'secondary', 'tertiary', 'error']) {
    const ink = c[`on-${role}-container`]!, tile = c[`${role}-container`]!
    list.push([`${role} container`, ink, tile])
    if (role === 'primary' || role === 'tertiary') list.push([`softer words on a ${role} tile`, mix(ink, 0.84, tile), tile], [`words on a chip on a ${role} tile`, ink, mix(ink, 0.16, tile)])
  }
  for (const end of ['from', 'to']) for (const [ink, tile] of [['on-fill', 'fill'], ['on-primary-container', 'you-fill'], ['on-tertiary-container', 'them-fill']] as const) {
    if (!c[`${tile}-${end}`]) continue
    list.push([`${tile}, ${end}`, c[ink]!, c[`${tile}-${end}`]!])
    if (tile !== 'fill') list.push([`softer words on ${tile}, ${end}`, mix(c[ink]!, 0.84, c[`${tile === 'you-fill' ? 'primary' : 'tertiary'}-container`]!), c[`${tile}-${end}`]!])
  }
  return list.map(([name, a, b]) => [name, contrast(a, b)])
}
const tooLow = (c: Colours, on: string[], floor = 4.5) => pairs(c, on).filter(([n, r]) => r < (/softer|chip/.test(n) ? 4.5 : floor)).map(([n, r]) => `${n}: ${r.toFixed(2)}`)

describe.each(ACCENTS.map((a) => a.id))('%s can be read', (id) => {
  const surfaces = ['surface', 'surface-container-lowest', 'surface-container-low', 'surface-container', 'surface-container-high']
  it('in Standard', () => {
    expect(tooLow(block('', id), surfaces)).toEqual([])
    expect(tooLow(block(DARK, id), surfaces)).toEqual([])
  })
  it('in Playful, on the wall, on a tile and on a chip', () => {
    expect(tooLow(block(PLAY, id), ['wall', 'wall-fill-to', 'pane-tile', 'surface-container-high'])).toEqual([])
    expect(tooLow(block(PLAY + DARK, id), ['wall', 'wall-fill-to', 'pane-tile', 'surface-container-high'])).toEqual([])
  })
  it('on a deep tile', () => {
    expect(tooLow({ ...block(PLAY, id), ...block(PLAY, id, DEEP) }, ['tile', 'tile-gradient-from', 'tile-gradient-to', 'surface-container-high'])).toEqual([])
    expect(tooLow({ ...block(PLAY + DARK, id), ...block(PLAY + DARK, id, DEEP) }, ['tile', 'tile-gradient-from', 'tile-gradient-to', 'surface-container-high'])).toEqual([])
  })
  it('and reads stronger with high contrast on', () => {
    expect(tooLow(block(MORE, id), ['surface', 'surface-container-low'], 7)).toEqual([])
    expect(tooLow(block(MORE + DARK, id), ['surface', 'surface-container-low'], 7)).toEqual([])
  })
})
