/**
 * Outfits and special foods: small pictures written out row by row, one letter for each colour. Their ids are in the table
 * `pet_shop`, as `head:crown` or `food:cake`, and a test compares them.
 */
import { type PetKind, type Pixel } from './sprites'

export interface Art { rows: string[]; colors: Record<string, string> }
const INK = '#4a2b3c'

/** The pixels of a picture with a dark line around it. */
function stamp({ rows, colors }: Art, left: number, top: number, line = true): Pixel[] {
  const at = (x: number, y: number) => { const c = rows[y]?.[x]; return c && c !== '.' ? c : '' }
  const out: Pixel[] = []
  for (let y = -1; y <= rows.length; y++) {
    for (let x = -1; x <= Math.max(...rows.map((r) => r.length)); x++) {
      const c = at(x, y)
      if (c) out.push([left + x, top + y, colors[c]!])
      else if (line && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) out.push([left + x, top + y, INK])
    }
  }
  return out
}

export const WEAR_SPOTS = ['head', 'neck', 'eyes'] as const
export type WearSpot = (typeof WEAR_SPOTS)[number]
interface Outfit extends Art { label: string; on: WearSpot }
export const OUTFITS = {
  party: { label: 'Party hat', on: 'head', colors: { p: '#ee7f98', w: '#fff7f3', y: '#f6cb56' }, rows: ['....y....', '...yyy...', '....p....', '...ppp...', '...wpp...', '..pppwp..', '..wpppp..', '.pppwppw.', '.yyyyyyy.'] },
  crown: { label: 'Crown', on: 'head', colors: { y: '#f8cf55', d: '#dd9f35', r: '#e8637f', b: '#6fa9e0' }, rows: ['y...y...y', 'yy.yyy.yy', 'yyyyyyyyy', 'yryybyyry', 'ddddddddd'] },
  flowers: { label: 'Flower crown', on: 'head', colors: { p: '#f59ab4', w: '#fffaf5', y: '#f6cb56', g: '#74b783', v: '#b49cf0' }, rows: ['..p...w...v..', '.pyp.wyw.vyv.', 'ggpgggwgggvgg', '.g..g...g..g.'] },
  beanie: { label: 'Beanie', on: 'head', colors: { r: '#7a9fe0', d: '#5f84c8', w: '#fffaf5' }, rows: ['.....ww.....', '....wwww....', '...rrdrrr...', '..rrdrrdrr..', '.rrdrrdrrdr.', 'wwwwwwwwwwww', 'wwwwwwwwwwww'] },
  wizard: { label: 'Wizard hat', on: 'head', colors: { v: '#7d66c9', d: '#6550b0', y: '#f8d765' }, rows: ['.......vv...', '......vvvv..', '.....vvv.v..', '.....vyvv...', '....vvvvv...', '....vvvvyv..', '...yyyyyyy..', 'dvvvvvvvvvvd'] },
  bow: { label: 'Big bow', on: 'head', colors: { r: '#ee6f8d', d: '#cf4f70', w: '#f9b3c4' }, rows: ['rr.....rr', 'rwrr.rrwr', 'rrrrdrrrr', 'rrrrdrrrr', 'rrr...rrr'] },
  scarf: { label: 'Stripy scarf', on: 'neck', colors: { r: '#e8637f', w: '#fff3ea' }, rows: ['rrwwrrwwrrww', 'rrwwrrwwrrww', '........rrr.', '........www.', '........rrr.'] },
  tie: { label: 'Bow tie', on: 'neck', colors: { b: '#4f7fd0', d: '#3a62ab' }, rows: ['bb...bb', 'bbbdbbb', 'bb...bb'] },
  bell: { label: 'Collar and bell', on: 'neck', colors: { r: '#e8637f', y: '#f8cf55', d: '#a96f22' }, rows: ['rrrrrrrrrr', '....yy....', '...yyyy...', '....dd....'] },
  glasses: { label: 'Round glasses', on: 'eyes', colors: {}, rows: [] },
} satisfies Record<string, Outfit>
export type OutfitId = keyof typeof OUTFITS

/** Where things sit on each kind: the row a hat rests on and its middle, the row of the neck, and the eyes. */
const FIT: Record<PetKind, { hat: [x: number, y: number]; neck: [x: number, y: number]; eyes: [x: number, y: number] }> = {
  cat: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] }, dog: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] },
  bunny: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] }, hamster: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] },
  fox: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] }, bear: { hat: [13, 8], neck: [13, 18], eyes: [7, 10] },
  penguin: { hat: [13, 6], neck: [13, 16], eyes: [8, 9] }, frog: { hat: [13, 5], neck: [13, 18], eyes: [6, 5] },
  fish: { hat: [8, 8], neck: [8, 18], eyes: [5, 10] }, octopus: { hat: [13, 5], neck: [13, 15], eyes: [7, 9] },
  jellyfish: { hat: [13, 5], neck: [13, 13], eyes: [7, 8] }, axolotl: { hat: [13, 8], neck: [13, 17], eyes: [6, 10] },
  pufferfish: { hat: [13, 5], neck: [13, 18], eyes: [6, 9] }, turtle: { hat: [13, 11], neck: [13, 19], eyes: [8, 12] },
}

/** An outfit where it belongs on this kind of pet. Hats reach above the pet, so rows can be below zero. */
export function outfitPixels(id: OutfitId, kind: PetKind): Pixel[] {
  const outfit: Outfit = OUTFITS[id]
  const fit = FIT[kind]
  if (outfit.on === 'eyes') {
    const [x, y] = fit.eyes
    const out: Pixel[] = []
    const ring = (left: number) => {
      for (let i = 0; i < 4; i++) out.push([left + i, y - 1, INK], [left + i, y + 4, INK])
      for (let j = 0; j < 4; j++) out.push([left - 1, y + j, INK], [left + 4, y + j, INK])
    }
    ring(x)
    if (kind === 'fish') return out
    ring(24 - x)
    for (let i = x + 5; i < 23 - x; i++) out.push([i, y + 1, INK])
    return out
  }
  const width = outfit.rows[0]!.length
  const [x, y] = outfit.on === 'head' ? fit.hat : fit.neck
  // Grid columns are one further right in the finished picture, because of the outline.
  return stamp(outfit, x + 1 - Math.floor(width / 2), outfit.on === 'head' ? y - outfit.rows.length + 1 : y + 1)
}

export const FOODS = {
  strawberry: { label: 'Strawberry', colors: { g: '#6fb36a', r: '#ee5f74', d: '#cf4058', w: '#ffe3a8' }, rows: ['...g..g...', '..gggggg..', '.rrggggrr.', 'rrwrrrrwrr', 'rrrrrwrrrd', 'rwrrrrrrwd', '.rrrwrrrd.', '..rrrrrd..', '...rwrd...', '....dd....'] },
  cupcake: { label: 'Cupcake', colors: { r: '#e8506c', p: '#f7a6bd', w: '#fde0e8', b: '#c98a5a', d: '#a96d42' }, rows: ['.....rr.....', '....wppp....', '...wppppp...', '..wppppppp..', '.wppwppppwp.', '.pppppppppp.', 'pppwpppwpppp', '.dbbdbbdbbd.', '.dbbdbbdbbd.', '..dbdbbdbd..', '..dbdbbdbd..'] },
  sushi: { label: 'Sushi', colors: { o: '#f58a5b', l: '#fdc09a', w: '#fffdf8', g: '#e9e4da', n: '#3f5a52' }, rows: ['..ooolooolo..', '.olooolooolo.', 'ooolnnnoolooo', '.wwwnnnwwwww.', 'wwwwnnnwwwwww', 'wwgwnnnwwgwww', '.wwwnnnwwwgw.'] },
  icecream: { label: 'Ice cream', colors: { p: '#f8a9c0', l: '#fdd3df', m: '#a9e0c8', c: '#e8b26c', d: '#c98c48' }, rows: ['...lppp...', '..lppppp..', '..pppppp..', '.mmmmmmmm.', 'mmmmmmmmmm', 'mmmmmmmmmm', '.cdccdccd.', '.dccdccdc.', '..cdccdc..', '..dccdcc..', '...dccd...', '....cc....'] },
  pancakes: { label: 'Pancakes', colors: { y: '#fdf0b8', s: '#c97a35', c: '#f0bd78', d: '#d99a52', w: '#eef2fa' }, rows: ['.....yyy.....', '..sssyyysss..', '.ccsssssscsc.', '.dddsddddsdd.', '.ccccscccccc.', '.dddddddsddd.', '.cccccccsccc.', '.ddddddddddd.', 'wwwwwwwwwwwww'] },
  watermelon: { label: 'Watermelon', colors: { r: '#f2647a', k: '#4a2b3c', w: '#fdf3e8', g: '#62ad68', d: '#478c50' }, rows: ['......r......', '.....rrr.....', '....rrkrr....', '....rrrrr....', '...rrrrrkr...', '..rrkrrrrrr..', '..rrrrrrrrr..', '.rrrrrkrrrkr.', '.wwwwwwwwwww.', 'ggggggggggggg', '.ddddddddddd.'] },
  ramen: { label: 'Ramen', colors: { n: '#fbe2a0', e: '#fffdf8', y: '#f6b03f', g: '#74b783', s: '#e9a25c', r: '#e8637f', d: '#c4455f', w: '#fff3ea', p: '#f59ab4' }, rows: ['....s....s...', '..ggs.eees...', '.ggnnneyyenn.', 'nnpnnneeennnn', 'rrrrrrrrrrrrr', 'rwwrrwwrrwwrr', '.rrrrrrrrrrd.', '..rrrrrrrrd..', '...rrrrrdd...', '....dddd.....'] },
  cake: { label: 'Birthday cake', colors: { f: '#f8cf55', c: '#7a9fe0', w: '#fff7f3', p: '#f59ab4', r: '#e8506c', b: '#e6b27c', s: '#eef2fa' }, rows: ['...f..f..f...', '...c..c..c...', '...c..c..c...', '.wwwwwwwwwww.', '.wpwwpwwpwwp.', '.ppbppbppbpp.', '.bbbbbbbbbbb.', '.rrrrrrrrrrr.', '.bbbbbbbbbbb.', '.bbbbbbbbbbb.', 'sssssssssssss'] },
} satisfies Record<string, Art & { label: string }>
export type FoodId = keyof typeof FOODS

export const foodSize = (id: FoodId) => ({ width: FOODS[id].rows[0]!.length + 2, height: FOODS[id].rows.length + 2 })
export const foodPixels = (id: FoodId): Pixel[] => stamp(FOODS[id], 1, 1)
