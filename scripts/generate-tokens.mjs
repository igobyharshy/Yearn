// Generates src/design/tokens.css: colour roles for the 12 accents in both styles, spring curves, and shapes to clip with.
// Run `npm run tokens` after changing a seed in src/design/accents.ts. Never edit tokens.css by hand.
import { writeFileSync } from 'node:fs'
import { DynamicScheme, Hct, MaterialDynamicColors, SchemeFidelity, SchemeMonochrome, SchemeTonalSpot, TonalPalette, Variant, argbFromHex, hexFromArgb }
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

/** Crimson, or a plain red where crimson would look like you or your partner. */
const errorHue = (a) => (a.id === 'rose' || a.id === 'blue' ? 27 : 12)

/** Standard: Material 3's own schemes, with your partner's hue in place of the third colour. */
function standard(a, isDark, contrast) {
  const you = Hct.fromInt(argbFromHex(a.you))
  const Scheme = a.id === 'mono' ? SchemeMonochrome : a.id === 'midnight' ? SchemeFidelity : SchemeTonalSpot
  const base = new Scheme(you, isDark, contrast)
  const s = new DynamicScheme({
    sourceColorHct: you, variant: a.id === 'mono' ? Variant.MONOCHROME : Variant.TONAL_SPOT, isDark, contrastLevel: contrast,
    primaryPalette: base.primaryPalette, secondaryPalette: base.secondaryPalette, neutralPalette: base.neutralPalette, neutralVariantPalette: base.neutralVariantPalette,
    tertiaryPalette: TonalPalette.fromHueAndChroma(a.them, 40), errorPalette: TonalPalette.fromHueAndChroma(errorHue(a), 84),
  })
  // Monochrome gives the third role tones of its own, which are made for grey.
  const t = new DynamicScheme({ sourceColorHct: you, variant: Variant.TONAL_SPOT, isDark, contrastLevel: contrast, primaryPalette: s.tertiaryPalette, secondaryPalette: s.secondaryPalette, tertiaryPalette: s.tertiaryPalette, neutralPalette: s.neutralPalette, neutralVariantPalette: s.neutralVariantPalette })
  const out = Object.fromEntries(roles.map((r) => [r, hexFromArgb(colors[r]().getArgb(/tertiary/i.test(r) ? t : s))]))
  const c = a.id === 'mono' ? 0 : 48
  return { ...out,
    'you-vivid': tone(you.hue, c, isDark ? 74 : 46), 'on-you-vivid': tone(you.hue, c, isDark ? 14 : 100),
    'them-vivid': tone(a.them, 56, isDark ? 80 : 70), 'on-them-vivid': tone(a.them, 40, 12),
    wall: isDark ? out.surface : out.surfaceContainerLow,
  }
}

/** How strong each hue may be before a whole wall of it is too much. */
const WALL = { mono: 0, slate: 14, midnight: 20, olive: 34, amber: 42, brown: 28, purple: 34, teal: 26, green: 32 }

/**
 * Playful: flat tiles on a coloured wall. Everything on a tile is a tone of that tile, never grey. The dark set doubles as
 * the deep tile of the light one (`data-tone="deep"`), so anything can be put on a deep tile and still be read.
 */
function playful(a, isDark) {
  const { hue: h } = Hct.fromInt(argbFromHex(a.you))
  const p = a.them
  const k = a.id === 'mono' ? 0 : 1
  const wall = WALL[a.id] ?? 38
  const main = (c, t) => tone(h, c * k, t)
  const e = errorHue(a)
  if (!isDark) return {
    surface: main(wall, 80), surfaceContainerLowest: main(4, 99), surfaceContainerLow: main(9, 96), surfaceContainer: main(9, 96),
    surfaceContainerHigh: main(14, 90), surfaceContainerHighest: main(16, 86),
    onSurface: main(22, 12), onSurfaceVariant: main(22, 28), outline: main(20, 46), outlineVariant: main(18, 78),
    inverseSurface: main(24, 16), inverseOnSurface: main(16, 92), inversePrimary: main(44, 82),
    primary: main(56, 34), onPrimary: main(6, 98), primaryContainer: main(30, 88), onPrimaryContainer: main(36, 16),
    secondary: main(40, 34), secondaryContainer: main(24, 86), onSecondaryContainer: main(30, 16),
    tertiary: tone(p, 50, 34), onTertiary: tone(p, 6, 98), tertiaryContainer: tone(p, 46, 84), onTertiaryContainer: tone(p, 36, 15),
    error: tone(e, 80, 36), onError: '#ffffff', errorContainer: tone(e, 30, 90), onErrorContainer: tone(e, 60, 18),
    'you-vivid': main(62, a.id === 'mono' ? 20 : 46), 'on-you-vivid': main(6, 99), 'them-vivid': tone(p, 62, 72), 'on-them-vivid': tone(p, 40, 12),
    wall: main(wall, 80), 'pane-tile': main(9, 96),
  }
  return {
    surface: main(12, 7), surfaceContainerLowest: main(12, 11), surfaceContainerLow: main(16, 17), surfaceContainer: main(16, 17),
    surfaceContainerHigh: main(18, 25), surfaceContainerHighest: main(20, 31),
    onSurface: main(16, 92), onSurfaceVariant: main(20, 77), outline: main(20, 62), outlineVariant: main(18, 36),
    inverseSurface: main(18, 90), inverseOnSurface: main(24, 14), inversePrimary: main(56, 36),
    primary: main(48, 82), onPrimary: main(40, 16), primaryContainer: main(40, 34), onPrimaryContainer: main(20, 94),
    secondary: main(36, 80), secondaryContainer: main(28, 32), onSecondaryContainer: main(18, 93),
    tertiary: tone(p, 46, 82), onTertiary: tone(p, 40, 14), tertiaryContainer: tone(p, 40, 34), onTertiaryContainer: tone(p, 24, 94),
    error: tone(e, 50, 80), onError: tone(e, 60, 16), errorContainer: tone(e, 56, 32), onErrorContainer: tone(e, 26, 93),
    'you-vivid': main(52, 78), 'on-you-vivid': main(40, 12), 'them-vivid': tone(p, 54, 80), 'on-them-vivid': tone(p, 40, 12),
    wall: main(12, 7), 'pane-tile': main(16, 17),
  }
}
/** The deep tile stands out by depth on a light wall, and by strength of colour on a dark one. */
function deep(a, isDark) {
  const { hue: h } = Hct.fromInt(argbFromHex(a.you))
  const k = a.id === 'mono' ? 0 : 1
  const main = (c, t) => tone(h, c * k, t)
  return isDark
    ? { tile: main(38, 27), surfaceContainerHigh: main(38, 35), surfaceContainerHighest: main(38, 41), onSurfaceVariant: main(24, 84), outline: main(30, 68), outlineVariant: main(30, 46) }
    : { tile: main(26, 18), surfaceContainerHigh: main(28, 26), surfaceContainerHighest: main(28, 32) }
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
  `${on(PLAY + DARK, a.id)},${on(PLAY, a.id, TILE)}{${print(playful(a, true))}}`,
  `${on(PLAY, a.id, TILE)}{${print(deep(a, false))}}`,
  `${on(PLAY + DARK, a.id, TILE)}{${print(deep(a, true))}}`,
  `${on(MORE, a.id)}{${print(standard(a, false, 1))}}`,
  `${on(MORE + DARK, a.id)}{${print(standard(a, true, 1))}}`,
].join('\n')).join('\n')

writeFileSync('src/design/tokens.css', `/* Generated by scripts/generate-tokens.mjs. Do not edit by hand. */
:root {
  color-scheme: light;
${springs}
${clips}
}
:root[data-theme='dark'] { color-scheme: dark; }
${accents}
`)

// Set before the first paint by public/theme.js, which cannot import anything.
const walls = Object.fromEntries(ACCENTS.map((a) => [a.id, [playful(a, false).wall, playful(a, true).wall]]))
console.log('Wrote src/design/tokens.css. Wall of the default accent:', walls[DEFAULT_ACCENT].join(', '))
