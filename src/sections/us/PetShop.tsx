import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button as Plain, Radio, RadioGroup } from 'react-aria-components'
import { useLocation } from 'react-router'
import { haptic } from '@/lib/haptics'
import { hasTank, type Home, homeIn, inWater, owns, type Pet, type Place, tankIn, useBuy, useDress, usePets, usePlace, useTreat, wornBy } from '@/lib/pets'
import { FOODS, type OutfitId, OUTFITS, WEAR_SPOTS } from '@/pets/extras'
import { type Moment, Scene } from '@/pets/Scene'
import { type HomeId, HOMES, ORNAMENTS, paintHome, paintTank, PLANTS, SANDS, SCENE, type Tank, WATERS } from '@/pets/scenes'
import { wakeSounds } from '@/pets/sounds'
import { FoodPicture, Sprite } from '@/pets/Sprite'
import art from '@/pets/pets.module.css'
import { Page } from '@/shell/Page'
import { Button, Choice, cx, Dialog, Problem, Skeleton, snack } from '@/ui'
import styles from './pets.module.css'
import { FirstPet } from './Pets'

type Shelf = 'outfits' | 'foods' | 'home' | 'tank'
/** Something on a shelf that someone has pressed and does not have yet. */
interface Wanted { id: string; label: string; picture: ReactNode; use: () => void }

export function PetShop() {
  const { home, coins, error, isPending, refetch } = usePets()
  return (
    <Page title="Pet shop" back="/us/pets">
      <div className={styles.main}>
        {isPending ? <Skeleton height={420} radius={28} /> : error || !home ? <Problem error={error} retry={refetch} />
          : home.pets.length ? <Shop home={home} coins={coins} /> : <FirstPet />}
      </div>
    </Page>
  )
}

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[]

function Shop({ home, coins }: { home: Home; coins: number | undefined }) {
  const asked = (useLocation().state as { pet?: string } | null)?.pet
  const [chosen, setChosen] = useState(asked ?? null)
  const [shelf, setShelf] = useState<Shelf>('outfits')
  const [wanted, setWanted] = useState<Wanted | null>(null)
  const [moment, setMoment] = useState<Moment | null>(null)
  const dress = useDress()
  const place = usePlace()
  const pet = home.pets.find((p) => p.id === chosen) ?? home.pets[0]!
  const tank = useMemo(() => tankIn(home), [home])
  const water = shelf === 'tank' || (shelf !== 'home' && inWater(pet))
  const here = useMemo(() => home.pets.filter((p) => inWater(p) === water), [home, water])
  const failed = { onError: (e: Error) => snack(e.message) }

  /** Use it when it is theirs, otherwise ask whether to buy it. */
  const press = (id: string, label: string, picture: ReactNode, use: () => void) => (owns(home, id) ? use() : setWanted({ id, label, picture, use }))
  const put = (spot: Place, thing: string | null) => place.mutate({ spot, thing }, failed)

  return (
    <div className={styles.shop}>
      <div className={styles.window}>
        <div className={cx('tile', styles.place)} data-here>
          {water ? <Scene pets={here} tank={tank} moment={moment} chosen={pet.id} onPick={setChosen} /> : <Scene pets={here} home={homeIn(home)} moment={moment} chosen={pet.id} onPick={setChosen} />}
        </div>
      </div>
      <div className={styles.shelves}>
        <p className={cx('tile', styles.purse)} data-tone="them"><span className="title-m">{coins ?? '…'} {coins === 1 ? 'coin' : 'coins'}</span> <span className="body-m">for the two of you</span></p>
        <Choice<Shelf> label="Shelf" hideLabel value={shelf} onChange={setShelf} options={[
          { id: 'outfits', label: 'Outfits' }, { id: 'foods', label: 'Foods' }, { id: 'home', label: 'Homes' }, ...(hasTank(home) ? [{ id: 'tank' as const, label: 'Tank' }] : []),
        ]} />
        {(shelf === 'outfits' || shelf === 'foods') && home.pets.length > 1 && (
          <RadioGroup aria-label="For" orientation="horizontal" value={pet.id} onChange={(id) => { haptic.select(); setChosen(id) }} className={styles.everyone}>
            {home.pets.map((p) => <Radio key={p.id} value={p.id} className={styles.one!}><Sprite kind={p.kind} type={p.type} worn={wornBy(p)} size={56} /><span className="label-l">{p.name}</span></Radio>)}
          </RadioGroup>
        )}

        {shelf === 'outfits' && WEAR_SPOTS.map((spot) => (
          <Group key={spot} title={{ head: 'On the head', neck: 'Around the neck', eyes: 'On the nose' }[spot]}>
            {keys(OUTFITS).filter((id) => OUTFITS[id].on === spot).map((id) => {
              const thing = `${spot}:${id}`
              const on = pet[spot] === thing
              const picture = <Trying pet={pet} id={id} size={64} />
              return <Item key={id} label={OUTFITS[id].label} price={home.prices[thing]} state={on ? 'on' : owns(home, thing) ? 'yours' : null} onWord="Wearing" picture={picture}
                onPress={() => press(thing, OUTFITS[id].label, picture, () => dress.mutate({ id: pet.id, spot, thing: on ? null : thing }, failed))} />
            })}
          </Group>
        ))}
        {shelf === 'foods' && (
          <Group title={`A treat for ${pet.name}`} note="A special food fills a pet up and makes it happy at once. Everyday food is always free.">
            {keys(FOODS).map((id) => <Item key={id} label={FOODS[id].label} price={home.prices[`food:${id}`]} state={null} picture={<FoodPicture id={id} size={52} />}
              onPress={() => setWanted({ id: `food:${id}`, label: FOODS[id].label, picture: <FoodPicture id={id} size={96} />, use: () => { wakeSounds(); setMoment({ id: pet.id, how: 'feed', food: id, at: Date.now() }) } })} />)}
          </Group>
        )}
        {shelf === 'home' && (
          <Group title="Where they live" wide>
            {keys(HOMES).map((id) => {
              const thing = `home:${id}`
              const picture = <HomePicture id={id} />
              return <Item key={id} label={HOMES[id].label} price={home.prices[thing]} state={homeIn(home) === id ? 'on' : owns(home, thing) ? 'yours' : null} onWord="You live here" picture={picture}
                onPress={() => press(thing, HOMES[id].label, picture, () => put('home', thing))} />
            })}
          </Group>
        )}
        {shelf === 'tank' && (([
          ['water', 'Water', WATERS, 'water'], ['sand', 'Sand', SANDS, 'sand'], ['plants', 'Plants', PLANTS, 'plants'], ['left', 'On the left', ORNAMENTS, 'ornament'], ['right', 'On the right', ORNAMENTS, 'ornament'],
        ] as const).map(([spot, title, all, sort]) => (
          <Group key={spot} title={title}>
            {(Object.entries(all) as [string, { label: string }][]).map(([id, { label }]) => {
              const thing = `${sort}:${id}`
              const on = tank[spot] === id
              const out = on && spot !== 'water' && spot !== 'sand'
              const picture = <PartPicture spot={spot} id={id} />
              return <Item key={id} label={label} price={home.prices[thing]} state={on ? 'on' : owns(home, thing) ? 'yours' : null} onWord="In the tank" picture={picture}
                onPress={() => press(thing, label, picture, () => put(spot, out ? null : thing))} />
            })}
          </Group>
        )))}
      </div>
      <Buy wanted={wanted} pet={pet} price={wanted ? home.prices[wanted.id] ?? 0 : 0} coins={coins ?? 0} onClose={() => setWanted(null)} />
    </div>
  )
}

function Group({ title, note, wide, children }: { title: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className={cx('tile', styles.kindGroup)}>
      <h2 className="title-l">{title}</h2>
      {note && <p className="body-m quiet">{note}</p>}
      <div className={cx(styles.items, wide && styles.wideItems)}>{children}</div>
    </section>
  )
}

function Item({ label, price, state, onWord = 'Yours', picture, onPress }: { label: string; price: number | undefined; state: 'on' | 'yours' | null; onWord?: string; picture: ReactNode; onPress: () => void }) {
  // Not in this shop: a newer app than the database, for a moment during a release.
  if (price === undefined) return null
  const line = state === 'on' ? onWord : state === 'yours' ? 'Yours' : `${price} coins`
  return (
    <Plain className={cx(styles.option, styles.item)} aria-label={`${label}, ${line}`} aria-pressed={state ? state === 'on' : undefined} data-selected={state === 'on' || undefined} onPressStart={() => haptic.tap()} onPress={onPress}>
      {picture}<span className="label-l">{label}</span><span className="body-s">{line}</span>
    </Plain>
  )
}

/** Buying cannot be undone, so it asks. */
function Buy({ wanted, pet, price, coins, onClose }: { wanted: Wanted | null; pet: Pet; price: number; coins: number; onClose: () => void }) {
  const buy = useBuy()
  const treat = useTreat()
  // One for each time it opens, so pressing again after a lost connection does not pay for two cakes.
  const treatId = useMemo(() => (wanted ? crypto.randomUUID() : ''), [wanted])
  const food = wanted?.id.startsWith('food:')
  const short = coins < price
  const go = () => {
    if (!wanted) return
    const done = { onSuccess: () => { wanted.use(); onClose() }, onError: (e: Error) => snack(e.message) }
    if (food) treat.mutate({ id: treatId, pet: pet.id, food: wanted.id, cost: price }, done)
    else buy.mutate({ id: wanted.id, cost: price }, done)
  }
  return (
    <Dialog open={!!wanted} onClose={onClose} title={wanted?.label ?? ''} actions={<>
      <Button look="text" onPress={onClose}>{short ? 'Close' : 'Not now'}</Button>
      {!short && <Button onPress={go} busy={buy.isPending || treat.isPending}>{food ? `Give it for ${price} coins` : `Buy for ${price} coins`}</Button>}
    </>}>
      <div className={styles.buying}>{wanted?.picture}</div>
      <p>{short ? `This costs ${price} coins, and you have ${coins}. Answer more questions together to earn some.`
        : food ? `${pet.name} eats it right away. You have ${coins} coins.` : `It stays yours for all your pets. You have ${coins} coins.`}</p>
    </Dialog>
  )
}

/** The pet you chose, trying it on. */
function Trying({ pet, id, size }: { pet: Pet; id: OutfitId; size: number }) {
  const worn = useMemo(() => ({ [OUTFITS[id].on]: id }), [id])
  return <Sprite kind={pet.kind} type={pet.type} worn={worn} size={size} />
}

function Picture({ width, height, paint, className }: { width: number; height: number; paint: (g: CanvasRenderingContext2D) => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => { paint(canvas.current!.getContext('2d')!) }, [paint])
  return <canvas ref={canvas} width={width} height={height} className={cx(art.part, className)} style={{ aspectRatio: `${width} / ${height}` }} aria-hidden />
}
function HomePicture({ id }: { id: HomeId }) {
  return <Picture width={SCENE.width} height={SCENE.height} paint={useMemo(() => (g) => paintHome(g, id, 5), [id])} />
}

/** The corner of the tank where a part can be seen best. */
const CROP: Record<keyof Tank, readonly [x: number, y: number]> = { water: [60, 9], sand: [60, 24], plants: [9, 19], left: [82, 24], right: [82, 24] }
function PartPicture({ spot, id }: { spot: keyof Tank; id: string }) {
  const paint = useMemo(() => (g: CanvasRenderingContext2D) => {
    const [x, y] = spot === 'plants' && id === 'lilies' ? [12, 9] : CROP[spot]
    g.save()
    g.translate(-x, -y)
    paintTank(g, { water: 'clear', sand: 'golden', plants: null, left: null, right: null, [spot === 'left' ? 'right' : spot]: id } as Tank, 5)
    g.restore()
  }, [spot, id])
  return <Picture width={56} height={60} paint={paint} />
}
