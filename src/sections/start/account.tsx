import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/config'
import { must, supabase, toYearnError, YearnError } from '@/lib/supabase'
import { Button, ButtonLink, Field } from '@/ui'
import { Link } from 'react-aria-components'
import { Demo } from './Demo'
import { Art, Frame } from './Frame'
import { pendingInvite } from './invite'
import styles from './start.module.css'

export function Welcome() {
  return (
    <Frame art={<Demo />} title="A little more us, every day" intro="One question a day, plans that actually happen, and a calmer way through arguments. Just for the two of you.">
      <div className={styles.stack}>
        <ButtonLink href="/sign-up" size="l" wide>Create your account</ButtonLink>
        <ButtonLink href="/sign-in" size="l" look="tonal" wide>Sign in</ButtonLink>
        <ButtonLink href="/join" look="text" wide>I have an invite code</ButtonLink>
      </div>
    </Frame>
  )
}

const SIGN_UP_ERRORS: Record<string, string> = {
  email_exists: 'There is already an account with this email. Sign in instead.',
  email: 'Check the email address.',
  password: 'Use at least 8 characters, and avoid common passwords.',
  slow_down: 'Too many new accounts from this network. Try again in an hour.',
}

async function signIn(v: { email: string; password: string }) {
  const { error } = await supabase.auth.signInWithPassword(v)
  if (error) throw toYearnError(error)
}

async function signUp(v: { name: string; email: string; password: string }) {
  let response: Response
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/sign-up`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(v),
    })
  } catch {
    throw new YearnError('You seem to be offline. Try again when you have a connection.', 'offline', true)
  }
  if (!response.ok) {
    const { code = 'server' } = await response.json().catch(() => ({}))
    throw new YearnError(SIGN_UP_ERRORS[code] ?? 'We could not create your account just now. Try again in a moment.', code)
  }
  await signIn({ email: v.email, password: v.password })
}

/** Who sent the invite that brought them here, if one did. */
function useInviter() {
  const code = pendingInvite.get()
  return useQuery({
    queryKey: ['invite', code],
    queryFn: async () => must(await supabase.rpc('preview_invite', { p_code: code! }))[0] ?? null,
    enabled: !!code,
  }).data
}

export function SignUp() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [checked, setChecked] = useState(false)
  const inviter = useInviter()
  const create = useMutation({ mutationFn: signUp })
  const code = create.error instanceof YearnError ? create.error.code : ''
  const problems = {
    name: name.trim() ? null : 'Your partner will see this name.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter an email like name@example.com.',
    password: password.length >= 8 ? null : 'Use at least 8 characters.',
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setChecked(true)
    if (!Object.values(problems).some(Boolean)) create.mutate({ name: name.trim(), email: email.trim(), password })
  }
  return (
    <Frame compact art={<Art />} back="/welcome" title="Create your account"
      intro={inviter?.state === 'ready' ? `${inviter.inviter_name} is waiting for you.` : undefined}>
      <form className={styles.stack} onSubmit={submit} noValidate>
        <Field label="Your first name" value={name} onChange={setName} autoComplete="given-name" maxLength={40} error={checked ? problems.name : null} />
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" error={(checked && problems.email) || (['email', 'email_exists'].includes(code) ? create.error!.message : null)} />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" help="At least 8 characters."
          error={(checked && problems.password) || (code === 'password' ? create.error!.message : null)} />
        {create.error && !['email', 'email_exists', 'password'].includes(code) && <p className={styles.error} role="alert">{create.error.message}</p>}
        <Button type="submit" size="l" wide busy={create.isPending}>Create account</Button>
      </form>
      <p className="body-m quiet">Already have one? <Link href="/sign-in">Sign in</Link></p>
    </Frame>
  )
}

export function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [helping, setHelping] = useState(false)
  const [checked, setChecked] = useState(false)
  const enter = useMutation({ mutationFn: () => signIn({ email: email.trim(), password }) })
  return (
    <Frame compact art={<Art />} back="/welcome" title="Welcome back">
      <form className={styles.stack} onSubmit={(e) => { e.preventDefault(); setChecked(true); if (email.trim() && password) enter.mutate() }} noValidate>
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" error={checked && !email.trim() ? 'Enter your email.' : null} />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" error={checked && !password ? 'Enter your password.' : enter.error?.message} />
        <Button type="submit" size="l" wide busy={enter.isPending}>Sign in</Button>
      </form>
      {helping
        ? <p className="body-m quiet">We cannot send password emails yet. Ask the person who set you up with Yearn, and they can give you a new password.</p>
        : <Button look="text" size="s" className={styles.left} onPress={() => setHelping(true)}>I forgot my password</Button>}
      <p className="body-m quiet">New here? <Link href="/sign-up">Create an account</Link></p>
    </Frame>
  )
}
