import { useEffect, useRef, useState } from 'react'
import { ProgressBar } from 'react-aria-components'
import { useNavigate } from 'react-router'
import { type UpdateView, update, updateWords, useUpdate } from '@/lib/update'
import { Button, cx, Dialog, snack } from '@/ui'
import styles from './Update.module.css'

const SEEN = 'yearn.version'
const PLACE = '/settings/version'

/** Says once that a newer version is ready, wherever you are, and once that it has been installed. */
export function UpdateNews() {
  const view = useUpdate()
  const navigate = useNavigate()
  const said = useRef<string>(null)
  const { version } = view ?? {}
  const latest = view?.latest?.version
  useEffect(() => {
    if (!version) return
    const before = localStorage.getItem(SEEN)
    localStorage.setItem(SEEN, version)
    if (before && before !== version) snack(`Yearn is updated to ${version}.`)
  }, [version])
  useEffect(() => {
    if (!latest || said.current === latest) return
    said.current = latest
    // Today and Settings show the offer itself.
    if (!['/today', PLACE].includes(location.pathname)) snack(`Yearn ${latest} is ready.`, { label: 'Look', run: () => void navigate(PLACE) })
  }, [latest, navigate])
  return null
}

/**
 * The newer version, for as long as there is one, so it cannot get lost. With `always` it also says that this version
 * is the newest, and looks again.
 */
export function UpdateCard({ always }: { always?: boolean }) {
  const view = useUpdate()
  const [asking, setAsking] = useState(false)
  if (!view || (!view.latest && !always)) return null
  const [title, note] = updateWords(view)
  const start = () => (view.allowed ? void update.install() : setAsking(true))
  return (
    <section className={cx('tile', styles.card)} aria-label="App update" data-tone={view.latest ? 'you' : undefined}>
      <div className={styles.words} role="status">
        <p className="title-m">{title}</p>
        {/* The numbers change many times a second. The bar below reads them out at a calmer pace. */}
        <p className="body-m" aria-hidden={view.state === 'downloading' || undefined}>{note}</p>
      </div>
      <Action view={view} start={start} />
      {(view.state === 'downloading' || view.state === 'installing') && (
        <ProgressBar className={styles.bar} aria-label={title} isIndeterminate={view.state === 'installing'} value={view.done ?? 0} maxValue={view.latest?.size ?? 1}>
          {({ percentage, isIndeterminate }) => <span data-unknown={isIndeterminate || undefined} style={{ scale: `${isIndeterminate ? 1 : (percentage ?? 0) / 100} 1` }} />}
        </ProgressBar>
      )}
      <Dialog open={asking} onClose={() => setAsking(false)} title="Let Yearn update itself?"
        actions={<><Button look="text" onPress={() => setAsking(false)}>Not now</Button>
          <Button onPress={() => { setAsking(false); update.allow().catch((e: Error) => snack(e.message)) }}>Open settings</Button></>}>
        <p>Android asks for this once. Turn on "Allow from this source", then come back. The update carries on by itself.</p>
      </Dialog>
    </section>
  )
}

function Action({ view: { state, latest }, start }: { view: UpdateView; start: () => void }) {
  if (state === 'installing') return null
  if (state === 'downloading') return <Button look="text" onPress={() => void update.cancel()}>Cancel</Button>
  if (latest) return <Button onPress={start}>{state === 'failed' ? 'Try again' : 'Update'}</Button>
  return <Button look="tonal" busy={state === 'checking'} onPress={() => void update.check()}>{state === 'failed' ? 'Try again' : 'Check'}</Button>
}
