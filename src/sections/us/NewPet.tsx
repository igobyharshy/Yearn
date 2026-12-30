import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Radio, RadioGroup } from 'react-aria-components'
import { haptic } from '@/lib/haptics'
import { costOf, hasTank, MOST_PETS, NAME_LENGTH, useAdopt, usePets } from '@/lib/pets'
import { Sprite } from '@/pets/Sprite'
import { IN_WATER, KIND_LABEL, KINDS, LOOKS, type PetKind, typeLabel } from '@/pets/sprites'
import { Page, Panes } from '@/shell/Page'
import { Button, cx, Empty, Field, Problem, Skeleton, snack } from '@/ui'
import styles from './pets.module.css'
import { TypePicker } from './Pets'

/** Choose a kind, then a type, then a name. */
export function NewPet() {
  const { home, coins, error, isPending, refetch } = usePets()
  const [kind, setKind] = useState<PetKind>('cat')
  const [type, setType] = useState<string>(LOOKS.cat[0].id)
  const page = (children: React.ReactNode, side?: React.ReactNode) => <Page title="New pet" back="/us/pets"><Panes main={<div className={styles.main}>{children}</div>} side={side} /></Page>
  if (isPending) return page(<Skeleton height={420} radius={28} />)
  if (error || !home) return page(<Problem error={error} retry={refetch} />)
  if (home.pets.length >= MOST_PETS) return page(<Empty title="Your home is full">Ten pets is the most that fit.</Empty>)

  const choose = (k: PetKind) => { haptic.select(); setKind(k); setType(LOOKS[k][0].id) }
  const cost = costOf(kind, home)
  return page(
    // One group, so the arrow keys go through all of them.
    <RadioGroup aria-label="Pet" value={kind} onChange={(k) => choose(k as PetKind)} className={styles.kinds}>
      {([['At home', false], ['In the tank', true]] as const).map(([title, water]) => (
        <section key={title} className={cx('tile', styles.kindGroup)}>
          <h2 className="title-l">{title}</h2>
          {water && home.pets.length > 0 && !hasTank(home) && <p className="body-m quiet">The first pet in the water needs a tank, for {home.prices.tank} coins.</p>}
          <div className={styles.kindGrid}>
            {KINDS.filter((k) => IN_WATER.has(k) === water).map((k) => (
              <Radio key={k} value={k} className={styles.option!}><Sprite kind={k} type={k === kind ? type : LOOKS[k][0].id} size={64} /><span className="label-m">{KIND_LABEL[k]}</span></Radio>
            ))}
          </div>
        </section>
      ))}
    </RadioGroup>,
    <Bring kind={kind} type={type} onType={setType} cost={cost} coins={coins} />,
  )
}

function Bring({ kind, type, onType, cost, coins }: { kind: PetKind; type: string; onType: (t: string) => void; cost: { pet: number; tank: number }; coins: number | undefined }) {
  const [name, setName] = useState('')
  const [empty, setEmpty] = useState(false)
  // Made once, so pressing again after a lost connection does not bring home two.
  const id = useRef(crypto.randomUUID())
  const adopt = useAdopt()
  const navigate = useNavigate()
  const total = cost.pet + cost.tank
  const short = total > 0 && (coins ?? 0) < total
  return (
    <form className={cx('tile', styles.bring)} data-tone="deep" onSubmit={(e) => {
      e.preventDefault()
      if (!name.trim()) return setEmpty(true)
      adopt.mutate({ id: id.current, kind, type, name: name.trim(), cost: total }, {
        onSuccess: () => { snack(`${name.trim()} has moved in.`); void navigate('/us/pets', { replace: true, viewTransition: true, state: { pet: id.current } }) },
        onError: (x) => snack(x.message),
      })
    }}>
      <div className={styles.preview}><Sprite kind={kind} type={type} size={140} /><h2 className="title-l">{typeLabel(kind, type)}</h2></div>
      <TypePicker kind={kind} value={type} onChange={onType} />
      <Field label="Name" value={name} onChange={(v) => { setName(v); setEmpty(false) }} maxLength={NAME_LENGTH} autoComplete="off" error={empty ? 'Give your pet a name.' : null} />
      <p className="body-m">
        {total === 0 ? `Your first pet is free${IN_WATER.has(kind) ? ', and so is its tank' : ''}.`
          : short ? `This costs ${total} coins${cost.tank ? `, ${cost.tank} of them for the tank` : ''}. You have ${coins ?? 0}. Answer more questions together to earn some.`
          : `This costs ${total} coins${cost.tank ? `, ${cost.tank} of them for the tank` : ''}. You have ${coins}.`}
      </p>
      <Button type="submit" size="l" busy={adopt.isPending} isDisabled={short}>{total ? `Bring home for ${total} coins` : 'Bring home'}</Button>
    </form>
  )
}
