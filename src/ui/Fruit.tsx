import type { CSSProperties, ReactNode } from 'react'
import { BODIES, type Face, type FruitLook, type FruitName, hexOf, placeOf } from '@/design/fruits'

const INK = '#40282f', LEAF = '#7fb98a', STEM = '#8a6248', CHEEK = '#f07b94', SHADE = 'rgb(0 0 0 / 0.13)'
const stem = <path d="M50,26Q49,14,54,7" fill="none" stroke={STEM} strokeWidth="4" strokeLinecap="round" />
const leaf = <path d="M54,16Q62,2,78,8Q72,22,54,16z" fill={LEAF} />
const dots = (fill: string, at: [number, number][], opacity?: number) => <g fill={fill} opacity={opacity}>{at.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />)}</g>

/** What makes each one that fruit, over its outline. */
const DRESS: Record<FruitName, ReactNode> = {
  peach: <>{stem}{leaf}<path d="M50,26Q43,33,46,42" fill="none" stroke={SHADE} strokeWidth="3" strokeLinecap="round" /></>,
  apple: <>{stem}{leaf}</>,
  strawberry: <><path d="M50,30L38,36L36,26L22,25L36,16L50,18L64,16L78,25L64,26L62,36z" fill={LEAF} strokeLinejoin="round" />{dots('#fff', [[24, 44], [76, 44], [38, 82], [62, 82], [50, 42]], 0.8)}</>,
  orange: <>{leaf}<circle cx="50" cy="20" r="4" fill={LEAF} />{dots(SHADE, [[26, 38], [72, 36], [34, 86], [68, 85]])}</>,
  pear: <><path d="M50,13Q49,6,53,2" fill="none" stroke={STEM} strokeWidth="4" strokeLinecap="round" /><path d="M53,9Q62,-1,76,6Q68,17,53,9z" fill={LEAF} /></>,
  blueberry: <path d="M50,36L40,33L33,37L35,28L30,20L41,20L50,13L59,20L70,20L65,28L67,37L60,33z" fill={SHADE} />,
  lemon: <path d="M52,20Q60,4,77,9Q71,24,52,20z" fill={LEAF} />,
  melon: <><path d="M10,46C15,74,31,90,50,90C69,90,85,74,90,46" fill="none" stroke="#8fcf9b" strokeWidth="7" strokeLinecap="round" />
    <g fill="#5b3b3b"><ellipse cx="28" cy="38" rx="2" ry="3" /><ellipse cx="72" cy="38" rx="2" ry="3" /><ellipse cx="50" cy="33" rx="2" ry="3" /></g></>,
}

const line = { fill: 'none', stroke: INK, strokeWidth: 3.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const eyes = <><circle cx="-14" r="4.2" fill={INK} /><circle cx="14" r="4.2" fill={INK} /></>
const cheeks = <><circle cx="-25" cy="9" r="6" fill={CHEEK} opacity="0.55" /><circle cx="25" cy="9" r="6" fill={CHEEK} opacity="0.55" /></>
const smile = <path d="M-7,9Q0,17,7,9" {...line} />
const heart = (x: number) => <path transform={`translate(${x} -1)`} d="M0,8C-10,1,-9,-7,-4,-7Q-1,-7,0,-3Q1,-7,4,-7C9,-7,10,1,0,8z" fill="#d9395f" />

const FACE: Record<Face, ReactNode> = {
  happy: <>{eyes}{cheeks}{smile}</>,
  love: <>{heart(-14)}{heart(14)}{cheeks}{smile}</>,
  wink: <><circle cx="-14" r="4.2" fill={INK} /><path d="M8,1Q14,-5,20,1" {...line} />{cheeks}{smile}</>,
  cheeky: <>{eyes}{cheeks}<path d="M-3,11Q-3,21,3,20Q8,19,7,10z" fill="#e8647f" /><path d="M-9,9Q0,15,9,9" {...line} /></>,
  sleepy: <><path d="M-20,0Q-14,5,-8,0M8,0Q14,5,20,0M-3,12H3" {...line} />{cheeks}</>,
  shy: <><path d="M-19,-3L-10,1L-19,5M19,-3L10,1L19,5M-5,11Q-2,8,0,11Q2,14,5,11" {...line} />{cheeks}</>,
  grumpy: <>{eyes}<path d="M-21,-10L-9,-6M21,-10L9,-6M-7,14Q0,7,7,14" {...line} /></>,
  surprised: <>{eyes}{cheeks}<ellipse cy="13" rx="4" ry="5.5" fill={INK} /></>,
}

/** The drawing alone, for inside another picture. Without its face where that would be too small to see. */
export function FruitDrawing({ look, plain }: { look: FruitLook; plain?: boolean }) {
  const { d, face } = BODIES[look.fruit]
  return (
    <g transform={placeOf(look.fruit)}>
      <path d={d} fill={hexOf(look.color)} stroke={INK} strokeOpacity="0.14" strokeWidth="2" />
      <ellipse cx="29" cy={face - 19} rx="7" ry="4" transform={`rotate(-35 29 ${face - 19})`} fill="#fff" opacity="0.6" />
      {DRESS[look.fruit]}
      {!plain && <g transform={`translate(50 ${face})`}>{FACE[look.face]}</g>}
    </g>
  )
}

/** One of the fruits, with its expression. */
export function Fruit({ look, size, className, style }: { look: FruitLook; size?: number; className?: string; style?: CSSProperties }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={{ overflow: 'visible', ...style }} aria-hidden><FruitDrawing look={look} plain={!!size && size < 18} /></svg>
}
