import type { CSSProperties } from 'react'
import { useViewTransitionState } from 'react-router'

/** The picture on a page that a smaller one grows into. Only one thing on a screen may have this at a time. */
export const HERO: CSSProperties = { viewTransitionName: 'hero' }

/** For the small picture: it is the same picture as the one on `href`, while going there or coming back. */
export const useHero = (href: string): CSSProperties | undefined => (useViewTransitionState(href) ? HERO : undefined)
