/**
 * The pets, as flat pixel art. Each kind is painted on a small grid with letters that say what a part is (fur, belly,
 * ear, eye), and a type then says which colour each part has. So a new type is one line, and a new kind one painter.
 */
export const GRID = 26

type Grid = string[][]
interface Shape { ear?: 'point' | 'big' | 'round' | 'long' | 'flop' | 'lop'; tail?: 'cat' | 'dog' | 'fox'; big?: boolean; fin?: boolean }

class Painter {
  grid: Grid = Array.from({ length: GRID }, () => Array.from({ length: GRID }, () => ''))
  /** A box. */
  f(x: number, y: number, w: number, h: number, t: string) {
    for (let j = Math.max(0, y); j < Math.min(GRID, y + h); j++) for (let i = Math.max(0, x); i < Math.min(GRID, x + w); i++) this.grid[j]![i] = t
  }
  /** A box, and the same on the other side. */
  m(x: number, y: number, w: number, h: number, t: string) {
    this.f(x, y, w, h, t)
    this.f(GRID - x - w, y, w, h, t)
  }
  /** Rows that start this far from the edge. */
  rows(y: number, starts: number[], t: string) {
    starts.forEach((x, i) => this.m(x, y + i, 13 - x, 1, t))
  }
  eyes(x: number, y: number) {
    this.m(x, y, 2, 3, 'K')
    this.f(x, y, 1, 1, 'W')
    this.f(24 - x, y, 1, 1, 'W')
  }
}

function ears(p: Painter, ear: Shape['ear']) {
  if (ear === 'point') {
    p.m(5, 2, 1, 1, 'E'); p.m(4, 3, 3, 1, 'E'); p.m(4, 4, 4, 1, 'E'); p.m(4, 5, 5, 1, 'E'); p.m(4, 6, 6, 1, 'E')
    p.m(5, 4, 1, 1, 'I'); p.m(5, 5, 2, 2, 'I')
  } else if (ear === 'big') {
    p.m(2, 0, 2, 1, 'E'); p.m(2, 1, 3, 1, 'E'); p.m(2, 2, 4, 2, 'E'); p.m(3, 4, 4, 2, 'E'); p.m(4, 6, 5, 2, 'E')
    p.m(3, 1, 1, 2, 'I'); p.m(3, 3, 2, 1, 'I'); p.m(4, 4, 2, 3, 'I')
  } else if (ear === 'round') {
    p.m(4, 4, 3, 1, 'E'); p.m(3, 5, 5, 4, 'E'); p.m(4, 5, 3, 3, 'I')
  } else if (ear === 'long') {
    p.m(7, 0, 2, 1, 'E'); p.m(6, 1, 4, 7, 'E'); p.m(7, 1, 2, 5, 'I')
  }
}

/** Everything with four legs and fur. */
function land(p: Painter, { ear = 'point', tail }: Shape) {
  ears(p, ear)
  p.rows(18, [8, 7, 6, 6, 6, 6], 'B')
  p.rows(7, [7, 5, 4, 3, 3, 3, 3, 3, 3, 4, 5, 7], 'H')
  p.m(6, 24, 5, 1, 'F'); p.m(9, 20, 4, 4, 'C'); p.m(7, 20, 1, 3, 'S')
  p.m(9, 13, 4, 1, 'M'); p.m(8, 14, 5, 2, 'M'); p.m(9, 16, 4, 1, 'M')
  if (ear === 'flop') { p.m(3, 7, 2, 1, 'E'); p.m(1, 8, 4, 6, 'E'); p.m(1, 14, 3, 2, 'E'); p.m(2, 16, 1, 1, 'E') }
  if (ear === 'lop') { p.m(4, 6, 4, 1, 'E'); p.m(2, 7, 4, 2, 'E'); p.m(1, 9, 3, 8, 'E'); p.m(2, 17, 2, 1, 'E') }
  if (tail === 'cat') { p.f(20, 21, 2, 2, 'T'); p.f(21, 18, 2, 4, 'T'); p.f(22, 16, 2, 3, 'T') }
  if (tail === 'fox') { p.f(20, 20, 3, 4, 'T'); p.f(21, 17, 4, 5, 'T'); p.f(22, 14, 3, 3, 'U') }
  if (tail === 'dog') { p.f(20, 20, 2, 2, 'T'); p.f(21, 18, 2, 3, 'T') }
  p.eyes(7, 10); p.m(12, 13, 1, 1, 'N'); p.m(11, 14, 1, 1, 'Q'); p.m(4, 13, 2, 1, 'R')
}

const painters: Record<PetKind, (p: Painter, s: Shape) => void> = {
  cat: (p, s) => land(p, { tail: 'cat', ...s }),
  dog: (p, s) => land(p, { ear: 'flop', tail: 'dog', ...s }),
  bunny: (p, s) => land(p, { ear: 'long', ...s }),
  hamster: (p) => { land(p, { ear: 'round' }); p.m(3, 13, 4, 4, 'M'); p.m(4, 13, 2, 1, 'R') },
  fox: (p, s) => { land(p, { tail: 'fox', ...s }); p.m(4, 14, 4, 2, 'M'); p.m(5, 16, 4, 1, 'M'); p.m(4, 13, 2, 1, 'R') },
  bear: (p) => land(p, { ear: 'round' }),
  penguin(p) {
    p.rows(4, [9, 7, 6, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 5, 5, 6, 7], 'H')
    p.m(3, 15, 2, 6, 'E'); p.m(7, 8, 4, 6, 'M'); p.m(6, 9, 6, 4, 'M'); p.m(11, 11, 2, 3, 'M')
    p.rows(15, [8, 7, 7, 7, 7, 7, 8, 9], 'C')
    p.eyes(8, 9); p.m(11, 12, 2, 1, 'Y'); p.m(12, 13, 1, 1, 'Y'); p.m(6, 13, 2, 1, 'R'); p.m(7, 24, 4, 1, 'Y')
  },
  frog(p) {
    p.m(5, 4, 4, 1, 'H'); p.m(4, 5, 6, 4, 'H')
    p.rows(8, [4, 3, 2, 2, 2, 2, 2, 2, 3, 4], 'H'); p.rows(18, [7, 6, 6, 5, 5, 6], 'B')
    p.m(3, 22, 4, 3, 'F'); p.m(8, 19, 5, 5, 'C'); p.m(5, 14, 8, 3, 'M')
    p.eyes(6, 5); p.m(7, 14, 1, 1, 'Q'); p.m(8, 15, 5, 1, 'Q'); p.m(4, 12, 2, 1, 'R')
  },
  fish(p, { big }) {
    p.f(18, big ? 4 : 7, 2, big ? 17 : 11, 'T'); p.f(20, big ? 2 : 6, 3, big ? 21 : 13, 'T')
    p.f(23, big ? 3 : 5, 2, big ? 19 : 5, 'T'); p.f(23, big ? 3 : 14, 2, big ? 19 : 5, 'T')
    if (!big) p.f(22, 11, 3, 3, '')
    p.f(8, big ? 2 : 4, 8, 5, 'T'); p.f(10, 18, 5, big ? 6 : 4, 'T')
    for (let y = 6; y < 20; y++) for (let x = 1; x < 20; x++) if (((x - 10) / 8.6) ** 2 + ((y - 12.5) / 6.3) ** 2 < 1) p.f(x, y, 1, 1, y > 14 ? 'C' : 'H')
    p.f(11, 13, 4, 3, 'T'); p.f(5, 10, 2, 3, 'K'); p.f(5, 10, 1, 1, 'W'); p.f(6, 14, 2, 1, 'R'); p.f(2, 14, 2, 1, 'Q')
  },
  octopus(p, { fin }) {
    if (fin) { p.m(1, 8, 3, 3, 'E'); p.m(2, 7, 2, 5, 'E') }
    p.rows(3, [9, 7, 6, 5, 5, 4, 4, 4, 4, 4, 4, 4, 5, 5], 'H')
    p.m(4, 17, 4, 3, 'F'); p.m(2, 19, 4, 3, 'F'); p.m(1, 18, 2, 2, 'F'); p.m(9, 17, 3, 6, 'F'); p.m(7, 21, 3, 2, 'F'); p.m(12, 17, 1, 3, 'F')
    p.m(5, 21, 1, 1, 'S'); p.m(10, 21, 1, 1, 'C'); p.m(3, 21, 1, 1, 'C')
    p.eyes(7, 9); p.m(12, 13, 1, 1, 'Q'); p.m(5, 12, 2, 1, 'R')
  },
  jellyfish(p) {
    ;[5, 8, 11].forEach((x, i) => { for (let y = 13; y < 23 - (i % 2) * 2; y++) p.m(x + ((y >> 1) % 2), y, i === 2 ? 1 : 2, 1, 'T') })
    p.rows(3, [9, 7, 6, 5, 4, 4, 3, 3, 3, 3], 'H')
    p.m(3, 13, 2, 1, 'C'); p.m(6, 13, 2, 1, 'C'); p.m(9, 13, 2, 1, 'C'); p.m(12, 13, 1, 1, 'C')
    p.f(8, 5, 3, 1, 'W'); p.f(7, 6, 1, 1, 'W')
    p.eyes(7, 8); p.m(12, 11, 1, 1, 'Q'); p.m(5, 11, 2, 1, 'R')
  },
  axolotl(p) {
    for (const [y, x] of [[6, 2], [9, 0], [13, 1]] as const) { p.m(x, y, 5, 2, 'E'); p.m(x, y - 1, 1, 1, 'E') }
    p.f(19, 19, 3, 4, 'T'); p.f(21, 17, 3, 4, 'T')
    p.rows(17, [8, 7, 7, 7, 7, 8], 'B'); p.rows(6, [7, 5, 4, 4, 3, 3, 3, 3, 4, 5, 7], 'H')
    p.m(9, 19, 4, 4, 'C'); p.m(5, 20, 2, 2, 'F'); p.m(7, 23, 3, 1, 'F')
    p.m(6, 10, 2, 2, 'K'); p.f(6, 10, 1, 1, 'W'); p.f(18, 10, 1, 1, 'W')
    p.m(9, 13, 1, 1, 'Q'); p.m(10, 14, 3, 1, 'Q'); p.m(4, 12, 2, 1, 'R')
  },
  pufferfish(p) {
    for (const [x, y] of [[12, 1], [6, 3], [2, 7], [1, 12], [2, 17], [6, 21], [12, 23]] as const) p.m(x, y, 1, 2, 'E')
    p.m(0, 12, 3, 1, 'E')
    p.rows(3, [9, 7, 6, 5, 4, 4, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5, 6, 7, 9], 'H'); p.rows(14, [6, 5, 5, 6, 6, 7, 8, 10], 'C')
    p.m(1, 14, 3, 3, 'T'); p.eyes(6, 9); p.m(11, 12, 2, 2, 'N'); p.m(4, 12, 2, 1, 'R')
  },
  turtle(p) {
    p.rows(3, [9, 7, 5, 4, 3, 3, 2, 2, 2, 2, 2, 2, 2, 3, 4], 'Z')
    p.m(2, 15, 3, 1, 'S'); p.m(1, 17, 5, 4, 'F'); p.m(6, 20, 4, 4, 'F')
    p.rows(9, [9, 8, 7, 7, 7, 7, 7, 7, 7, 8, 9], 'H'); p.m(9, 20, 4, 3, 'C')
    p.eyes(8, 12); p.m(12, 15, 1, 1, 'Q'); p.m(11, 16, 2, 1, 'Q'); p.m(7, 15, 2, 1, 'R')
  },
}

type Slot = 'c' | 'd' | 'e' | ''
type Box = readonly [x: number, y: number, w: number, h: number]
const at = (boxes: readonly Box[], x: number, y: number) => boxes.some((r) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3])

/** Markings: which of a type's other colours a pixel takes. */
const patterns = {
  tabby: (t, x, y) => ('HB'.includes(t) && at([[9, 7, 1, 3], [12, 7, 2, 4], [16, 7, 1, 3], [3, 11, 2, 1], [21, 11, 2, 1], [3, 15, 3, 1], [20, 15, 3, 1], [6, 19, 2, 1], [18, 19, 2, 1], [6, 22, 2, 1], [18, 22, 2, 1]], x, y)) || (t === 'T' && y % 3 === 0) ? 'd' : '',
  calico: (t, x, y) => !'HEBTF'.includes(t) ? '' : (x < 11 && y < 11 && x + y < 18) || (t === 'B' && x > 15) ? 'd' : (x > 15 && y < 12) || t === 'T' || (t === 'F' && x < 9) ? 'e' : '',
  points: (t) => 'EFTM'.includes(t) ? 'd' : '',
  ears: (t) => t === 'E' ? 'd' : '',
  spots: (t, x, y) => ('HBFT'.includes(t) && at([[5, 8, 2, 2], [15, 7, 3, 2], [20, 11, 2, 2], [10, 8, 1, 1], [4, 15, 1, 1], [18, 16, 2, 1], [6, 21, 1, 2], [18, 19, 2, 2], [16, 24, 2, 1], [13, 5, 2, 1]], x, y)) || (t === 'E' && x < 13) ? 'd' : '',
  mask: (t, x, y) => 'ETB'.includes(t) || (t === 'H' && (y < 9 || x < 6 || x > 19 || (y < 10 && x > 10 && x < 15))) ? 'd' : '',
  dutch: (t, x, y) => t === 'E' || (t === 'H' && (x < 9 || x > 16)) || (t === 'B' && y > 20) ? 'd' : '',
  stripe: (t, x, y) => (t === 'H' && x > 10 && x < 15 && y < 11) || t === 'E' ? 'd' : '',
  panda: (t, x, y) => 'EF'.includes(t) || (t === 'B' && y < 22) || (t === 'H' && at([[6, 9, 4, 5], [16, 9, 4, 5]], x, y)) ? 'd' : '',
  socks: (t) => 'FE'.includes(t) ? 'd' : t === 'U' ? 'c' : '',
  bands: (t, x) => 'HCT'.includes(t) && ((x > 7 && x < 10) || (x > 14 && x < 17)) ? 'c' : t === 'T' && x > 22 ? 'd' : '',
  fins: (t) => 'TE'.includes(t) ? 'd' : '',
  koi: (t, x, y) => 'HCT'.includes(t) && at([[7, 6, 5, 5], [14, 9, 5, 5], [20, 6, 3, 4]], x, y) ? 'd' : 'HC'.includes(t) && at([[11, 8, 2, 2], [17, 14, 2, 2]], x, y) ? 'e' : '',
  rings: (t, x, y) => 'HF'.includes(t) && at([[7, 5, 2, 2], [14, 4, 2, 2], [18, 8, 2, 2], [11, 7, 2, 1], [4, 18, 2, 1], [20, 18, 2, 1], [10, 18, 1, 2], [15, 20, 1, 2]], x, y) ? 'd' : '',
  hoops: (t, _x, y) => 'HF'.includes(t) && y % 4 === 1 ? 'd' : '',
  dots: (t, x, y) => 'HZ'.includes(t) && (x * 3 + y * 5) % 11 === 0 ? 'd' : '',
  shell: (t, x, y) => t === 'Z' && (y === 6 || y === 10 || (y < 6 ? x === 9 || x === 16 : x === 5 || x === 20)) ? 'd' : '',
  brow: (t, x, y) => 'HE'.includes(t) && at([[4, 7, 4, 2], [18, 7, 4, 2]], x, y) ? 'd' : '',
} satisfies Record<string, (t: string, x: number, y: number) => Slot>

interface Look extends Shape {
  id: string
  label: string
  /** Main colour, light colour, marking, and a second marking. */
  a: string; c: string; d: string; e?: string
  pattern?: keyof typeof patterns
  eye?: string
  shell?: string
}

const look = (id: string, label: string, a: string, c: string, d: string, pattern?: Look['pattern'], more?: Partial<Look>): Look => ({ id, label, a, c, d, pattern, ...more })

/** Ids are kept in the database. Never change or reuse one. `pet_kinds` there has the same list, and a test compares them. */
export const LOOKS = {
  cat: [look('tabby', 'Tabby', 'f2a65e', 'fff1dc', 'cf7430', 'tabby'), look('calico', 'Calico', 'fffaf2', 'ffffff', '3f3436', 'calico', { e: 'ee9a4d' }), look('black', 'Black', '4a4350', '5a5262', '4a4350', undefined, { eye: 'f4cf4b' }), look('white', 'White', 'fdfaf6', 'ffffff', 'fdfaf6', undefined, { eye: '6aa9d8' }), look('siamese', 'Siamese', 'f3e3cd', 'fbf1e2', '7a5748', 'points', { eye: '5b9bd5' })],
  dog: [look('golden', 'Golden', 'efbf77', 'fbe3b8', 'd99b50', 'ears'), look('shiba', 'Shiba', 'e8965a', 'fff3e2', 'e8965a', undefined, { ear: 'point', tail: 'fox' }), look('husky', 'Husky', 'fbfbff', 'ffffff', '7d8aa3', 'mask', { ear: 'point', eye: '5b9bd5' }), look('dalmatian', 'Dalmatian', 'fdfbf8', 'ffffff', '4a4044', 'spots'), look('chocolate', 'Chocolate', '9a6748', 'c79a74', '6f4631', 'ears')],
  bunny: [look('snow', 'Snow', 'fdfaf8', 'ffffff', 'fdfaf8'), look('cocoa', 'Cocoa', 'b98766', 'ecd5bf', 'b98766'), look('dutch', 'Dutch', 'fffdf9', 'ffffff', '6d6470', 'dutch'), look('lop', 'Lop', 'e6c6a0', 'fbeeda', 'c99e70', 'ears', { ear: 'lop' }), look('grey', 'Grey', 'a9abb8', 'e2e3ea', 'a9abb8')],
  hamster: [look('golden', 'Golden', 'efb469', 'fff3df', 'd98f42', 'ears'), look('snow', 'Snow', 'fbf8f4', 'ffffff', 'fbf8f4'), look('striped', 'Striped', 'b3aca9', 'f7f3ee', '6f6766', 'stripe'), look('cinnamon', 'Cinnamon', 'd98e63', 'fde6d2', 'd98e63'), look('panda', 'Panda', 'fdfaf5', 'ffffff', '4c444a', 'ears')],
  fox: [look('red', 'Red', 'e97f42', 'fff4e6', '5a3a36', 'socks'), look('arctic', 'Arctic', 'f4f7fb', 'ffffff', 'f4f7fb'), look('silver', 'Silver', '6b7080', 'c9cdd8', '3d404d', 'socks'), look('fennec', 'Fennec', 'f2d3a0', 'fff5e2', 'e2b678', 'ears', { ear: 'big' }), look('marble', 'Marble', 'fbf7f2', 'ffffff', '8a7f86', 'mask')],
  bear: [look('brown', 'Brown', 'a8734d', 'e3bd94', 'a8734d'), look('panda', 'Panda', 'fdfbf6', 'ffffff', '47414a', 'panda'), look('polar', 'Polar', 'f7f9fb', 'ffffff', 'f7f9fb'), look('black', 'Black', '544c56', 'b79a86', '544c56'), look('honey', 'Honey', 'eebc62', 'fff0cb', 'd49a3f', 'ears')],
  penguin: [look('classic', 'Classic', '4b5468', 'ffffff', '4b5468'), look('emperor', 'Emperor', '3f4452', 'fff8e6', 'f5c04a', 'brow'), look('baby', 'Baby', 'b6bdc9', 'f5f7fa', '7f889a', 'ears'), look('little-blue', 'Little blue', '6f9fd6', 'f6fbff', '4f7db8', 'ears'), look('rockhopper', 'Rockhopper', '55505f', 'ffffff', 'f2d24e', 'brow')],
  frog: [look('tree', 'Tree', '86c96b', 'eef8c9', '5da349'), look('tomato', 'Tomato', 'e8674a', 'fde0c4', 'b9452f'), look('blue-dart', 'Blue dart', '4f90e0', 'a9d0f7', '28396b', 'dots'), look('golden', 'Golden', 'f4c93f', 'fff3bd', 'd09c20'), look('leopard', 'Leopard', 'a9b765', 'f1f1cf', '667036', 'dots')],
  fish: [look('goldfish', 'Goldfish', 'f79a3e', 'ffd98f', 'ee7a2a', 'fins'), look('clownfish', 'Clownfish', 'f58439', 'fff8f0', '4b3b44', 'bands'), look('blue-tang', 'Blue tang', '4a7fe0', '7fb0f2', 'f7d14c', 'fins'), look('koi', 'Koi', 'fffaf4', 'ffffff', 'ee6a3c', 'koi', { e: '4a4046' }), look('betta', 'Betta', '9a6ae0', 'c7a5f4', 'e86fa6', 'fins', { big: true })],
  octopus: [look('coral', 'Coral', 'f0806f', 'ffc9ba', 'd9604f'), look('blue-ringed', 'Blue-ringed', 'f5d27a', 'fff0c0', '3f7fd8', 'rings'), look('dumbo', 'Dumbo', 'f6a9c4', 'ffdbe7', 'e883aa', 'ears', { fin: true }), look('mimic', 'Mimic', 'fbeedd', 'ffffff', 'a3704f', 'hoops'), look('violet', 'Violet', 'a08ae6', 'd6cafb', '7f68cb')],
  jellyfish: [look('moon', 'Moon', 'c9dcf7', 'eef6ff', 'a5c2ec', 'fins'), look('rose', 'Rose', 'f8b3cb', 'ffe2ec', 'ee8fb1', 'fins'), look('golden', 'Golden', 'f7cf7c', 'fff0c8', 'eaa94a', 'fins'), look('violet', 'Violet', 'bda6f2', 'e9dffd', '9c82e0', 'fins'), look('spotted', 'Spotted', 'fbeadf', 'ffffff', 'e88a6a', 'dots')],
  axolotl: [look('pink', 'Pink', 'fbc3cf', 'ffe5ea', 'ee7894', 'fins'), look('wild', 'Wild', '7f8a63', 'c3c99e', '5b6446', 'dots'), look('golden', 'Golden', 'f9d978', 'fff3c4', 'f09a72', 'fins'), look('black', 'Black', '565064', '8c859b', '7d6fa3', 'fins'), look('blue', 'Blue', '9cc4ea', 'dcedfb', '6b98d3', 'fins')],
  pufferfish: [look('yellow', 'Yellow', 'f8d357', 'fffbe6', 'e7a92f', 'fins'), look('spotted', 'Spotted', 'd8b98a', 'fff8ea', '8a6242', 'dots'), look('mint', 'Mint', '96d8bf', 'f1fcf6', '5fb698', 'fins'), look('night', 'Night', '5d6a94', 'e6eaf7', 'f1f3fb', 'dots'), look('blush', 'Blush', 'f8b0a4', 'fff1ec', 'e67f73', 'fins')],
  turtle: [look('sea', 'Sea', 'a9d489', 'f1f3c6', '5f9a55', 'shell', { shell: '7bb36a' }), look('painted', 'Painted', '8fc07a', 'f5e6a2', 'd9583f', 'shell', { shell: '4f7a55' }), look('leopard', 'Leopard', 'e8cf97', 'fbf0d2', '8b6a3e', 'shell', { shell: 'c6a05f' }), look('golden', 'Golden', 'f8e4a6', 'fffbe3', 'eab54a', 'shell', { shell: 'f3cd6e' }), look('blue', 'Blue', 'a5d3dd', 'eaf8fa', '4f93ab', 'shell', { shell: '73b4c8' })],
} as const satisfies Record<string, readonly Look[]>

export type PetKind = keyof typeof LOOKS
export const KINDS = Object.keys(LOOKS) as PetKind[]
export const IN_WATER: ReadonlySet<PetKind> = new Set<PetKind>(['fish', 'octopus', 'jellyfish', 'axolotl', 'pufferfish', 'turtle'])
export const KIND_LABEL: Record<PetKind, string> = {
  cat: 'Cat', dog: 'Dog', bunny: 'Bunny', hamster: 'Hamster', fox: 'Fox', bear: 'Bear', penguin: 'Penguin', frog: 'Frog',
  fish: 'Fish', octopus: 'Octopus', jellyfish: 'Jellyfish', axolotl: 'Axolotl', pufferfish: 'Pufferfish', turtle: 'Turtle',
}
export const isKind = (kind: string): kind is PetKind => kind in LOOKS
const lookOf = (kind: PetKind, type: string): Look => (LOOKS[kind] as readonly Look[]).find((l) => l.id === type) ?? LOOKS[kind][0]
/** "Calico cat", as it is said in a sentence or under a picture. */
export const typeLabel = (kind: PetKind, type: string) => `${lookOf(kind, type).label} ${KIND_LABEL[kind].toLowerCase()}`

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => { const n = parseInt(hex, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const mix = (a: Rgb, hex: string, t: number): Rgb => { const b = rgb(hex); return a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as Rgb }

const EYE: Rgb = [48, 30, 42]

/** One pixel of the finished picture, one more on every side than the grid because of the outline. */
export type Pixel = readonly [x: number, y: number, color: string]
export const SIZE = GRID + 2

/** Every pixel of a pet. `asleep` closes its eyes. */
export function petPixels(kind: PetKind, type: string, asleep = false): Pixel[] {
  const l = lookOf(kind, type)
  const p = new Painter()
  const shape: Shape = {}
  if (l.ear) shape.ear = l.ear
  if (l.tail) shape.tail = l.tail
  if (l.big) shape.big = true
  if (l.fin) shape.fin = true
  painters[kind](p, shape)
  const cell = (x: number, y: number) => p.grid[y]?.[x] ?? ''
  const main = rgb(l.a)
  const outline = mix(main, '3a1f33', 0.72)
  const slots = { c: l.c, d: l.d, e: l.e ?? l.d }
  const out: Pixel[] = []
  const put = (x: number, y: number, v: Rgb) => out.push([x + 1, y + 1, `rgb(${v.join()})`])
  for (let y = -1; y <= GRID; y++) {
    for (let x = -1; x <= GRID; x++) {
      const t = cell(x, y)
      if (!t) {
        if (cell(x - 1, y) || cell(x + 1, y) || cell(x, y - 1) || cell(x, y + 1)) put(x, y, outline)
        continue
      }
      const marking = l.pattern ? patterns[l.pattern](t, x, y) : ''
      const base = marking ? rgb(slots[marking]) : 'CMU'.includes(t) ? rgb(l.c) : t === 'Z' ? rgb(l.shell ?? l.d) : main
      let v = t === 'S' ? mix(base, '5a2f4a', 0.3) : !cell(x, y + 1) || !cell(x + 1, y) ? mix(base, '5a2f4a', 0.17) : base
      if (t === 'I') v = mix(base, 'f28ea6', 0.75)
      if (t === 'R') v = mix(base, 'f0708c', 0.5)
      if (t === 'N') v = kind === 'dog' || kind === 'bear' || kind === 'fox' ? [62, 42, 48] : [232, 120, 140]
      if (t === 'Y') v = [245, 165, 60]
      if (t === 'Q') v = mix(kind === 'cat' || marking ? rgb(l.c) : main, '3a1f2c', 0.8)
      if (t === 'K' || (t === 'W' && (cell(x + 1, y) === 'K' || cell(x, y + 1) === 'K'))) {
        const lid = cell(x, y + 1) !== 'K'
        if (asleep) v = lid ? EYE : main
        else if (t === 'W' && !(l.eye && x === 17)) v = [255, 255, 255]
        else v = l.eye && y < 12 && (x === 7 || x === 18) ? rgb(l.eye) : EYE
      } else if (t === 'W') v = [255, 255, 255]
      put(x, y, v)
    }
  }
  return out
}
