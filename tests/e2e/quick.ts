import { type Browser, type BrowserContextOptions, expect, type Page } from '@playwright/test'
import { newPerson } from './people'

/** The public address and key of the local stack, the same for everyone who runs `supabase start`, or of the live project. */
const [API, KEY] = process.env.YEARN_URL
  ? ['https://qtfbhtuoyppmbwfwyrwl.supabase.co', 'sb_publishable_-0faB_QsLRqHnFDI4658Ew_eJq4flJz']
  : ['http://127.0.0.1:54321', 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH']

export interface Person { page: Page; id: string; call: <T = unknown>(path: string, body?: unknown, method?: string) => Promise<T> }

/** A set-up account made without the sign-up screens, which have their own test. */
export async function single(browser: Browser, name: string, options: BrowserContextOptions): Promise<Person> {
  const email = `e2e-${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
  const headers: Record<string, string> = { apikey: KEY, 'content-type': 'application/json' }
  const made = await fetch(`${API}/functions/v1/sign-up`, { method: 'POST', headers, body: JSON.stringify({ name, email, password: 'a long password' }) })
  expect(made.status, 'the account is made').toBe(200)
  const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers, body: JSON.stringify({ email, password: 'a long password' }) })).json()
  headers.authorization = `Bearer ${session.access_token}`
  const call: Person['call'] = async (path, body, method = 'POST') => {
    const r = await fetch(`${API}/rest/v1/${path}`, { method, headers: { ...headers, Prefer: 'return=minimal' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const text = await r.text()
    if (!r.ok) throw new Error(`${path}: ${r.status} ${text}`)
    return text ? JSON.parse(text) : undefined
  }
  await call(`profiles?id=eq.${session.user.id}`, { onboarded_at: new Date().toISOString(), timezone: 'UTC' }, 'PATCH')
  const page = await newPerson(browser, options)
  await page.context().addInitScript(([key, value]) => { if (!localStorage.getItem(key!) && !sessionStorage.getItem('seeded')) { localStorage.setItem(key!, value!); sessionStorage.setItem('seeded', '1') } }, ['yearn.auth', JSON.stringify(session)])
  return { page, id: session.user.id, call }
}

/** Ana and Ben, already paired. */
export async function couple(browser: Browser, ana: BrowserContextOptions, ben: BrowserContextOptions): Promise<[Person, Person]> {
  const [a, b] = await Promise.all([single(browser, 'Ana', ana), single(browser, 'Ben', ben)])
  const invite = await a.call<{ code: string } | { code: string }[]>('rpc/create_invite', {})
  await b.call('rpc/accept_invite', { p_code: (Array.isArray(invite) ? invite[0]! : invite).code })
  return [a, b]
}

/** Fails the test on any crash or refused request, so nothing goes wrong quietly. */
export function watch(...people: Person[]): string[] {
  const errors: string[] = []
  for (const { page } of people) {
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.request().method()} ${r.url()}`) })
  }
  return errors
}

export const leave = (...people: Person[]) => Promise.all(people.map((p) => p.call('rpc/delete_my_account', {})))
