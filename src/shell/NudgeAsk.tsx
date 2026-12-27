import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { enter } from '@/design/motion'
import { useThisDevice } from '@/lib/nudges'
import { Button, ButtonLink, cx } from '@/ui'
import styles from './NudgeAsk.module.css'
import { useTurnOn } from './useTurnOn'

const ANSWERED = 'yearn.nudges.asked'

/**
 * Offers notifications in the moment they make sense: you have done your part, and now you wait. Never on arrival, and
 * after "Not now" never again. They stay in Settings.
 */
export function NudgeAsk({ title }: { title: string }) {
  const device = useThisDevice()
  const [asked, setAsked] = useState(() => localStorage.getItem(ANSWERED) !== null)
  const turn = useTurnOn()
  const done = () => { localStorage.setItem(ANSWERED, '1'); setAsked(true) }
  return (
    <AnimatePresence initial={false}>
      {!asked && (device === 'off' || device === 'install') && (
        <motion.section key="ask" {...enter} className={cx('tile', styles.ask)} aria-label="Notifications">
          <div><h2 className="title-m">{title}</h2>
            <p className="body-m">Yearn can tell you. It never shows what either of you wrote.</p></div>
          <div className={styles.row}>
            {device === 'install'
              ? <ButtonLink href="/settings/notifications" look="tonal">Show me how</ButtonLink>
              : <Button look="tonal" busy={turn.isPending} onPress={() => turn.mutate()}>Turn on</Button>}
            <Button look="text" onPress={done}>Not now</Button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
