import { type ReactNode, useEffect, useRef } from 'react'
import { Button as Plain, Dialog, DialogTrigger, Popover } from 'react-aria-components'
import { AnimatePresence, motion } from 'motion/react'
import React from '~icons/material-symbols/add-reaction-outline-rounded'
import Love from '~icons/material-symbols/favorite-outline-rounded'
import Hug from '~icons/material-symbols/volunteer-activism-outline-rounded'
import Same from '~icons/material-symbols/join-inner-rounded'
import Laugh from '~icons/material-symbols/sentiment-very-satisfied-outline-rounded'
import Wow from '~icons/material-symbols/star-shine-outline-rounded'
import More from '~icons/material-symbols/chat-add-on-outline-rounded'
import { springs } from '@/design/motion'
import { haptic } from '@/lib/haptics'
import { useSpace } from '@/lib/space'
import { type Exchange, type ReactionKind, useReact } from '@/lib/talk'
import { cx, IconButton } from '@/ui'
import styles from './Exchange.module.css'

const REACTIONS: { kind: ReactionKind; label: string; icon: ReactNode }[] = [
  { kind: 'love', label: 'Love this', icon: <Love /> },
  { kind: 'laugh', label: 'Made me laugh', icon: <Laugh /> },
  { kind: 'same', label: 'Same here', icon: <Same /> },
  { kind: 'wow', label: 'Did not know that', icon: <Wow /> },
  { kind: 'hug', label: 'A hug', icon: <Hug /> },
  { kind: 'more', label: 'Tell me more', icon: <More /> },
]

/** A small answer to an answer. You react to what your partner wrote, and see how they reacted to yours. */
export function Reactions({ threadId, targetId, mineToReact, reactions, name }: {
  threadId: string; targetId: string; mineToReact: boolean; reactions: Exchange['reactions']; name: string
}) {
  const { me } = useSpace()
  const react = useReact()
  const settled = useRef(false) // what was there when you opened the page does not move
  useEffect(() => { settled.current = true }, [])
  const given = reactions.find((r) => r.target_id === targetId && (mineToReact ? r.user_id === me.id : r.user_id !== me.id))
  const shown = REACTIONS.find((r) => r.kind === given?.kind)
  const chip = shown && <><motion.span key={shown.kind} className={styles.reactionIcon} initial={settled.current && { scale: 0.2, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={springs.spatialFast}>{shown.icon}</motion.span><span>{shown.label}</span></>
  if (!mineToReact) {
    return (
      <AnimatePresence initial={false}>
        {shown && <motion.span key={shown.kind} className={cx(styles.reaction, styles.fromThem)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={springs.spatialFast}>
          <span className="visually-hidden">{name}: </span>{chip}
        </motion.span>}
      </AnimatePresence>
    )
  }
  return (
    <DialogTrigger>
      {shown ? <Plain className={cx(styles.reaction, styles.fromMe)} aria-label={`Your reaction: ${shown.label}. Change it`}>{chip}</Plain>
        : <IconButton label="React"><React /></IconButton>}
      <Popover className={styles.reactPopover} placement="top" offset={6}>
        <Dialog className={styles.reactList} aria-label="React">
          {({ close }) => <>{REACTIONS.map((r) => (
            <Plain key={r.kind} className={styles.reactOption} aria-pressed={given?.kind === r.kind} onPress={() => { haptic.select(); react(threadId, targetId, given?.kind === r.kind ? null : r.kind); close() }}>
              {r.icon}<span>{r.label}</span>
            </Plain>
          ))}</>}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
