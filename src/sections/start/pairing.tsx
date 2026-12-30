import { Share } from '@capacitor/share'
import { useMutation, useQuery } from '@tanstack/react-query'
import qrcode from 'qrcode-generator'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import Copy from '~icons/material-symbols/content-copy-outline-rounded'
import ShareIcon from '~icons/material-symbols/ios-share-rounded'
import { fruitOf } from '@/design/fruits'
import { haptic } from '@/lib/haptics'
import { flush } from '@/lib/outbox'
import { isNative } from '@/lib/platform'
import { refreshSpace, useSession, useSpace } from '@/lib/space'
import { must, supabase } from '@/lib/supabase'
import { NudgeAsk } from '@/shell/NudgeAsk'
import { Button, ButtonLink, Field, Problem, Skeleton, snack } from '@/ui'
import { Art, Frame } from './Frame'
import { cleanCode, inviteLink, pendingInvite, prettyCode } from './invite'
import styles from './start.module.css'

function Qr({ text }: { text: string }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { path: d, count: n }
  }, [text])
  return <svg className={styles.qr} viewBox={`-2 -2 ${count + 4} ${count + 4}`} role="img" aria-label="QR code with your invite link" shapeRendering="crispEdges"><path d={path} fill="currentColor" /></svg>
}

/** Bring your partner in: show them a code, send a link, or type theirs. */
export function PairUp() {
  const { me, couple, partner } = useSpace()
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const invite = useQuery({
    queryKey: ['invite', me.id, couple?.id],
    queryFn: async () => {
      const made = must(await supabase.rpc('create_invite'))
      if (!couple) void refreshSpace() // making an invite starts the shared space
      return made
    },
    enabled: !partner,
    staleTime: 60_000,
    placeholderData: (before) => before, // the first invite also starts the space, and the code should not blink for that
  })
  // They joined while this was open.
  useEffect(() => { if (partner) void navigate('/together', { replace: true, viewTransition: true }) }, [partner, navigate])

  const code = invite.data?.code
  const link = code ? inviteLink(code) : ''
  const text = `Join me on Yearn. It is a space for the two of us. My code is ${prettyCode(code ?? '')}`
  const share = async () => {
    try {
      if (isNative) await Share.share({ title: 'Join me on Yearn', text, url: link })
      else if (navigator.share) await navigator.share({ title: 'Join me on Yearn', text, url: link })
      else await copy()
    } catch { /* they closed the share sheet */ }
  }
  const copy = async () => {
    await navigator.clipboard.writeText(link)
    haptic.success()
    snack('Invite link copied')
  }
  const canShare = isNative || (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches)

  return (
    <Frame compact art={<Art mine={fruitOf(me)} />} title="Bring your partner in" back={couple ? '/today' : undefined} wide
      intro="They scan this or open your link, and you are paired. The code works once and lasts a week.">
      {/* Asked again in the moment they join, it is refused, and this screen is about to move on. */}
      {invite.error && !code ? <Problem error={invite.error} retry={() => void invite.refetch()} /> : (
        <div className={styles.inviteCard}>
          {code ? <Qr text={link} /> : <Skeleton height={176} width={176} radius={20} />}
          <div className={styles.inviteText}>
            <p className="title-s">Your code</p>
            <p className={styles.code} aria-label={code?.split('').join(' ')}>{code ? prettyCode(code) : '\u00a0'}</p>
            <div className={styles.row}>
              {canShare && <Button icon={<ShareIcon />} isDisabled={!code} onPress={() => void share()}>Send invite</Button>}
              <Button look={canShare ? 'tonal' : 'filled'} icon={<Copy />} isDisabled={!code} onPress={() => void copy()}>Copy link</Button>
            </div>
          </div>
        </div>
      )}
      <form className={styles.enter} onSubmit={(e) => { e.preventDefault(); if (typed.length === 8) void navigate(`/join/${typed}`, { viewTransition: true }) }}>
        <h2 className="title-m">Did they send you a code?</h2>
        <div className={styles.codeRow}>
          <Field label="Their code" value={prettyCode(typed)} onChange={(v) => setTyped(cleanCode(v))} autoComplete="off" autoCorrect="off" spellCheck="false" inputClassName={styles.codeInput} />
          <Button type="submit" look="tonal" isDisabled={typed.length !== 8}>Continue</Button>
        </div>
      </form>
      {code && <NudgeAsk title="Want to know when they join?" />}
      <Button look="text" className={styles.left} onPress={async () => {
        if (!couple) { await supabase.rpc('start_couple'); await refreshSpace() }
        void navigate('/today', { viewTransition: true })
      }}>Look around on my own first</Button>
    </Frame>
  )
}

/** Opened from a link, a QR code, or after typing a code. Always says whose space it is before joining. */
export function Join() {
  const params = useParams()
  const session = useSession()
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const code = cleanCode(params.code ?? '')
  const preview = useQuery({
    queryKey: ['invite', code],
    queryFn: async () => must(await supabase.rpc('preview_invite', { p_code: code }))[0] ?? null,
    enabled: code.length === 8,
    staleTime: 0,
  })
  // What I wrote in a space of my own. Whether it comes along is my choice, because it may not be about them.
  const alone = useQuery({
    queryKey: ['invite', code, 'alone'],
    queryFn: async () => must(await supabase.rpc('my_solo_start'))[0] ?? null,
    enabled: !!session && session !== 'loading' && code.length === 8,
    staleTime: 0,
  })
  const join = useMutation({
    mutationFn: async (bring: boolean) => {
      await flush() // what is still on this device belongs to the space I am leaving
      return must(await supabase.rpc('accept_invite', { p_code: code, p_bring: bring }))
    },
    onSuccess: async () => {
      pendingInvite.clear()
      await refreshSpace()
      void navigate('/together', { replace: true, viewTransition: true })
    },
  })

  if (code.length !== 8) {
    return (
      <Frame art={<Art />} back={session ? '/pair' : '/welcome'} title="Enter your invite code" intro="Your partner can find it in Yearn under Invite your partner.">
        <form className={styles.stack} onSubmit={(e) => { e.preventDefault(); if (typed.length === 8) void navigate(`/join/${typed}`, { viewTransition: true }) }}>
          <Field label="Code" autoFocus value={prettyCode(typed)} onChange={(v) => setTyped(cleanCode(v))} autoComplete="off" autoCorrect="off" spellCheck="false" inputClassName={styles.codeInput} />
          <Button type="submit" size="l" wide isDisabled={typed.length !== 8}>Continue</Button>
        </form>
      </Frame>
    )
  }
  if (preview.isPending || alone.isLoading) return <Frame art={<Art />} title="Opening your invite"><Skeleton height={60} radius={30} /></Frame>
  const failed = preview.error ?? alone.error
  if (failed) return <Frame art={<Art />} title="Your invite"><Problem error={failed} retry={() => { void preview.refetch(); void alone.refetch() }} /></Frame>

  const p = preview.data
  if (!p || p.state !== 'ready') {
    const why = !p ? 'That code does not match an invite. Check it for typos.'
      : p.state === 'own' ? 'This is your own invite. Send it to your partner and they can open it.'
      : p.state === 'used' ? 'This invite has already been used. If that was you, you are already paired.'
      : `This invite has expired. Ask ${p.inviter_name} for a new one.`
    return (
      <Frame art={<Art />} title="This invite did not work" intro={why}>
        <div className={styles.stack}>
          <ButtonLink href="/join" size="l" wide>Enter another code</ButtonLink>
          <ButtonLink href="/" look="text" wide>{session ? 'Back to Yearn' : 'Start without an invite'}</ButtonLink>
        </div>
      </Frame>
    )
  }
  const mine = alone.data && listed([count(alone.data.answers, 'answer'), count(alone.data.plans, 'plan'), count(alone.data.us, 'thing in Us', 'things in Us')])
  return (
    <Frame art={<Art theirs={fruitOf({ fruit: p.inviter_fruit, face: p.inviter_face, fruit_color: p.inviter_fruit_color })} />} title={`${p.inviter_name} wants to share Yearn with you`}
      intro="You will have one private space for the two of you. Nobody else can see it, and either of you can close it at any time.">
      {join.error && <p className={styles.error} role="alert">{join.error.message}</p>}
      <div className={styles.stack}>
        {session && mine && (
          <div className={styles.own}>
            <h2 className="title-m">You have {mine} of your own</h2>
            <p className="body-m">{alone.data!.answers > 0 && `If you bring them, ${p.inviter_name} can read an answer only after answering the same question. `}{alone.data!.plans + alone.data!.us > 0 && `${p.inviter_name} would see your plans and what is in Us right away. `}If you leave them, only you can find them, in Settings, under Privacy and your data.</p>
          </div>
        )}
        {session && mine
          ? <>
              <Button size="l" wide busy={join.isPending && join.variables} isDisabled={join.isPending} onPress={() => join.mutate(true)}>Pair and bring them</Button>
              <Button size="l" look="tonal" wide busy={join.isPending && !join.variables} isDisabled={join.isPending} onPress={() => join.mutate(false)}>Pair and leave them</Button>
            </>
          : session ? <Button size="l" wide busy={join.isPending} onPress={() => join.mutate(false)}>Pair with {p.inviter_name}</Button>
          : <>
              <ButtonLink href="/sign-up" size="l" wide onPress={() => pendingInvite.set(code)}>Create your account</ButtonLink>
              <ButtonLink href="/sign-in" size="l" look="tonal" wide onPress={() => pendingInvite.set(code)}>I already have one</ButtonLink>
            </>}
        {session && <ButtonLink href="/" look="text" wide onPress={() => pendingInvite.clear()}>Not now</ButtonLink>}
      </div>
    </Frame>
  )
}

const count = (n: number, one: string, many = `${one}s`) => (n > 0 ? `${n} ${n === 1 ? one : many}` : '')
const listed = (parts: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(parts.filter(Boolean))

export function Together() {
  const { me, partner } = useSpace()
  useEffect(() => haptic.success(), [])
  return (
    <Frame art={<Art together mine={fruitOf(me)} theirs={partner ? fruitOf(partner) : undefined} />}
      title={partner ? `${me.display_name} and ${partner.display_name}` : 'You are paired'} intro="This is your space now. Your first question is ready.">
      <ButtonLink href="/today" size="l" wide>Go to today's question</ButtonLink>
    </Frame>
  )
}
