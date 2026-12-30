/**
 * The five colours. Each is a pastel and one beside it for your partner, drawn by hand in light and dark: a wall, a card,
 * the gradient of the one tile a page is about (`hero`), and the gradient of what you press (`fill`).
 * `scripts/generate-tokens.mjs` works out every other tone from these; run `npm run tokens` after changing one.
 */
type Gradient = readonly [from: string, to: string]
export interface Palette {
  wall: Gradient; hero: Gradient; fill: Gradient; onFill: string
  /** Your colour as ink: for words you can press and small marks. */
  accent: string
  card: string; chip: string; ink: string; soft: string
}
export const ACCENTS = [
  {
    id: 'pink', label: 'Pink', them: '#cdb8f2',
    light: { wall: ['#ffeef3', '#fbcfdc'], hero: ['#fddde6', '#ee86a8'], fill: ['#c84773', '#a52a58'], onFill: '#ffffff', accent: '#a52a58', card: '#fffafb', chip: '#fde1e9', ink: '#43182a', soft: '#7a4c5c' },
    dark: { wall: ['#2b1821', '#1a1015'], hero: ['#aa486f', '#5d1c3d'], fill: ['#fbc6d6', '#ee8fb0'], onFill: '#1b1320', accent: '#f9b4c9', card: '#33202a', chip: '#472d39', ink: '#fdedf2', soft: '#d6b3c0' },
  },
  {
    id: 'lavender', label: 'Lavender', them: '#f8b6cc',
    light: { wall: ['#f5f1ff', '#d9cefa'], hero: ['#e9e1fe', '#a993ea'], fill: ['#8063d0', '#573ba8'], onFill: '#ffffff', accent: '#573ba8', card: '#fdfcff', chip: '#ebe4fd', ink: '#281c4d', soft: '#61557e' },
    dark: { wall: ['#221c38', '#14111f'], hero: ['#715ab9', '#38276f'], fill: ['#ddd1fd', '#a993ea'], onFill: '#1b1320', accent: '#cdbefa', card: '#29233e', chip: '#3a3257', ink: '#f3effe', soft: '#bfb5da' },
  },
  {
    id: 'green', label: 'Green', them: '#f8d983',
    light: { wall: ['#eefaf0', '#c5e8cf'], hero: ['#d9f3df', '#7cc593'], fill: ['#378457', '#1f6340'], onFill: '#ffffff', accent: '#1f6340', card: '#fbfefb', chip: '#dcf2e2', ink: '#12331f', soft: '#486654' },
    dark: { wall: ['#17271d', '#0e1711'], hero: ['#397852', '#1b4630'], fill: ['#c5ecd0', '#7cc593'], onFill: '#1b1320', accent: '#aee2bd', card: '#1e3026', chip: '#2c4436', ink: '#ebf8ee', soft: '#abc8b5' },
  },
  {
    id: 'yellow', label: 'Yellow', them: '#f6b3a0',
    light: { wall: ['#fff9e3', '#fce7a6'], hero: ['#fef2c8', '#f3c24e'], fill: ['#f7cd5c', '#e5a026'], onFill: '#3a2a05', accent: '#7d5700', card: '#fffdf6', chip: '#fdf0c8', ink: '#3a2a05', soft: '#6f5c30' },
    dark: { wall: ['#2a2312', '#18140a'], hero: ['#89671b', '#4c370c'], fill: ['#fbe39a', '#efbb45'], onFill: '#1b1320', accent: '#f8da83', card: '#302919', chip: '#463b22', ink: '#fdf6e2', soft: '#d2c39a' },
  },
  {
    id: 'blue', label: 'Blue', them: '#f9bccb',
    light: { wall: ['#eef7ff', '#c2def8'], hero: ['#dceefd', '#80b7e8'], fill: ['#3779b7', '#1f5690'], onFill: '#ffffff', accent: '#1f5690', card: '#fbfdff', chip: '#dfeefc', ink: '#112c47', soft: '#48617b' },
    dark: { wall: ['#15263a', '#0d1621'], hero: ['#356ea4', '#183c63'], fill: ['#cbe4fb', '#80b7e8'], onFill: '#1b1320', accent: '#aed4f7', card: '#1d2d3f', chip: '#2b4159', ink: '#ebf4fd', soft: '#adc2d6' },
  },
] as const satisfies readonly { id: string; label: string; them: string; light: Palette; dark: Palette }[]
export type Accent = (typeof ACCENTS)[number]['id']
export const DEFAULT_ACCENT: Accent = 'pink'
