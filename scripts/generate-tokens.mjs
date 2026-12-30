// Generates src/design/tokens.css: colour roles for the five colours in both styles, spring curves, and shapes to clip with.
// Run `npm run tokens` after changing a seed in src/design/accents.ts. Never edit tokens.css by hand.
import { writeFileSync } from 'node:fs'
import { DynamicScheme, Hct, MaterialDynamicColors, SchemeTonalSpot, TonalPalette, Variant, argbFromHex, hexFromArgb }
  from '@material/material-color-utilities'
import { ACCENTS, DEFAULT_ACCENT } from '../src/design/accents'
import { radii } from '../src/design/shapes'

const colors = new MaterialDynamicColors()
const roles = ['surface', 'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh',
  'surfaceContainerHighest', 'onSurface', 'onSurfaceVariant', 'outline', 'outlineVariant', 'inverseSurface',
  'inverseOnSurface', 'inversePrimary', 'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer', 'secondary',
  'secondaryContainer', 'onSecondaryContainer', 'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer']
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const tone = (hue, chroma, t) => hexFromArgb(TonalPalette.fromHueAndChroma(hue, chroma).tone(t))
const print = (o) => Object.entries(o).map(([k, v]) => `--${k in ROLE ? `md-sys-color-${kebab(k)}` : k}:${v}`).join(';')
const ROLE = Object.fromEntries(roles.map((r) => [r, 1]))

const hueOf = (hex) => Hct.fromInt(argbFromHex(hex)).hue
const blend = (a, b, share) => `#${[1, 3, 5].map((i) => Math.round(Number.parseInt(a.slice(i, i + 2), 16) * (1 - share) + Number.parseInt(b.slice(i, i + 2), 16) * share).toString(16).padStart(2, '0')).join('')}`
const gradient = ([from, to], angle = 140) => `linear-gradient(${angle}deg,${from},${to})`

/** Crimson, or a plain red where crimson would look like you or your partner. */
const errorHue = (a) => (a.id === 'pink' || a.id === 'blue' || a.id === 'lavender' ? 27 : 12)

/** Standard: Material 3's own schemes, with your partner's hue in place of the third colour. Its fills are plain. */
function standard(a, isDark, contrast) {
  const you = Hct.fromInt(argbFromHex(a.light.accent))
  const them = hueOf(a.them)
  const base = new SchemeTonalSpot(you, isDark, contrast)
  const s = new DynamicScheme({
    sourceColorHct: you, variant: Variant.TONAL_SPOT, isDark, contrastLevel: contrast,
    primaryPalette: base.primaryPalette, secondaryPalette: base.secondaryPalette, neutralPalette: base.neutralPalette, neutralVariantPalette: base.neutralVariantPalette,
    tertiaryPalette: TonalPalette.fromHueAndChroma(them, 40), errorPalette: TonalPalette.fromHueAndChroma(errorHue(a), 84),
  })
  const out = Object.fromEntries(roles.map((r) => [r, hexFromArgb(colors[r]().getArgb(s))]))
  const wall = isDark ? out.surface : out.surfaceContainerLow
  return { ...out, wall, 'wall-end': wall, 'them-vivid': tone(them, 56, isDark ? 80 : 70),
    'wall-fill': wall, fill: out.primary, 'on-fill': out.onPrimary, 'you-fill': out.primaryContainer, 'them-fill': out.tertiaryContainer, swatch: gradient((isDark ? a.dark : a.light).hero, 135),
  }
}

/**
 * Hearts that open out like ripples, each further from the last and fainter, in white on a gradient. One picture, so it
 * never gets in the way of what is on the tile. They start at 50% and 65% of it: base.css counts on that.
 */
function hearts(opacity) {
  const heart = 'M0,8.5C-10,2,-10,-7,-4.5,-7C-1.5,-7,0,-4,0,-4S1.5,-7,4.5,-7C10,-7,10,2,0,8.5z'
  const sizes = [2.6]
  while (sizes.length < 8) sizes.push(sizes.at(-1) * 1.36 + 1.3)
  const lines = sizes.map((s, i) => `<path vector-effect='non-scaling-stroke' opacity='${(0.95 - i * 0.09).toFixed(2)}' transform='translate(560,845) rotate(10) scale(${s.toFixed(2)})' d='${heart}'/>`).join('')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1120 1300' fill='none' stroke='#fff' stroke-opacity='${opacity}' stroke-width='1.6'>${lines}</svg>`
  return `url("data:image/svg+xml,${svg.replace(/[<>#]/g, encodeURIComponent)}")`
}

/**
 * Playful: soft tiles on a pastel wall, and gradients on what matters. Everything on a tile is a tone of that tile, never
 * grey.
 */
function playful(a, isDark) {
  const c = isDark ? a.dark : a.light
  const h = hueOf(a.light.accent), p = hueOf(a.them), e = errorHue(a)
  const main = (chroma, t) => tone(h, chroma, t)
  const you = isDark ? [blend(...c.hero, 0.35), c.hero[1]] : [blend(...c.hero, 0.12), blend(...c.hero, 0.6)]
  const them = isDark ? [tone(p, 26, 38), tone(p, 26, 25)] : [blend(a.them, '#ffffff', 0.55), a.them]
  const shared = {
    surface: c.wall[0], surfaceContainerLow: c.card, surfaceContainer: c.card, surfaceContainerHigh: c.chip,
    onSurface: c.ink, onSurfaceVariant: c.soft, primary: c.accent,
    wall: c.wall[0], 'wall-end': c.wall[1], 'pane-tile': c.card, 'on-fill': c.onFill,
    'wall-fill': gradient(c.wall, 170), fill: gradient(c.fill, 135), 'you-fill': gradient(you), 'them-fill': gradient(them),
  }
  if (!isDark) return { ...shared,
    surfaceContainerLowest: '#ffffff', surfaceContainerHighest: blend(c.chip, c.hero[1], 0.28),
    outline: main(20, 48), outlineVariant: blend(c.chip, c.hero[1], 0.4),
    inverseSurface: main(24, 16), inverseOnSurface: main(16, 92), inversePrimary: main(44, 82),
    onPrimary: '#ffffff', primaryContainer: blend(...c.hero, 0.25), onPrimaryContainer: c.ink,
    secondary: main(40, 34), secondaryContainer: blend(c.chip, c.hero[1], 0.2), onSecondaryContainer: c.ink,
    tertiary: tone(p, 46, 34), onTertiary: '#ffffff', tertiaryContainer: blend(a.them, '#ffffff', 0.25), onTertiaryContainer: tone(p, 32, 14),
    error: tone(e, 80, 36), onError: '#ffffff', errorContainer: tone(e, 30, 90), onErrorContainer: tone(e, 60, 18),
    'them-vivid': a.them,
  }
  return { ...shared,
    surfaceContainerLowest: blend(c.card, '#000000', 0.25), surfaceContainerHighest: blend(c.chip, c.ink, 0.12),
    outline: main(20, 62), outlineVariant: blend(c.chip, c.ink, 0.12),
    inverseSurface: main(18, 90), inverseOnSurface: main(24, 14), inversePrimary: main(56, 36),
    onPrimary: c.onFill, primaryContainer: blend(...c.hero, 0.6), onPrimaryContainer: c.ink,
    secondary: main(36, 80), secondaryContainer: blend(c.chip, c.hero[0], 0.3), onSecondaryContainer: c.ink,
    tertiary: tone(p, 40, 82), onTertiary: tone(p, 40, 14), tertiaryContainer: tone(p, 26, 32), onTertiaryContainer: tone(p, 20, 94),
    error: tone(e, 50, 80), onError: tone(e, 60, 16), errorContainer: tone(e, 56, 32), onErrorContainer: tone(e, 26, 93),
    'them-vivid': tone(p, 48, 78),
  }
}
/** The one tile a page is about: the strongest gradient, with hearts. Its quiet words are full ink, because its far end is strong. */
function deep(a, isDark) {
  const c = isDark ? a.dark : a.light
  const middle = blend(...c.hero, 0.5)
  const h = hueOf(a.light.accent)
  const chip = (share) => blend(middle, isDark ? '#000000' : '#ffffff', share)
  return {
    tile: middle, 'tile-gradient': gradient(c.hero), onSurface: c.ink, onSurfaceVariant: c.ink,
    primary: isDark ? c.ink : tone(h, 40, 17), onPrimary: isDark ? tone(h, 40, 17) : '#ffffff',
    surfaceContainerHigh: chip(isDark ? 0.3 : 0.72), surfaceContainerHighest: chip(isDark ? 0.42 : 0.86), outline: c.ink, outlineVariant: chip(isDark ? 0.5 : 0.9),
    error: tone(errorHue(a), 60, isDark ? 92 : 17),
  }
}

/** A spring as a CSS linear() easing, with the time it takes to settle. */
function spring(name, damping, stiffness) {
  const w = Math.sqrt(stiffness)
  const x = damping < 1
    ? (t) => { const wd = w * Math.sqrt(1 - damping ** 2)
      return 1 - Math.exp(-damping * w * t) * (Math.cos(wd * t) + (damping * w / wd) * Math.sin(wd * t)) }
    : (t) => 1 - Math.exp(-w * t) * (1 + w * t)
  let end = 0
  for (let t = 0; t < 3; t += 0.001) if (Math.abs(1 - x(t)) > 0.002) end = t
  const steps = 40
  const points = Array.from({ length: steps + 1 }, (_, i) => i === steps ? 1 : +x((i / steps) * end).toFixed(4))
  return `  --spring-${name}: linear(${points.join(', ')});\n  --spring-${name}-ms: ${Math.round(end * 1000)}ms;`
}
const springs = [
  // Material 3 Expressive motion scheme. Spatial springs move things and may overshoot. Effects springs fade things and may not.
  spring('spatial-fast', 0.6, 800), spring('spatial', 0.8, 380), spring('spatial-slow', 0.8, 200),
  spring('effects-fast', 1, 3800), spring('effects', 1, 1600), spring('effects-slow', 1, 800),
].join('\n')

/** Our shapes as polygons, to cut a photo or a badge with `clip-path`. */
const clips = ['clover', 'cookie', 'sunny', 'flower', 'burst'].map((name) => {
  const r = radii(name)
  const points = r.map((v, i) => { const a = (i / r.length) * Math.PI * 2; return `${(50 + Math.sin(a) * v * 50).toFixed(1)}% ${(50 - Math.cos(a) * v * 50).toFixed(1)}%` })
  return `  --clip-${name}: polygon(${points.join(',')});`
}).join('\n')

/** For the root, and for anything inside that shows another accent, such as a swatch in Settings. */
const on = (root, a, tail = '') => `:root${root}[data-accent='${a}']${tail},:root${root} [data-accent='${a}']${tail}`
const DARK = "[data-theme='dark']"
const PLAY = "[data-style='playful']"
const MORE = "[data-contrast='more']"
const TILE = " [data-tone='deep']"
const accents = ACCENTS.map((a) => [
  `/* ${a.label} */`,
  `${on('', a.id)}{${print(standard(a, false, 0))}}`,
  `${on(DARK, a.id)}{${print(standard(a, true, 0))}}`,
  `${on(PLAY, a.id)}{${print(playful(a, false))}}`,
  `${on(PLAY + DARK, a.id)}{${print(playful(a, true))}}`,
  `${on(PLAY, a.id, TILE)}{${print(deep(a, false))}}`,
  `${on(PLAY + DARK, a.id, TILE)}{${print(deep(a, true))}}`,
  `${on(MORE, a.id)}{${print(standard(a, false, 1))}}`,
  `${on(MORE + DARK, a.id)}{${print(standard(a, true, 1))}}`,
].join('\n')).join('\n')

writeFileSync('src/design/tokens.css', `/* Generated by scripts/generate-tokens.mjs. Do not edit by hand. */
:root {
  color-scheme: light;
  --hearts: ${hearts(0.75)};
${springs}
${clips}
}
:root[data-theme='dark'] { color-scheme: dark; --hearts: ${hearts(0.32)}; }
${accents}
`)

// Set before the first paint by public/theme.js, which cannot import anything.
const walls = Object.fromEntries(ACCENTS.map((a) => [a.id, [playful(a, false).wall, playful(a, true).wall]]))
console.log('Wrote src/design/tokens.css. Wall of the default accent:', walls[DEFAULT_ACCENT].join(', '))
