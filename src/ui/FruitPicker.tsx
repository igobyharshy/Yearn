import type { CSSProperties, ReactNode } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'
import { FACES, FRUIT_COLORS, type FruitLook, FRUITS } from '@/design/fruits'
import { haptic } from '@/lib/haptics'
import { Fruit } from './Fruit'
import styles from './FruitPicker.module.css'

/** Which fruit to be, its expression and its colour. Every choice is shown on the fruit as it is now. */
export function FruitPicker({ look, onChange }: { look: FruitLook; onChange: (look: FruitLook) => void }) {
  return (
    <div className={styles.picker}>
      <Pick label="Fruit" value={look.fruit} options={FRUITS} onChange={(fruit) => onChange({ ...look, fruit })} draw={(fruit) => <Fruit look={{ ...look, fruit, face: 'happy' }} size={48} />} />
      <Pick label="Expression" value={look.face} options={FACES} onChange={(face) => onChange({ ...look, face })} draw={(face) => <Fruit look={{ ...look, face }} size={48} />} />
      <RadioGroup aria-label="Colour" value={look.color} orientation="horizontal" className={styles.part} onChange={(v) => { haptic.select(); onChange({ ...look, color: v as FruitLook['color'] }) }}>
        <span className="title-l" aria-hidden>Colour</span>
        <div className={styles.grid}>
          {FRUIT_COLORS.map((c) => <Radio key={c.id} value={c.id} aria-label={c.label} className={styles.color!}><i style={{ '--color': c.hex } as CSSProperties} /></Radio>)}
        </div>
      </RadioGroup>
    </div>
  )
}

function Pick<T extends string>({ label, value, options, onChange, draw }: {
  label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (id: T) => void; draw: (id: T) => ReactNode
}) {
  return (
    <RadioGroup aria-label={label} value={value} orientation="horizontal" className={styles.part} onChange={(v) => { haptic.select(); onChange(v as T) }}>
      <span className="title-l" aria-hidden>{label}</span>
      <div className={styles.grid}>
        {options.map((o) => <Radio key={o.id} value={o.id} className={styles.option!}>{draw(o.id)}<span className="label-m">{o.label}</span></Radio>)}
      </div>
    </RadioGroup>
  )
}
