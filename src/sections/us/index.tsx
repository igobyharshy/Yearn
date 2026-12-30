import { useMemo, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import AddPhoto from '~icons/material-symbols/add-photo-alternate-outline-rounded'
import { useFrame } from '@/lib/platform'
import { useMemories } from '@/lib/us'
import { type Command, useCommands } from '@/shell/commands'
import { Page, Panes } from '@/shell/Page'
import { Button, Choice } from '@/ui'
import { CheckinCard, CheckinPast, CheckinView } from './Checkin'
import { MemoryDialog, type MemoryDraft, MemoryView, Timeline } from './Memories'
import { NewPet } from './NewPet'
import { PetsLink, PetsView } from './Pets'
import { PetShop } from './PetShop'
import styles from './us.module.css'
import { Wishes } from './Wishes'

export function Component() {
  return (
    <Routes>
      <Route index element={<Us tab="memories" />} />
      <Route path="memory/:id" element={<Us tab="memories" />} />
      <Route path="wishes" element={<Us tab="wishes" />} />
      <Route path="check-in" element={<Us tab="check-in" />} />
      <Route path="pets" element={<Us tab="pets" />} />
      <Route path="new-pet" element={<NewPet />} />
      <Route path="pet-shop" element={<PetShop />} />
      <Route path="*" element={<Navigate to="/us" replace />} />
    </Routes>
  )
}

type Tab = 'memories' | 'wishes' | 'check-in' | 'pets'

function Us({ tab }: { tab: Tab }) {
  const { id } = useParams()
  const desktop = useFrame() === 'desktop'
  const navigate = useNavigate()
  const [draft, setDraft] = useState<MemoryDraft | null>(null)
  const { months } = useMemories()
  useCommands(useMemo<Command[]>(() => [
    { id: 'new-memory', label: 'New memory', keys: 'n', run: () => setDraft({}) },
    { id: 'check-in', label: 'Weekly check-in', keys: 'c', run: () => void navigate('/us/check-in') },
    { id: 'pets', label: 'Pets', keys: 'p', run: () => void navigate('/us/pets') },
  ], [navigate]))
  const dialog = <MemoryDialog open={!!draft} draft={draft ?? undefined} onClose={() => setDraft(null)} />
  const timeline = <Timeline onAdd={() => setDraft({})} onEdit={setDraft} />
  const memory = id && <MemoryView key={id} id={id} onEdit={setDraft} />
  const wishes = <Wishes onDone={(w) => setDraft({ title: w.title, bucket_item_id: w.id })} />

  if (desktop && tab === 'check-in') {
    return (
      <Page title="Check-in" back="/us">
        <Panes main={<div className={styles.main}><CheckinView /></div>} side={<CheckinPast />} />
        {dialog}
      </Page>
    )
  }
  if (desktop && tab === 'pets') {
    return <Page title="Pets" back="/us"><Panes main={<div className={styles.main}><PetsView /></div>} />{dialog}</Page>
  }
  if (desktop) {
    return (
      <Page title="Us" back={id ? '/us' : undefined} actions={<Button size="s" icon={<AddPhoto />} onPress={() => setDraft({})}>New memory</Button>}>
        <Panes list={<div className={styles.pane}>{wishes}</div>}
          main={<div className={styles.main}>{memory || timeline}</div>}
          side={<div className={styles.sideStack}><PetsLink invite /><CheckinCard /></div>} />
        {dialog}
      </Page>
    )
  }
  if (memory) return <Page title="Memory" back="/us">{memory}{dialog}</Page>
  return (
    <Page title="Us" fab={tab === 'memories' && months.length ? { label: 'New memory', icon: <AddPhoto />, run: () => setDraft({}) } : undefined}>
      <div className={styles.touch}>
        <Choice<Tab> label="Us" hideLabel value={tab} onChange={(t) => void navigate(t === 'memories' ? '/us' : `/us/${t}`, { replace: true })}
          options={[{ id: 'memories', label: 'Memories' }, { id: 'wishes', label: 'Wishes' }, { id: 'check-in', label: 'Check-in' }, { id: 'pets', label: 'Pets' }]} />
        {tab === 'memories' ? timeline : tab === 'wishes' ? wishes : tab === 'pets' ? <PetsView /> : <CheckinView />}
      </div>
      {dialog}
    </Page>
  )
}
