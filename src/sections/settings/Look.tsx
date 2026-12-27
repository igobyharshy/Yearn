import type { CSSProperties } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import { ACCENTS, type Accent } from '@/design/accents'
import { haptic } from '@/lib/haptics'
import { type LookStyle, setLook, type Theme, useLook } from '@/lib/theme'
import { Choice, Shape } from '@/ui'
import { Group } from './index'
import styles from './Look.module.css'

const STYLES: { id: LookStyle; label: string; note: string }[] = [
  { id: 'playful', label: 'Playful', note: 'Big tiles, big numbers, more colour' },
  { id: 'standard', label: 'Standard', note: 'Calm surfaces and plain type' },
]

/** How Yearn looks on this device: a style, two colours, and light or dark. Each one is kept as you pick it. */
export function LookSettings() {
  const look = useLook()
  return (
    <>
      <Group title="Style">
        <RadioGroup aria-label="Style" value={look.style} onChange={(v) => { haptic.select(); setLook({ style: v as LookStyle }) }} orientation="horizontal" className={styles.styles}>
          {STYLES.map((s) => (
            <Radio key={s.id} value={s.id} className={styles.style!}>
              <Preview style={s.id} />
              <span className={styles.words}><span className="title-m">{s.label}</span><span className="body-m quiet">{s.note}</span></span>
            </Radio>
          ))}
        </RadioGroup>
      </Group>
      <Group title="Colours" note="One is yours and one is your partner's. They stand for the two of you on every screen.">
        <RadioGroup aria-label="Colours" value={look.accent} onChange={(v) => { haptic.select(); setLook({ accent: v as Accent }) }} orientation="horizontal" className={styles.accents}>
          {ACCENTS.map((a) => (
            <Radio key={a.id} value={a.id} className={styles.accent!}>
              <span className={styles.swatch} data-accent={a.id} aria-hidden><Shape shape="cookie" size={34} /><Shape shape="cookie" size={34} /></span>
              <span className="label-m">{a.label}</span>
            </Radio>
          ))}
        </RadioGroup>
      </Group>
      <Group title="Light or dark">
        <Choice<Theme> label="Light or dark" hideLabel value={look.theme} onChange={(theme) => setLook({ theme })}
          options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Like my device' }]} />
      </Group>
      <p className="body-m quiet">This is only for this device, so your partner's Yearn stays as they like it. If you have asked your device for less movement, Yearn keeps still.</p>
    </>
  )
}

/** The style in small, drawn with the colours you have now. */
function Preview({ style }: { style: LookStyle }) {
  return (
    <span className={styles.preview} data-look={style} aria-hidden>
      <span><b>7</b></span><span><Shape shape="clover" size={30} /></span>
      <span>{[60, 84, 46].map((w) => <i key={w} style={{ '--w': `${w}%` } as CSSProperties} />)}</span>
    </span>
  )
}
