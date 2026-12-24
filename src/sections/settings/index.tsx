import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import Unpair from '~icons/material-symbols/heart-broken-outline-rounded'
import { setTheme, type Theme, useTheme } from '@/lib/theme'
import { refreshSpace, useSpace } from '@/lib/space'
import { must, supabase } from '@/lib/supabase'
import { Page } from '@/shell/Page'
import { Button, ButtonLink, Choice, Dialog, Person, snack } from '@/ui'
import styles from './settings.module.css'

/** The parts pairing needs. The Settings thread adds topics, profile, privacy and help: see docs/BUILD-PLAN.md. */
export function Component() {
  const { me, partner } = useSpace()
  const theme = useTheme()
  const [ending, setEnding] = useState(false)
  const unpair = useMutation({
    mutationFn: async () => must({ ...(await supabase.rpc('end_couple')), data: true }),
    onSuccess: () => { setEnding(false); void refreshSpace(); snack('You are unpaired.') },
    onError: (e) => snack(e.message),
  })
  return (
    <Page title="Settings">
      <div className={styles.page}>
        <section className={styles.group}>
          <h2 className="title-l">You two</h2>
          <div className={styles.person}><Person profile={me} who="you" size={56} /><p className="title-m">{me.display_name}</p></div>
          {partner
            ? <div className={styles.person}><Person profile={partner} who="them" size={56} /><p className="title-m">{partner.display_name}</p>
                <Button look="outlined" size="s" onPress={() => setEnding(true)}>Unpair</Button></div>
            : <ButtonLink href="/pair" look="tonal" className={styles.start}>Invite your partner</ButtonLink>}
        </section>
        <section className={styles.group}>
          <h2 className="title-l">Look</h2>
          <Choice<Theme> label="Theme" hideLabel value={theme} onChange={setTheme}
            options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Like my device' }]} />
        </section>
        <section className={styles.group}>
          <h2 className="title-l">Account</h2>
          <Button look="outlined" className={styles.start} onPress={() => void supabase.auth.signOut()}>Sign out</Button>
        </section>
      </div>
      <Dialog open={ending} onClose={() => setEnding(false)} icon={<Unpair />} title={`Unpair from ${partner?.display_name}?`}
        actions={<><Button look="text" onPress={() => setEnding(false)}>Stay paired</Button><Button look="danger" busy={unpair.isPending} onPress={() => unpair.mutate()}>Unpair</Button></>}>
        <p>Your shared space closes for both of you, right away and for good. {partner?.display_name} will not be able to read your answers, and you will not be able to read theirs.</p>
        <p>What you wrote yourself stays yours to read or delete. If you pair again, with anyone, you start fresh and none of it is shown to them.</p>
      </Dialog>
    </Page>
  )
}
