import { isInside } from '@/sections/nav'

const SETUP = ['/welcome', '/sign-in', '/sign-up', '/join', '/start/you', '/start/us', '/start/topics', '/pair', '/together']
const step = (path: string) => SETUP.findIndex((s) => path === s || path.startsWith(`${s}/`))
const depth = (path: string) => path.split('/').filter(Boolean).length

/** Which way a change of screen goes: into something, back out of it, or across to another part of the app. */
export function direction(from: string, to: string): 'in' | 'out' | 'across' {
  const setup = [step(from), step(to)] as const
  if (setup[0] >= 0 && setup[1] >= 0) return setup[1] >= setup[0] ? 'in' : 'out'
  const inside = [isInside(from), isInside(to)] as const
  if (inside[0] !== inside[1]) return inside[1] ? 'in' : 'out'
  if (!inside[1] || depth(from) === depth(to)) return 'across'
  return depth(to) > depth(from) ? 'in' : 'out'
}
