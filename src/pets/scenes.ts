/**
 * The places pets live in, painted with boxes on a small canvas. `tick` moves what moves: water, snow, stars. The ids are in
 * the table `pet_shop`, as `home:beach` or `sand:pink`, and a test compares them.
 */
export const SCENE = { width: 168, height: 96 } as const
type Ctx = CanvasRenderingContext2D
type Box = (x: number, y: number, w: number, h: number, color: string) => void
interface Home { label: string; paint: (r: Box, tick: number) => void }

const boxes = (g: Ctx): Box => (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h) }
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** A number that looks random and is always the same for the same place. */
const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v) }

function rug(r: Box, a: string, b: string, c: string) {
  r(24, 76, 120, 14, a); r(28, 78, 112, 10, b); r(32, 80, 104, 6, c)
}
function floor(r: Box, plank: string, line: string) {
  r(0, 65, 168, 31, plank)
  for (let i = 0; i < 168; i += 28) { r(i, 65, 1, 15, line); r((i + 14) % 168, 81, 1, 15, line) }
  r(0, 80, 168, 1, line)
}
function window(r: Box, x: number, y: number, sky: string, sun: string) {
  r(x, y, 34, 30, '#fffaf3'); r(x + 3, y + 3, 28, 24, sky); r(x + 22, y + 6, 5, 5, sun); r(x + 16, y + 3, 2, 24, '#fffaf3'); r(x + 3, y + 14, 28, 2, '#fffaf3')
}
/** Where the pets on land live. */
export const HOMES = {
  room: {
    label: 'Cosy room',
    paint(r) {
      r(0, 0, 168, 96, '#fbdfe6')
      for (let i = 0; i < 168; i += 12) r(i, 0, 6, 64, '#fce8ec')
      r(0, 62, 168, 3, '#fff7f3'); floor(r, '#e3b48c', '#d3a078')
      window(r, 14, 10, '#a9dbf3', '#ffe08a')
      r(122, 34, 34, 3, '#b98058'); r(126, 24, 4, 10, '#e8788f'); r(131, 22, 4, 12, '#8fb8e8'); r(136, 25, 5, 9, '#f3c75c'); r(146, 28, 7, 6, '#d98b63'); r(147, 21, 2, 7, '#74b783'); r(150, 19, 2, 9, '#74b783')
      r(78, 12, 22, 18, '#c98f66'); r(80, 14, 18, 14, '#fff7ea'); r(84, 17, 4, 3, '#ee7f98'); r(90, 17, 4, 3, '#ee7f98'); r(84, 19, 10, 3, '#ee7f98'); r(86, 22, 6, 2, '#ee7f98'); r(88, 24, 2, 1, '#ee7f98')
      rug(r, '#fff1ec', '#f4a9be', '#f8c1d0')
    },
  },
  garden: {
    label: 'Garden cottage',
    paint(r, tick) {
      r(0, 0, 168, 96, '#bfe6f7'); r(0, 34, 168, 30, '#d8f1f8')
      for (const [x, y] of [[20, 10], [118, 7]] as const) { const at = x + (tick >> 3) % 12; r(at + 4, y, 14, 4, '#ffffff'); r(at, y + 4, 24, 5, '#ffffff') }
      r(140, 6, 11, 11, '#ffe08a')
      r(0, 50, 60, 16, '#a7d69a'); r(110, 46, 58, 20, '#a7d69a'); r(20, 46, 30, 4, '#a7d69a')
      r(0, 62, 168, 34, '#8fcb84')
      // The cottage
      r(58, 30, 52, 36, '#fff3e2'); range(9).forEach((i) => r(62 - i * 1.6, 12 + i * 2, 44 + i * 3.2, 2, i % 2 ? '#e07f79' : '#ea9089'))
      r(92, 8, 7, 12, '#c98f66'); r(78, 44, 12, 22, '#b06f4c'); r(80, 46, 8, 9, '#c98f66'); r(87, 56, 1, 2, '#ffe08a')
      r(63, 40, 11, 11, '#ffffff'); r(64, 41, 9, 9, '#ffe9a8'); r(68, 41, 1, 9, '#ffffff'); r(64, 45, 9, 1, '#ffffff'); r(62, 51, 13, 3, '#b06f4c'); range(4).forEach((i) => r(63 + i * 3, 49, 2, 2, i % 2 ? '#f6cb56' : '#ee7f98'))
      r(95, 40, 11, 11, '#ffffff'); r(96, 41, 9, 9, '#ffe9a8'); r(100, 41, 1, 9, '#ffffff'); r(96, 45, 9, 1, '#ffffff'); r(94, 51, 13, 3, '#b06f4c'); range(4).forEach((i) => r(95 + i * 3, 49, 2, 2, i % 2 ? '#ee7f98' : '#b49cf0'))
      for (let i = 0; i < 168; i += 9) if (i < 50 || i > 112) { r(i, 52, 5, 14, '#fffaf3'); r(i + 1, 50, 3, 2, '#fffaf3') }
      r(0, 56, 54, 2, '#fffaf3'); r(114, 56, 54, 2, '#fffaf3')
      r(76, 66, 16, 30, '#ecd9b4'); r(72, 74, 24, 22, '#ecd9b4'); r(80, 70, 5, 2, '#d9c094'); r(76, 80, 6, 2, '#d9c094'); r(87, 86, 6, 2, '#d9c094')
      range(16).forEach((i) => { const x = rnd(i) * 164; if (x > 68 && x < 98) return; const y = 70 + rnd(i + 40) * 22; r(x, y, 3, 1, '#fffaf5'); r(x + 1, y - 1, 1, 3, '#fffaf5'); r(x + 1, y, 1, 1, i % 2 ? '#f6cb56' : '#ee7f98') })
    },
  },
  treehouse: {
    label: 'Treehouse',
    paint(r) {
      r(0, 0, 168, 96, '#8ecb93'); range(40).forEach((i) => r(rnd(i) * 160, rnd(i + 50) * 60, 9, 5, i % 2 ? '#7dbd85' : '#a2d8a0'))
      r(12, 6, 144, 60, '#c08a5c'); for (let y = 6; y < 66; y += 10) r(12, y, 144, 1, '#a87347')
      r(8, 2, 152, 5, '#96623d')
      r(24, 14, 38, 30, '#8a5a38'); r(27, 17, 32, 24, '#bfe6f7'); r(27, 33, 32, 8, '#a7d69a'); r(42, 17, 2, 24, '#8a5a38'); r(46, 20, 6, 3, '#ffffff')
      r(22, 14, 6, 32, '#f6cb56'); r(58, 14, 6, 32, '#f6cb56'); r(20, 12, 46, 2, '#8a5a38')
      for (let i = 0; i < 9; i++) { const x = 72 + i * 9; const y = 14 + Math.round(Math.sin((i / 8) * Math.PI) * 6); r(x, y - 1, 9, 1, '#6e4529'); r(x + 2, y, 4, 4, ['#ffe08a', '#f59ab4', '#a9dbf3'][i % 3]!) }
      r(112, 40, 34, 3, '#8a5a38'); r(116, 32, 6, 8, '#74b783'); r(115, 29, 3, 5, '#74b783'); r(121, 28, 3, 6, '#74b783'); r(130, 31, 3, 9, '#e8788f'); r(134, 33, 3, 7, '#8fb8e8'); r(138, 30, 4, 10, '#fff3e2')
      r(84, 34, 14, 14, '#96623d'); r(86, 36, 10, 10, '#fff7ea'); r(88, 41, 6, 3, '#c98f66'); r(89, 44, 4, 1, '#c98f66'); r(87, 39, 8, 2, '#8a5a38'); r(90, 37, 2, 2, '#8a5a38')
      r(0, 65, 168, 31, '#b17a4d'); for (let y = 65; y < 96; y += 8) r(0, y, 168, 1, '#96623d')
      r(0, 60, 14, 36, '#7a4e30'); r(154, 60, 14, 36, '#7a4e30'); r(0, 58, 18, 6, '#7dbd85'); r(150, 58, 18, 6, '#7dbd85')
      rug(r, '#fff3e2', '#7fb98a', '#9acb9f')
    },
  },
  beach: {
    label: 'Beach hut',
    paint(r, tick) {
      r(0, 0, 168, 40, '#fde3c8'); r(0, 14, 168, 14, '#fbd0c0'); r(0, 28, 168, 12, '#f8bfc0'); r(72, 26, 24, 14, '#fff0b8'); r(74, 22, 20, 4, '#fff0b8'); r(78, 19, 12, 3, '#fff0b8')
      r(0, 40, 168, 22, '#6cc3d8'); r(0, 48, 168, 14, '#86d3e0')
      range(12).forEach((i) => r((i * 17 + (tick >> 1) * (i % 2 ? 1 : -1) + 340) % 168, 42 + (i % 5) * 3, 9, 1, '#d8f5f8'))
      r(0, 60 + ((tick >> 2) % 2), 168, 3, '#f2fdfd'); r(0, 63, 168, 33, '#f6dfae'); range(26).forEach((i) => r(rnd(i) * 166, 66 + rnd(i + 9) * 28, 2, 1, '#e4c68c'))
      r(112, 28, 42, 38, '#fffaf3'); for (let x = 112; x < 154; x += 12) r(x, 28, 6, 38, '#8fd0dc'); range(8).forEach((i) => r(126 - i * 3, 12 + i * 2, 14 + i * 6, 2, '#ee8a86')); r(126, 42, 14, 24, '#4b7f96'); r(128, 44, 10, 10, '#ffe9a8')
      range(11).forEach((i) => r(22 + Math.round(i * i * 0.09), 64 - i * 4, 5, 4, i % 2 ? '#b9824f' : '#a87242'))
      for (const side of [-1, 1]) range(8).forEach((i) => { const x = 33 + side * i * 2.6 - (side < 0 ? 3 : 0); r(x, 21 - Math.sin(i / 2.4) * 7 + i * 0.4, 4, 3, '#64b574'); r(x, 24 + (i * i) / 7, 4, 3, '#4f9f63'); if (i < 5) r(33 + side * i * 1.6, 21 - i * 2.4, 3, 3, '#7cc88a') })
      r(31, 24, 3, 3, '#8a5a38'); r(35, 25, 3, 3, '#8a5a38')
      r(24, 76, 120, 14, '#ffffff'); for (let x = 28; x < 140; x += 16) r(x, 76, 8, 14, '#f6cb56')
    },
  },
  cabin: {
    label: 'Snow cabin',
    paint(r, tick) {
      r(0, 0, 168, 65, '#a9704a'); for (let y = 0; y < 65; y += 9) { r(0, y + 7, 168, 2, '#8d5a38'); r(0, y, 168, 1, '#bb825a') }
      r(14, 8, 44, 34, '#7a4a2c'); r(17, 11, 38, 28, '#5a73a8'); r(17, 31, 38, 8, '#eef4fb'); r(22, 22, 8, 9, '#3f7a62'); r(24, 18, 4, 4, '#3f7a62'); r(42, 24, 8, 7, '#3f7a62'); r(44, 20, 4, 4, '#3f7a62')
      range(12).forEach((i) => r(18 + rnd(i) * 35, 11 + (rnd(i + 5) * 26 + tick * (0.5 + rnd(i + 2) * 0.5)) % 26, 1, 1, '#ffffff'))
      r(35, 11, 2, 28, '#7a4a2c'); r(12, 41, 48, 3, '#fffaf3')
      // The fire
      r(100, 20, 46, 46, '#b9b3ba'); range(20).forEach((i) => r(101 + (i % 5) * 9 + (Math.floor(i / 5) % 2) * 3, 22 + Math.floor(i / 5) * 11, 7, 4, i % 3 ? '#a39ca6' : '#cbc6cc'))
      r(96, 28, 54, 4, '#7a4a2c'); r(108, 38, 30, 28, '#3d2a30'); r(112, 62, 22, 4, '#7a4a2c')
      range(5).forEach((i) => { const h = 8 + ((tick + i * 3) % 4) * 2 + (i === 2 ? 6 : 0); r(113 + i * 4, 62 - h, 4, h, '#f58a4a'); r(114 + i * 4, 62 - h / 2, 2, h / 2, '#ffe08a') })
      r(102, 22, 4, 6, '#fffaf3'); r(103, 19, 2, 3, '#ffe08a'); r(140, 32, 5, 9, '#e8637f'); r(140, 32, 5, 2, '#fffaf3'); r(138, 39, 5, 3, '#e8637f')
      r(68, 20, 20, 16, '#7a4a2c'); r(70, 22, 16, 12, '#dcecf8'); r(74, 26, 4, 8, '#9db8d8'); r(79, 24, 5, 10, '#86a5cc')
      floor(r, '#c08a5c', '#a87347'); rug(r, '#fffaf3', '#d9646f', '#e98a90')
    },
  },
  loft: {
    label: 'Starry loft',
    paint(r, tick) {
      r(0, 0, 168, 65, '#3f3a6b'); r(0, 0, 168, 22, '#35305d')
      r(24, 4, 120, 48, '#6a5c9c'); r(28, 8, 112, 40, '#1f2350'); r(28, 32, 112, 16, '#2f3470')
      range(34).forEach((i) => r(29 + rnd(i) * 109, 9 + rnd(i + 70) * 34, 1, 1, (tick + i) % 9 < 2 ? '#8d8fd0' : '#ffffff'))
      r(112, 11, 8, 2, '#ffeeb8'); r(116, 13, 6, 2, '#ffeeb8'); r(118, 15, 5, 6, '#ffeeb8'); r(116, 21, 6, 2, '#ffeeb8'); r(112, 23, 8, 2, '#ffeeb8')
      range(12).forEach((i) => { const h = 4 + Math.floor(rnd(i + 3) * 9); r(28 + i * 10, 48 - h, i === 11 ? 2 : 9, h, '#171a3d') }); range(14).forEach((i) => r(30 + i * 8, 45 + (i % 2), 1, 1, '#ffd980'))
      r(82, 8, 3, 40, '#6a5c9c'); r(24, 48, 120, 4, '#7e70b0')
      for (let i = 0; i < 19; i++) { const x = i * 9; const y = 2 + Math.round(Math.abs(Math.sin(i * 0.8)) * 4); r(x, y - 1, 9, 1, '#2a264c'); r(x + 3, y, 2, 3, (tick >> 2) % 2 === i % 2 ? '#ffe9a8' : '#e8b95e') }
      r(4, 40, 14, 25, '#8a78c0'); r(6, 34, 10, 6, '#ffe9a8'); r(8, 40, 6, 3, '#5d5190'); r(150, 46, 12, 19, '#d98b63'); r(152, 34, 3, 12, '#74b783'); r(156, 30, 3, 16, '#74b783'); r(160, 37, 3, 9, '#74b783')
      floor(r, '#7d6aa8', '#6b5a94'); rug(r, '#d9ccf5', '#5e7cc0', '#7c98d6')
      range(5).forEach((i) => { const x = 44 + i * 19; r(x, 82, 5, 1, '#ffeeb8'); r(x + 2, 80, 1, 5, '#ffeeb8') })
    },
  },
} satisfies Record<string, Home>
export type HomeId = keyof typeof HOMES

// The tank -----------------------------------------------------------------
// Put together from parts, so two people can make it their own.

interface Water { label: string; wall: string; layers: string[]; glint: string; bubble: string; extra?: (r: Box, tick: number) => void }
export const WATERS = {
  clear: { label: 'Clear blue', wall: '#e9dcf8', layers: ['#a6e3f2', '#92d8ee', '#7ecbe8', '#6cbde0', '#5cadd6'], glint: '#e6fafe', bubble: '#dff6fd' },
  tropical: { label: 'Tropical', wall: '#fbe4dc', layers: ['#b2f0ea', '#92e4e4', '#74d4de', '#5cc2d6', '#4aaecb'], glint: '#f0fffc', bubble: '#ecfffb' },
  deep: { label: 'Deep sea', wall: '#d9e4ea', layers: ['#7fcac8', '#62b4ba', '#4c9dab', '#3d8799', '#327287'], glint: '#d8f5f0', bubble: '#d8f5f0', extra: (r) => { r(9, 62, 40, 14, '#2f6c80'); r(17, 54, 22, 8, '#2f6c80'); r(118, 58, 41, 18, '#2f6c80'); r(130, 48, 22, 10, '#2f6c80') } },
  sunset: { label: 'Sunset', wall: '#fff0dc', layers: ['#ffdcae', '#ffc5a6', '#fba9a6', '#e78fae', '#c67fb6'], glint: '#fff6e2', bubble: '#fff0e4' },
  rose: { label: 'Rose', wall: '#e4f0e2', layers: ['#ffe0ea', '#fdcddd', '#f8bad0', '#f0a7c4', '#e595b8'], glint: '#fff7fa', bubble: '#fff4f8' },
  moonlight: {
    label: 'Moonlight', wall: '#4a4478', layers: ['#5b62ad', '#4c549e', '#40488e', '#363d7e', '#2d336d'], glint: '#c9cdfa', bubble: '#aeb8f5',
    extra: (r, tick) => { range(5).forEach((i) => r(78 + i * 3, 12 + i * 13, 24 - i * 2, 13, ['#7a82c9', '#666eb8', '#5259a3', '#424992', '#3a4085'][i]!)); range(16).forEach((i) => r(12 + rnd(i) * 142, 18 + rnd(i + 30) * 52, 1, 1, (tick + i * 2) % 8 < 4 ? '#a9fff0' : '#5f7cc0')) },
  },
} satisfies Record<string, Water>

export const SANDS = {
  golden: { label: 'Golden sand', base: '#f3dca4', specks: ['#dcbd7c'] },
  white: { label: 'White sand', base: '#fdf6ea', specks: ['#e8d9c4', '#f5b9b0'] },
  pink: { label: 'Pink sand', base: '#fbd0d8', specks: ['#f0a9b8', '#fff1f3'] },
  pebbles: { label: 'Pebbles', base: '#a39cab', specks: ['#8a8394', '#c4bec9', '#746d80'] },
  candy: { label: 'Candy gravel', base: '#f5e3f3', specks: ['#f58fae', '#7fc7ee', '#f8cf55', '#8bd3a0', '#b49cf0'] },
  violet: { label: 'Violet sand', base: '#8d83bd', specks: ['#b3a8dd'] },
} satisfies Record<string, { label: string; base: string; specks: string[] }>

const coral = (r: Box, x: number, h: number, a: string, b: string) => {
  for (const [dx, from, len] of [[0, h, h], [-7, h * 0.7, h * 0.45], [7, h * 0.85, h * 0.45]] as const) { r(x + dx, 76 - Math.round(from), 4, Math.round(len), a); r(x + dx, 76 - Math.round(from), 4, 2, b) }
  r(x - 7, 76 - Math.round(h * 0.28), 8, 3, a); r(x + 3, 76 - Math.round(h * 0.43), 8, 3, a)
}
interface Part { label: string; paint: (r: Box, tick: number) => void }
/** Plants stand at both sides, so there is always room in the middle. */
export const PLANTS = {
  kelp: { label: 'Kelp', paint: (r, tick) => ([[18, 30], [25, 22], [143, 34], [136, 20]] as const).forEach(([x, h], n) => { for (let y = 0; y < h; y += 3) r(x + (((y / 3 + (tick >> 1) + n) % 4) < 2 ? 0 : 1), 75 - y, 3, 3, n % 2 ? '#4fa883' : '#3f9474') }) },
  coral: { label: 'Coral', paint(r) { coral(r, 21, 32, '#f0708c', '#ffb3c2'); coral(r, 145, 36, '#f58a5b', '#ffc09a'); coral(r, 131, 17, '#a583e6', '#d3bffa'); r(33, 72, 3, 4, '#f6c04e'); r(36, 68, 3, 8, '#f6c04e') } },
  anemones: { label: 'Anemones', paint: (r, tick) => ([[15, '#f58fb8', '#ffd0e2'], [132, '#8fe0a8', '#dcf8e2'], [144, '#f7a65b', '#ffdcb0']] as const).forEach(([x, a, b], n) => { range(5).forEach((i) => { const h = 12 + ((i * 5 + n) % 7); const sway = ((tick >> 1) + i + n) % 4 < 2 ? 0 : 1; r(x + i * 3, 75 - h / 2, 2, h / 2 + 1, a); r(x + i * 3 + sway, 75 - h, 2, h / 2, a); r(x + i * 3 + sway, 74 - h, 2, 2, b) }) }) },
  mushrooms: {
    label: 'Glow mushrooms',
    paint: (r) => ([[14, 20, '#7ff0dc', '#ffffff'], [27, 11, '#f59ad8', '#ffe0f5'], [131, 13, '#f8d765', '#fffbe0'], [144, 24, '#b49cff', '#ece4ff']] as const).forEach(([x, h, a, b]) => { r(x + 4, 76 - h, 3, h, '#e6e0fa'); r(x, 73 - h, 11, 4, a); r(x + 2, 70 - h, 7, 3, a); r(x + 3, 71 - h, 2, 1, b); r(x + 7, 74 - h, 2, 1, b) }),
  },
  lilies: {
    label: 'Water lilies',
    paint(r, tick) { for (const [x, w, n] of [[16, 20, 0], [40, 12, 1], [112, 13, 2], [130, 22, 3]] as const) { const y = 13 + ((tick >> 2) + n) % 2; r(x, y, w, 3, '#6cb86f'); r(x + 2, y + 3, w - 4, 1, '#4d9a5b'); range(n % 2 ? 9 : 13).forEach((i) => r(x + w / 2 + (((i >> 1) + n) % 2), y + 4 + i * 3, 1, 3, '#5fa56a')); if (!(n % 3)) { r(x + w / 2 - 4, y - 2, 8, 2, '#f7a6c4'); r(x + w / 2 - 2, y - 4, 4, 2, '#fdd3e2') } } },
  },
} satisfies Record<string, Part>

/** Ornaments are painted around x = 0 and stand on the sand at y = 76. There is room for two. */
export const ORNAMENTS = {
  castle: { label: 'Castle', paint(r) { r(-9, 62, 18, 14, '#e79a86'); r(-13, 56, 6, 20, '#d98472'); r(7, 56, 6, 20, '#d98472'); for (const x of [-13, -9, 7, 11]) r(x, 53, 2, 3, '#d98472'); range(4).forEach((i) => r(-6 + i * 4, 60, 2, 2, '#e79a86')); r(-3, 67, 6, 9, '#8a4b52'); r(-11, 60, 2, 3, '#8a4b52'); r(9, 60, 2, 3, '#8a4b52'); r(-10, 45, 1, 8, '#8a4b52'); r(-9, 45, 6, 3, '#ee6f8d') } },
  chest: { label: 'Treasure chest', paint(r) { r(-11, 65, 22, 11, '#a86f3c'); r(-11, 56, 22, 5, '#c08a4c'); r(-9, 54, 18, 2, '#c08a4c'); r(-9, 61, 18, 4, '#f8d765'); range(4).forEach((i) => r(-8 + i * 5, 60, 2, 2, ['#ee6f8d', '#fff3b8', '#7fc7ee', '#fff3b8'][i]!)); r(-11, 68, 22, 1, '#8a5528'); r(-2, 65, 4, 5, '#f8d765'); r(-1, 67, 2, 2, '#8a5528'); r(13, 74, 3, 2, '#f8d765'); r(-16, 74, 3, 2, '#f8d765') } },
  ship: { label: 'Sunken ship', paint(r) { r(-1, 30, 3, 28, '#7a5238'); r(-11, 34, 23, 2, '#7a5238'); r(-9, 36, 19, 11, '#eee5cf'); r(-6, 47, 6, 3, '#eee5cf'); r(4, 47, 5, 2, '#eee5cf'); r(-3, 39, 4, 4, '#cfc3a6'); r(-22, 58, 44, 5, '#9a6b4a'); r(-19, 63, 38, 7, '#7f563b'); r(-15, 70, 31, 6, '#684530'); r(17, 50, 8, 8, '#9a6b4a'); r(-26, 55, 7, 4, '#9a6b4a'); range(3).forEach((i) => { r(-13 + i * 11, 63, 5, 5, '#2b4f5c'); r(-12 + i * 11, 64, 3, 3, '#f8d765') }) } },
  volcano: { label: 'Bubbling volcano', paint(r, tick) { range(9).forEach((i) => r(-5 - i * 1.5, 58 + i * 2, 10 + i * 3, 2, i % 3 ? '#8a6a72' : '#7a5a64')); r(-5, 56, 10, 3, '#f58a4a'); r(-3, 59, 3, 7, '#f58a4a'); r(2, 59, 2, 4, '#f8b04f'); range(4).forEach((i) => r(-2 + (i % 2) * 3, 53 - ((tick * 2 + i * 9) % 36), 2 + (i % 2), 2 + (i % 2), '#f2fcff')) } },
  shell: { label: 'Shell and pearl', paint(r) { r(-12, 70, 24, 6, '#f0a3bd'); r(-9, 74, 18, 2, '#d9839f'); r(-13, 56, 26, 8, '#f9bfd2'); r(-10, 52, 20, 4, '#f9bfd2'); r(-6, 50, 12, 2, '#f9bfd2'); range(4).forEach((i) => r(-9 + i * 6, 52, 1, 12, '#e893ae')); r(-10, 64, 20, 6, '#a85a78'); r(-3, 63, 7, 7, '#fffdfa'); r(-2, 64, 2, 2, '#ffffff'); r(2, 67, 2, 2, '#e6dced') } },
  house: { label: 'Teapot house', paint(r) { r(-11, 58, 22, 18, '#8fb8e8'); r(-13, 61, 26, 12, '#8fb8e8'); r(-8, 55, 16, 3, '#6f9ad0'); r(-3, 52, 6, 3, '#f8cf55'); r(13, 63, 5, 3, '#8fb8e8'); r(16, 58, 4, 6, '#8fb8e8'); r(-18, 60, 5, 2, '#6f9ad0'); r(-18, 62, 2, 7, '#6f9ad0'); r(-18, 69, 5, 2, '#6f9ad0'); r(-3, 66, 7, 10, '#8a5a78'); r(1, 71, 1, 1, '#f8cf55'); r(-10, 63, 5, 5, '#ffe9a8'); r(6, 63, 5, 5, '#ffe9a8') } },
  arch: { label: 'Stone arch', paint(r) { r(-17, 58, 9, 18, '#9a94a6'); r(8, 58, 9, 18, '#9a94a6'); r(-14, 50, 28, 8, '#aea8b8'); r(-9, 47, 18, 3, '#aea8b8'); r(-8, 58, 3, 3, '#aea8b8'); r(5, 58, 3, 3, '#aea8b8'); r(-15, 62, 4, 2, '#7f788c'); r(11, 67, 4, 2, '#7f788c'); r(-6, 52, 5, 2, '#7f788c'); r(-14, 48, 7, 3, '#6cb886'); r(-13, 51, 2, 5, '#6cb886'); r(9, 50, 5, 3, '#6cb886'); r(12, 53, 2, 4, '#6cb886') } },
  duck: { label: 'Sunken duck', paint(r) { r(-11, 64, 22, 9, '#f8d357'); r(-9, 73, 17, 3, '#e3b43c'); r(9, 61, 4, 5, '#f8d357'); r(-13, 51, 14, 13, '#f8d357'); r(-11, 49, 10, 2, '#f8d357'); r(-18, 57, 6, 4, '#f58a4a'); r(-9, 54, 3, 4, '#3a2524'); r(-9, 54, 1, 1, '#ffffff'); r(-1, 66, 8, 4, '#e3b43c') } },
} satisfies Record<string, Part>

export type WaterId = keyof typeof WATERS
export type SandId = keyof typeof SANDS
export type PlantId = keyof typeof PLANTS
export type OrnamentId = keyof typeof ORNAMENTS
export interface Tank { water: WaterId; sand: SandId; plants: PlantId | null; left: OrnamentId | null; right: OrnamentId | null }
export const FIRST_TANK: Tank = { water: 'clear', sand: 'golden', plants: 'kelp', left: null, right: 'castle' }

/** What a home or a tank is made of, from the ids that are kept. One this app does not know yet looks like the first. */
export const homeOf = (id: string | null | undefined): HomeId => (id && id in HOMES ? (id as HomeId) : 'room')
export function tankOf(at: Partial<Record<keyof Tank, string | null>>): Tank {
  const one = <K extends string>(id: string | null | undefined, all: Record<K, unknown>, first: K): K => (id && id in all ? (id as K) : first)
  const some = <K extends string>(id: string | null | undefined, all: Record<K, unknown>, first: K | null): K | null => (id === undefined ? first : id && id in all ? (id as K) : null)
  return {
    water: one(at.water, WATERS, FIRST_TANK.water), sand: one(at.sand, SANDS, FIRST_TANK.sand),
    plants: some(at.plants, PLANTS, FIRST_TANK.plants), left: some(at.left, ORNAMENTS, FIRST_TANK.left), right: some(at.right, ORNAMENTS, FIRST_TANK.right),
  }
}

export function paintHome(g: Ctx, id: HomeId, tick: number) {
  HOMES[id].paint(boxes(g), tick)
}

export function paintTank(g: Ctx, tank: Tank, tick: number) {
  const r = boxes(g)
  const water: Water = WATERS[tank.water]
  const sand = SANDS[tank.sand]
  r(0, 0, 168, 96, water.wall); r(0, 86, 168, 10, '#b98058'); r(0, 86, 168, 2, '#d39d75'); r(6, 6, 156, 81, '#fffaf3')
  water.layers.forEach((c, i) => r(9, 12 + i * 13, 150, 13, c)); r(9, 75, 150, 2, water.layers[4]!)
  for (let i = 0; i < 150; i += 10) r(9 + ((i + tick) % 145), 12, 5, 1, water.glint)
  water.extra?.(r, tick)
  r(9, 75, 150, 9, sand.base)
  range(sand.specks.length > 2 ? 60 : 24).forEach((i) => r(10 + rnd(i) * 146, 76 + rnd(i + 11) * 7, 2, 1, sand.specks[i % sand.specks.length]!))
  if (tank.plants) PLANTS[tank.plants].paint(r, tick)
  const place = (id: OrnamentId | null, x: number) => id && ORNAMENTS[id].paint((bx, by, w, h, c) => r(x + bx, by, w, h, c), tick)
  place(tank.left, 58); place(tank.right, 110)
  range(5).forEach((i) => r(36 + i * 24, 70 - ((tick * 2 + i * 17) % 56), 2, 2, water.bubble))
}
