import { type ComponentType, type SVGProps, useMemo, useState } from 'react'
import { Button as Plain, Link, Radio, RadioGroup } from 'react-aria-components'
import { useLocation } from 'react-router'
import Go from '~icons/material-symbols/arrow-forward-rounded'
import Edit from '~icons/material-symbols/edit-outline-rounded'
import Food from '~icons/material-symbols/restaurant-rounded'
import Heart from '~icons/material-symbols/favorite-rounded'
import Soap from '~icons/material-symbols/soap-rounded'
import Quiet from '~icons/material-symbols/volume-off-outline-rounded'
import Loud from '~icons/material-symbols/volume-up-outline-rounded'
import { ago } from '@/lib/dates'
import { haptic } from '@/lib/haptics'
import { type Care, hasTank, homeIn, inWater, type Pet, useCare, useNames, useNow, usePets, useRenamePet, NAME_LENGTH, tankIn, wellbeing, wornBy, MOST_PETS } from '@/lib/pets'
import { ACTIVITIES } from '@/pets/activities'
import type { Mode } from '@/pets/life'
import { type Moment, Scene } from '@/pets/Scene'
import { useSounds, wakeSounds } from '@/pets/sounds'
import { Sprite } from '@/pets/Sprite'
import { LOOKS, type PetKind, typeLabel } from '@/pets/sprites'
import { Button, ButtonLink, cx, Dialog, Field, IconButton, Problem, Skeleton, snack } from '@/ui'
import styles from './pets.module.css'

const CARE: { how: Care; label: string; done: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { how: 'feed', label: 'Feed', done: 'Fed', icon: Food },
  { how: 'pet', label: 'Pet', done: 'Petted', icon: Heart },
  { how: 'clean', label: 'Clean', done: 'Cleaned', icon: Soap },
]

const EARNING = 'Every answer in your own words earns 5 coins, and every pick in a quiz or game earns 1.'

/** Everything about the pets on one page: where they live, the one you chose, and your coins. */
export function PetsView() {
  const { home, coins, error, isPending, refetch } = usePets()
  // Whoever has just moved in comes first.
  const arrived = (useLocation().state as { pet?: string } | null)?.pet
  const [chosen, setChosen] = useState<string | null>(arrived ?? null)
  const [moment, setMoment] = useState<Moment | null>(null)
  const [modes, setModes] = useState<Record<string, Mode>>({})
  const [said, setSaid] = useState('')
  const care = useCare()
  const [land, water] = useMemo(() => [home?.pets.filter((p) => !inWater(p)) ?? [], home?.pets.filter(inWater) ?? []], [home])
  const tank = useMemo(() => (home && hasTank(home) ? tankIn(home) : null), [home])
  if (isPending) return <Skeleton height={420} radius={28} />
  if (error || !home) return <Problem error={error} retry={refetch} />
  if (!home.pets.length) return <FirstPet />
  const pet = home.pets.find((p) => p.id === chosen) ?? home.pets[0]!
  const show = (m: Omit<Moment, 'id' | 'at'>) => { wakeSounds(); setMoment({ ...m, id: pet.id, at: Date.now() }) }
  const lookAfter = (how: Care) => {
    show({ how })
    setSaid(`${CARE.find((c) => c.how === how)!.done} ${pet.name}.`)
    care.mutate({ id: pet.id, how }, { onError: (e) => { setSaid(''); snack(e.message) } })
  }
  const scene = { moment, chosen: pet.id, onPick: setChosen, onPet: () => lookAfter('pet'), onMode: (id: string, mode: Mode) => setModes((all) => ({ ...all, [id]: mode })) }
  return (
    <div className={styles.pets}>
      <div className={styles.scenes}>
        {land.length > 0 && <div className={cx('tile', styles.place)} data-here={!inWater(pet) || undefined}><Scene pets={land} home={homeIn(home)} {...scene} /></div>}
        {tank && <div className={cx('tile', styles.place)} data-here={inWater(pet) || undefined}><Scene pets={water} tank={tank} {...scene} /></div>}
      </div>
      <Play key={pet.kind} pet={pet} mode={modes[pet.id]} onShow={(m, words) => { show(m); setSaid(words) }} />
      {home.pets.length > 1 && (
        <RadioGroup aria-label="Your pets" orientation="horizontal" value={pet.id} onChange={(id) => { haptic.select(); setChosen(id) }} className={styles.everyone}>
          {home.pets.map((p) => <Radio key={p.id} value={p.id} className={styles.one!}><Sprite kind={p.kind} type={p.type} worn={wornBy(p)} size={56} /><span className="label-l">{p.name}</span></Radio>)}
        </RadioGroup>
      )}
      <div className={styles.below}>
        <PetCard key={pet.id} pet={pet} onCare={lookAfter} />
        <p className="visually-hidden" role="status">{said}</p>
        <section className={cx('tile', styles.coins)} data-tone="them">
          <h2 className={styles.count}><span className="number">{coins ?? '…'}</span> <span className="title-m">{coins === 1 ? 'coin' : 'coins'} for the two of you</span></h2>
          <p className="body-m">{EARNING}</p>
          <div className={styles.ways}>
            <ButtonLink href="/us/pet-shop" routerOptions={{ state: { pet: pet.id } }}>Pet shop</ButtonLink>
            {home.pets.length < MOST_PETS && <ButtonLink href="/us/new-pet" look="tonal">Get another pet</ButtonLink>}
          </div>
          {home.pets.length >= MOST_PETS && <p className="body-m">Your home is full. Ten pets is the most that fit.</p>}
        </section>
      </div>
    </div>
  )
}

export function FirstPet() {
  return (
    <section className={cx('tile', styles.first)} data-tone="deep">
      <div className={styles.parade} aria-hidden>
        <Sprite kind="cat" type="calico" size={84} /><Sprite kind="axolotl" type="pink" size={84} /><Sprite kind="penguin" type="classic" size={84} />
      </div>
      <h2 className="headline-m">A pet for the two of you</h2>
      <p className="body-l">Choose one, give it a name, and look after it together. The first one is free, and so are feeding, petting and cleaning.</p>
      <ButtonLink href="/us/new-pet" size="l">Choose a pet</ButtonLink>
    </section>
  )
}

/** What you can do with the one you chose, besides looking after it. It is for fun: nothing here is kept or counted. */
function Play({ pet, mode, onShow }: { pet: Pet; mode: Mode | undefined; onShow: (m: Omit<Moment, 'id' | 'at'>, said: string) => void }) {
  const [sounds, setSounds] = useSounds()
  const resting = mode === 'sleep' || mode === 'tobed'
  return (
    <div role="group" aria-label={`Play with ${pet.name}`} className={styles.play}>
      <IconButton label={sounds ? 'Turn sounds off' : 'Turn sounds on'} look="tonal" onPress={() => { setSounds(!sounds); wakeSounds() }}>{sounds ? <Loud /> : <Quiet />}</IconButton>
      {ACTIVITIES[pet.kind].map(({ id, label }) => <Button key={id} look="tonal" onPress={() => onShow({ how: 'play', activity: id }, `${pet.name}: ${label}`)}>{label}</Button>)}
      <Button look="tonal" onPress={() => onShow({ how: 'call' }, `${pet.name} heard you.`)}>{resting ? 'Wake up' : 'Call'}</Button>
      {!resting && <Button look="tonal" onPress={() => onShow({ how: 'sleep' }, `${pet.name} is off to bed.`)}>Go to bed</Button>}
    </div>
  )
}

function PetCard({ pet, onCare }: { pet: Pet; onCare: (how: Care) => void }) {
  const now = useNow()
  const [editing, setEditing] = useState(false)
  return (
    <section className={cx('tile', styles.card)}>
      <header>
        <Sprite kind={pet.kind} type={pet.type} worn={wornBy(pet)} size={72} />
        <div className={styles.words}><h2 className="headline-s">{pet.name}</h2><p className="body-m quiet">{typeLabel(pet.kind, pet.type)}</p></div>
        <IconButton label={`Change ${pet.name}`} onPress={() => setEditing(true)}><Edit /></IconButton>
      </header>
      <div className={styles.care}>
        {CARE.map(({ how, label, done, icon: Icon }) => {
          const { at, level, words } = wellbeing(pet, how, now)
          return (
            <Plain key={how} className={styles.do} aria-label={`${label} ${pet.name}. ${words}`} onPressStart={() => haptic.tap()} onPress={() => onCare(how)}>
              <span className={styles.icon}><Icon /></span>
              <span className="title-m">{label}</span>
              <span className={styles.meter}><i style={{ width: `${level * 100}%` }} /></span>
              <span className="body-s">{words}</span>
              <span className="body-s quiet">{at ? `${done} ${ago(at, Math.max(now, Date.parse(at)))}` : 'Not yet'}</span>
            </Plain>
          )
        })}
      </div>
      <EditPet pet={pet} open={editing} onClose={() => setEditing(false)} />
    </section>
  )
}

function EditPet({ pet, open, onClose }: { pet: Pet; open: boolean; onClose: () => void }) {
  return <Dialog open={open} onClose={onClose} title={`Change ${pet.name}`}>{open && <EditForm pet={pet} onClose={onClose} />}</Dialog>
}

function EditForm({ pet, onClose }: { pet: Pet; onClose: () => void }) {
  const [name, setName] = useState(pet.name)
  const [type, setType] = useState(pet.type)
  const rename = useRenamePet()
  return (
    <form className={styles.form} onSubmit={(e) => {
      e.preventDefault()
      if (name.trim()) rename.mutate({ id: pet.id, name: name.trim(), type }, { onSuccess: onClose, onError: (x) => snack(x.message) })
    }}>
      <Field label="Name" value={name} onChange={setName} maxLength={NAME_LENGTH} autoComplete="off" />
      <TypePicker kind={pet.kind} value={type} onChange={setType} />
      <div className={styles.formActions}>
        <Button look="text" onPress={onClose}>Cancel</Button>
        <Button type="submit" busy={rename.isPending} isDisabled={!name.trim()}>Save</Button>
      </div>
    </form>
  )
}

/** The five types of one kind, such as tabby or calico. */
export function TypePicker({ kind, value, onChange }: { kind: PetKind; value: string; onChange: (type: string) => void }) {
  return (
    <RadioGroup aria-label="Type" orientation="horizontal" value={value} onChange={(v) => { haptic.select(); onChange(v) }} className={styles.types}>
      {LOOKS[kind].map((l) => <Radio key={l.id} value={l.id} className={styles.option!}><Sprite kind={kind} type={l.id} size={56} /><span className="label-m">{l.label}</span></Radio>)}
    </RadioGroup>
  )
}

/** The way in, from another page. */
export function PetsLink({ invite, className }: { invite?: boolean; className?: string }) {
  const pets = usePets().home?.pets
  const names = useNames(pets ?? [])
  if (!pets || (!pets.length && !invite)) return null
  const shown = pets.length ? pets.slice(0, 3) : [{ id: 'cat', kind: 'cat', type: 'calico', head: null, neck: null, eyes: null } as const]
  return (
    <Link href="/us/pets" className={cx('tile', styles.link, className)}>
      <span className={styles.group}>{shown.map((p) => <Sprite key={p.id} kind={p.kind} type={p.type} worn={wornBy(p)} size={52} />)}</span>
      <span className={styles.words}><span className="title-m">{pets.length ? names : 'A pet for the two of you'}</span>
        <span className="body-m quiet">{pets.length ? 'See how they are doing' : 'The first one is free'}</span></span>
      <Go className={styles.arrow} />
    </Link>
  )
}
