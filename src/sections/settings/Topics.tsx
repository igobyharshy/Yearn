import { useMyTopics } from '@/lib/account'
import { problemOf } from '@/lib/query'
import { Problem, Skeleton, snack, Switch } from '@/ui'
import { Group } from './index'
import styles from './settings.module.css'

export function TopicSettings() {
  const { topics, mine, save, isOn } = useMyTopics()
  const error = problemOf(topics) ?? problemOf(mine)
  if (error) return <Problem error={error} retry={() => { void topics.refetch(); void mine.refetch() }} />
  if (!topics.data || !mine.data) return <Skeleton height={480} radius={24} />
  const row = (t: (typeof topics.data)[number]) => (
    <Switch key={t.slug} label={t.label} note={t.description} isSelected={isOn(t)} onChange={(enabled) => save.mutate({ topic: t.slug, enabled }, { onError: (e) => snack(e.message) })} />
  )
  return (
    <>
      <Group title="On unless you turn them off" note="A topic only comes up when you both have it on. We never say who turned one off. Questions you have already opened stay in Talk.">
        <div className={styles.topics}>{topics.data.filter((t) => !t.sensitive).map(row)}</div>
      </Group>
      <Group title="Off until you both turn them on"><div className={styles.topics}>{topics.data.filter((t) => t.sensitive).map(row)}</div></Group>
    </>
  )
}
