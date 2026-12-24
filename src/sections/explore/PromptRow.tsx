import { useState } from 'react'
import { Button } from 'react-aria-components'
import { useNavigate } from 'react-router'
import Lock from '~icons/material-symbols/lock-outline'
import { type Prompt, useOpenPrompt } from '@/lib/explore'
import type { InboxItem, Status } from '@/lib/talk'
import { cx, Loading, snack } from '@/ui'
import styles from './explore.module.css'

const WORDS: Record<Status, string> = { open: '', your_turn: 'Your turn', waiting: 'You have answered', new: 'New for you', caught_up: 'You have both answered', passed: 'Passed' }

/** Opens a question for both of you, or goes back to it. */
export function usePromptOpener() {
  const navigate = useNavigate()
  const openPrompt = useOpenPrompt()
  const [opening, setOpening] = useState<string | null>(null)
  const open = (prompt: Pick<Prompt, 'id'>) => {
    setOpening(prompt.id)
    openPrompt.mutate(prompt.id, {
      onSuccess: (threadId) => void navigate(`/explore/question/${threadId}`, { viewTransition: true }),
      onError: (e) => snack(e.message),
      onSettled: () => setOpening(null),
    })
  }
  return { open, opening }
}

export function PromptRow({ prompt, item, busy, locked, number, onOpen }: { prompt: Prompt; item?: InboxItem; busy?: boolean; locked?: boolean; number?: number; onOpen: () => void }) {
  const status = item?.status ?? 'open'
  return (
    <li>
      <Button className={styles.question} onPress={onOpen} isDisabled={locked} isPending={busy}>
        {number !== undefined && <span className={cx('title-m nums', styles.number)}>{number}</span>}
        <span className={styles.questionWords}>
          <span className="body-l">{prompt.body}</span>
          {(WORDS[status] || prompt.depth === 'deep') && (
            <span className={cx('label-m', status === 'your_turn' ? styles.turn : status === 'new' ? styles.fresh : 'quiet')}>{WORDS[status] || 'Goes deeper'}</span>
          )}
        </span>
        {busy ? <Loading size={24} label="Opening" /> : locked ? <Lock /> : null}
      </Button>
    </li>
  )
}
