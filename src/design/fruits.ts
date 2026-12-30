/**
 * The fruits people choose to be. A fruit, an expression and a colour are kept in the profile, so both of you see the same
 * one. The ids are checked by the database: add a new one there first.
 */
export const FRUITS = [
  { id: 'peach', label: 'Peach' }, { id: 'apple', label: 'Apple' }, { id: 'strawberry', label: 'Strawberry' }, { id: 'orange', label: 'Orange' },
  { id: 'pear', label: 'Pear' }, { id: 'blueberry', label: 'Blueberry' }, { id: 'lemon', label: 'Lemon' }, { id: 'melon', label: 'Melon' },
] as const
export const FACES = [
  { id: 'happy', label: 'Happy' }, { id: 'love', label: 'In love' }, { id: 'wink', label: 'Wink' }, { id: 'cheeky', label: 'Cheeky' },
  { id: 'sleepy', label: 'Sleepy' }, { id: 'shy', label: 'Shy' }, { id: 'grumpy', label: 'Grumpy' }, { id: 'surprised', label: 'Surprised' },
] as const
/** Soft enough that the dark face reads on every one of them. The same in light and dark, because it is who you are. */
export const FRUIT_COLORS = [
  { id: 'peach', label: 'Peach', hex: '#ffc2ae' }, { id: 'pink', label: 'Pink', hex: '#f9a8bd' }, { id: 'lavender', label: 'Lavender', hex: '#cdbdf7' }, { id: 'blue', label: 'Blue', hex: '#a9cff5' },
  { id: 'green', label: 'Green', hex: '#a8dfb8' }, { id: 'yellow', label: 'Yellow', hex: '#f9dc82' }, { id: 'orange', label: 'Orange', hex: '#fbb98a' }, { id: 'cream', label: 'Cream', hex: '#fff0d6' },
] as const
export type FruitName = (typeof FRUITS)[number]['id']
export type Face = (typeof FACES)[number]['id']
export type FruitColor = (typeof FRUIT_COLORS)[number]['id']
export interface FruitLook { fruit: FruitName; face: Face; color: FruitColor }

/** What a profile holds. Partial, because one kept on the device from before there were fruits has none of it. */
export interface HasFruit { fruit?: string; face?: string; fruit_color?: string }
const known = <T extends { id: string }>(list: readonly T[], id: string | undefined): T['id'] => (list.find((x) => x.id === id) ?? list[0]!).id
export const fruitOf = (p: HasFruit): FruitLook => ({ fruit: known(FRUITS, p.fruit), face: known(FACES, p.face), color: known(FRUIT_COLORS, p.fruit_color) })
export const asProfile = (l: FruitLook) => ({ fruit: l.fruit, face: l.face, fruit_color: l.color })
export const hexOf = (color: FruitColor) => FRUIT_COLORS.find((c) => c.id === color)!.hex
export const fruitLabel = (l: FruitLook) => `${FRUITS.find((f) => f.id === l.fruit)!.label}, ${FACES.find((f) => f.id === l.face)!.label.toLowerCase()}`

const ROUND = 'M50,17C73,17,90,34,90,56C90,79,73,95,50,95C27,95,10,79,10,56C10,34,27,17,50,17z'
/**
 * The outline of each, in a 100 × 100 box. `scale` and `bottom` make them equals: the same amount of fruit, standing on the
 * same line, whichever two are next to each other. `face` is how far down the eyes are.
 */
export const BODIES: Record<FruitName, { d: string; face: number; scale: number; bottom: number }> = {
  peach: { d: 'M50,26C74,14,94,36,90,60C86,82,66,92,50,94C34,92,14,82,10,60C6,36,26,14,50,26z', face: 60, scale: 1, bottom: 94 },
  apple: { d: 'M50,30C62,20,92,24,90,54C88,80,70,96,60,93Q50,89,40,93C30,96,12,80,10,54C8,24,38,20,50,30z', face: 60, scale: 1, bottom: 93.4 },
  strawberry: { d: 'M50,24C70,14,94,26,88,48C82,72,62,92,50,95C38,92,18,72,12,48C6,26,30,14,50,24z', face: 58, scale: 1.04, bottom: 95 },
  orange: { d: ROUND, face: 58, scale: 0.96, bottom: 95 },
  pear: { d: 'M50,12C64,12,66,26,70,38C76,50,88,56,88,70C88,88,70,95,50,95C30,95,12,88,12,70C12,56,24,50,30,38C34,26,36,12,50,12z', face: 66, scale: 1.03, bottom: 95 },
  blueberry: { d: ROUND, face: 62, scale: 0.96, bottom: 95 },
  lemon: { d: 'M50,20C70,20,84,34,88,48Q99,56,88,65C84,80,68,93,50,93C32,93,16,80,12,65Q1,56,12,48C16,34,30,20,50,20z', face: 58, scale: 1.01, bottom: 93 },
  melon: { d: 'M7,30Q50,18,93,30C93,68,74,93,50,93C26,93,7,68,7,30z', face: 56, scale: 1, bottom: 93 },
}
const GROUND = 95
export const placeOf = (fruit: FruitName) => { const { scale, bottom } = BODIES[fruit]; return `translate(50 ${GROUND}) scale(${scale}) translate(-50 ${-bottom})` }

/** A fruit to suggest, so that two people who choose nothing are still unlikely to be the same one. */
export function suggestFruit(id: string): FruitLook {
  const n = Number.parseInt(id.replace(/-/g, '').slice(0, 8), 16) || 0
  return { fruit: FRUITS[n % FRUITS.length]!.id, face: 'happy', color: FRUIT_COLORS[Math.floor(n / FRUITS.length) % FRUIT_COLORS.length]!.id }
}
