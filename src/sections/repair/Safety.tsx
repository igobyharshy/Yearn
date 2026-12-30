import { useState } from 'react'
import { useNavigate } from 'react-router'
import Call from '~icons/material-symbols/call-outline'
import Down from '~icons/material-symbols/keyboard-arrow-down-rounded'
import Open from '~icons/material-symbols/open-in-new-rounded'
import { fromIsoDate, timezone } from '@/lib/dates'
import { Button, cx } from '@/ui'
import { CHECKED, COUNTRIES, type Country, EVERYWHERE, guessCountry, type Line } from './help'
import styles from './repair.module.css'

const SIGNS = [
  'I am afraid of how my partner might react to this.',
  'My partner has hurt, pushed, held or threatened me, or someone close to me.',
  'My partner controls my money, my phone, or who I can see.',
  'I am worried that I or somebody else could get hurt, or I am thinking of hurting myself.',
]

/**
 * Asked before anyone writes anything. What you press stays in this component: it is not saved, not sent and not in the
 * address, and your partner is never told that you stopped here. It asks for one answer about the whole list, so that
 * somebody looking over your shoulder learns nothing either.
 */
export function SafetyCheck({ about, onSafe }: { about?: string; onSafe: () => void }) {
  const [help, setHelp] = useState(false)
  if (help) return <Help onBack={() => setHelp(false)} />
  return (
    <div className={cx('tile', styles.step)}>
      <header className={styles.head}>
        {about && <p className="title-s quiet">Before you write about “{about}”</p>}
        <h2 className="headline-l">First, for you alone</h2>
        <p className="body-l quiet measure">Repair only helps when you are both safe, so everyone reads this once before they start. Is any of it true for you?</p>
      </header>
      <ul className={styles.signs}>{SIGNS.map((s) => <li key={s} className="body-l">{s}</li>)}</ul>
      <div className={styles.answers}>
        <Button size="l" look="tonal" wide onPress={onSafe}>None of these</Button>
        <Button size="l" look="tonal" wide onPress={() => setHelp(true)}>One or more</Button>
      </div>
      <p className="body-m quiet measure">We do not ask which one. Nothing is saved, and your partner cannot find out what you answer.</p>
    </div>
  )
}

function Help({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate()
  return (
    <div className={cx('tile', styles.step)}>
      <Button look="danger" className={styles.leave} onPress={() => void navigate('/today', { replace: true })}>Leave this page</Button>
      <h2 className="headline-l">This is not the right tool for that</h2>
      <p className="body-l measure">Working through a disagreement together only works when you are both safe. The people below are trained for exactly this, and you can talk to them without deciding anything. Nothing here was saved or sent.</p>
      <LocalHelp />
      <Button look="text" className={styles.go} onPress={onBack}>I pressed that by mistake</Button>
    </div>
  )
}

/** Who to call, for the country this device seems to be in. Nothing about it is kept. */
export function LocalHelp() {
  const [code, setCode] = useState(() => guessCountry(timezone()))
  const country = COUNTRIES.find((c) => c.code === code)
  return (
    <>
      <div className={styles.country}>
        <label htmlFor="country" className="title-s">Where are you?</label>
        <div><select id="country" value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">Somewhere else</option>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select><Down /></div>
      </div>
      {country && <p className="body-l">If you are in danger now, call <a href={`tel:${country.emergency.split(' ')[0]}`} className={styles.emergency}>{country.emergency}</a>.</p>}
      <Lines country={country} />
      <p className="body-m quiet measure">A call can show in the call history or on the bill of a phone you share. If someone checks this device, use another one. Numbers checked {fromIsoDate(CHECKED).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
    </>
  )
}

function Lines({ country }: { country?: Country }) {
  return (
    <ul className={styles.lines}>
      {[...(country?.lines ?? []), EVERYWHERE].map((l) => <HelpLine key={l.name} line={l} />)}
    </ul>
  )
}

function HelpLine({ line }: { line: Line }) {
  return (
    <li>
      <a href={line.call ? `tel:${line.call.replace(/[^\d+]/g, '')}` : line.web} {...(line.web ? { target: '_blank', rel: 'noreferrer' } : {})}>
        <span><span className="title-m">{line.name}</span><span className="body-m quiet">{line.note}</span></span>
        <span className="title-m nums">{line.call ?? 'Open'}</span>
        {line.call ? <Call /> : <Open />}
      </a>
    </li>
  )
}
