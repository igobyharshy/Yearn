import styles from './Nudge.module.css'

/** What a notification looks like when it arrives. A picture of one, so nothing in it can be pressed. */
export function NudgePreview({ title, body }: { title: string; body: string }) {
  return (
    <figure className={styles.nudge}>
      <img src="/icon-192.png" alt="" width={40} height={40} />
      <div><p className="label-m quiet">Yearn, now</p><p className="title-s">{title}</p><p className="body-m">{body}</p></div>
    </figure>
  )
}
