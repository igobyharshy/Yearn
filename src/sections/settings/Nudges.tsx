import { useMutation } from '@tanstack/react-query'
import { type ReactNode, useEffect, useState } from 'react'
import Bell from '~icons/material-symbols/notifications-active-outline-rounded'
import { type DeviceState, type NudgeSettings as Choices, sendTest, turnOff, useNudgeSettings, useThisDevice } from '@/lib/nudges'
import { isDesktopApp, isNative } from '@/lib/platform'
import { problemOf } from '@/lib/query'
import { useSpace } from '@/lib/space'
import { useTurnOn } from '@/shell/useTurnOn'
import { Button, cx, Field, NudgePreview, Problem, Skeleton, snack, Switch } from '@/ui'
import { Group } from './index'
import styles from './settings.module.css'

export function NudgeSettings() {
  const { me, partner } = useSpace()
  const name = partner?.display_name ?? 'your partner'
  const { data, save, refetch, ...query } = useNudgeSettings(me.id)
  const change = (v: Partial<Choices>) => save.mutate(v, { onError: (e) => snack(e.message) })
  const problem = problemOf({ data, ...query })
  const set = (key: 'answers' | 'messages' | 'plans' | 'checkins' | 'repair' | 'reminder' | 'quiet') => ({ isSelected: data?.[key], onChange: (v: boolean) => change({ [key]: v }) })
  return (
    <>
      <ThisDevice name={partner?.display_name ?? 'Your partner'} />
      {problem ? <Problem error={problem} retry={() => void refetch()} /> : !data ? <Skeleton height={320} radius={28} /> : (
        <>
          <Group title="Tell me about" note="On every device where you have notifications on.">
            <div className={styles.topics}>
              <Switch label="Answers" note={`When ${name} answers, or finishes a game or quiz`} {...set('answers')} />
              <Switch label="Messages" note={`When ${name} writes in a conversation`} {...set('messages')} />
              <Switch label="Plans" note="When you are given a to-do, or a date is added" {...set('plans')} />
              <Switch label="Weekly check-ins" note={`When ${name} has done theirs`} {...set('checkins')} />
              <Switch label="Repair" note="Only says that something is waiting, not that it is Repair" {...set('repair')} />
            </div>
          </Group>
          <Group title="Once a day" note="Today's question if it is still open, a to-do that is due, or a date tomorrow. When there is nothing, nothing comes. After a week away it stops until you are back.">
            <Switch label="Daily reminder" {...set('reminder')} />
            {data.reminder && <Time label="At" value={data.reminder_at} onChange={(reminder_at) => change({ reminder_at })} />}
          </Group>
          <Group title="Quiet hours" note="What happens in this time waits until it is over. The daily reminder still comes when you asked for it.">
            <Switch label="Keep quiet at night" {...set('quiet')} />
            {data.quiet && (
              <div className={styles.times}>
                <Time label="From" value={data.quiet_from} onChange={(quiet_from) => change({ quiet_from })} />
                <Time label="Until" value={data.quiet_to} onChange={(quiet_to) => change({ quiet_to })} />
              </div>
            )}
          </Group>
        </>
      )}
    </>
  )
}

/** Saves once there is a whole time, so clearing the hours to type new ones changes nothing yet. */
function Time({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [typed, setTyped] = useState(value)
  useEffect(() => setTyped(value), [value])
  return <Field className={styles.time} label={label} type="time" value={typed} onBlur={() => { if (!typed) setTyped(value) }}
    onChange={(v) => { setTyped(v); if (/^\d\d:\d\d$/.test(v) && v !== value) onChange(v) }} />
}

const WHY: Partial<Record<DeviceState, ReactNode>> = {
  off: 'Yearn tells you when something is waiting. It never shows what either of you wrote.',
  on: 'Notifications are on for this device.',
  blocked: isNative
    ? 'Notifications are blocked for Yearn. Allow them in your phone\'s settings, under Apps, Yearn, Notifications. Then come back here.'
    : 'Your browser is blocking notifications for Yearn. Allow them in the site settings, next to the address. Then come back here.',
  install: <>On an iPhone or iPad, Yearn has to be on your Home Screen first. In Safari tap Share, then <b>Add to Home Screen</b>. Open Yearn from there and come back to this page.</>,
  none: isDesktopApp ? 'The computer app cannot show notifications. Yearn in your browser and on your phone can.'
    : isNative ? 'This version of the app cannot show notifications yet. Yearn in your phone\'s browser can.'
    : 'This browser cannot show notifications. Chrome, Edge, Firefox and Safari can, outside a private window.',
}

function ThisDevice({ name }: { name: string }) {
  const device = useThisDevice()
  const on = useTurnOn()
  const off = useMutation({ mutationFn: turnOff })
  const test = useMutation({ mutationFn: sendTest, onSuccess: () => snack('Sent. It should arrive in a few seconds.'), onError: (e) => snack(e.message) })
  return (
    <section className={cx('tile', styles.device)} data-tone="deep" aria-label="This device">
      <NudgePreview title={`${name} has answered`} body="Answer to open it." />
      <p className="body-l" role="status">{WHY[device]}</p>
      {(device === 'off' || (device === 'loading' && !on.isPending)) && <Button icon={<Bell />} isDisabled={device === 'loading'} busy={on.isPending} onPress={() => on.mutate()}>Turn on notifications</Button>}
      {device === 'on' && (
        <div className={styles.inline}>
          <Button look="filled" busy={test.isPending} onPress={() => test.mutate()}>Send me a test</Button>
          <Button look="text" busy={off.isPending} onPress={() => off.mutate()}>Turn off here</Button>
        </div>
      )}
    </section>
  )
}
