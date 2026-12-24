// Delivers nudges. The database calls this when something is due, and hands over finished words: this decides nothing.
//
// Nothing about a nudge is ever logged, only how many went out and which kind of failure came back.
import { androidMessage, checkAndroid, type Nudge, type ServiceAccount, signIn } from './android.ts'
import { makeWebKeys, seal, sign, type WebKeys } from './webpush.ts'

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CONTACT = 'https://yearn-couples.vercel.app'
const DAY = '86400'

type Message = Nudge & { kind: 'web' | 'android'; key: string; auth: string }
type Outcome = 'sent' | 'gone' | 'failed'

async function rpc(name: string, args: object) {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST', body: JSON.stringify(args), headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
  })
  if (!response.ok) throw new Error(`${name} ${response.status}`)
  return response.status === 204 ? null : response.json()
}

/** Tries again when the service is busy or gone for a moment. Anything it refuses for good is not repeated. */
async function deliver(address: string, init: RequestInit): Promise<Response> {
  for (let tries = 1; ; tries++) {
    const response = await fetch(address, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) }).catch(() => null)
    if (response && response.status !== 429 && response.status < 500) return response
    if (tries === 3) return response ?? new Response(null, { status: 599 })
    await new Promise((ok) => setTimeout(ok, tries * 700))
  }
}

async function toBrowser(m: Message, keys: WebKeys): Promise<Outcome> {
  const response = await deliver(m.address, {
    method: 'POST',
    body: await seal(JSON.stringify({ title: m.title, body: m.body, path: m.path, tag: m.tag }), m.key, m.auth),
    headers: { Authorization: await sign(m.address, keys, CONTACT), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: DAY, Topic: m.tag, Urgency: m.channel === 'reminders' ? 'low' : 'high' },
  })
  await response.body?.cancel()
  return response.ok ? 'sent' : [404, 410].includes(response.status) ? 'gone' : 'failed'
}

async function toPhone(m: Message, account: ServiceAccount, token: string): Promise<Outcome> {
  const response = await deliver(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST', body: JSON.stringify(androidMessage(m)), headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (response.ok) { await response.body?.cancel(); return 'sent' }
  const code = JSON.stringify(await response.json().catch(() => null))
  return /UNREGISTERED|SENDER_ID_MISMATCH/.test(code) ? 'gone' : 'failed'
}

Deno.serve(async (req) => {
  const key = req.headers.get('x-nudge-key')
  if (req.method !== 'POST' || !key) return new Response(null, { status: 404 })
  try {
    // Asked by hand, to see that Firebase is set up: see docs/OPERATIONS.md. Storing keys that exist changes nothing, and proves who asks.
    if ((await req.json().catch(() => null))?.check) {
      await rpc('keep_web_keys', { p_key: key, p_keys: await makeWebKeys() })
      return Response.json({ android: await checkAndroid(Deno.env.get('FCM_SERVICE_ACCOUNT')) })
    }
    const due: { messages: Message[]; web_keys?: WebKeys | null } = await rpc('take_nudges', { p_key: key })
    const keys: WebKeys = due.web_keys ?? await rpc('keep_web_keys', { p_key: key, p_keys: await makeWebKeys() })
    const secret = Deno.env.get('FCM_SERVICE_ACCOUNT')
    const account: ServiceAccount | null = secret ? JSON.parse(secret) : null
    const phones = due.messages.some((m) => m.kind === 'android')
    const token = account && phones ? await signIn(account).catch((e) => { console.error('nudge', e instanceof Error ? e.message : 'sign-in'); return null }) : null

    const outcomes = await Promise.all(due.messages.map(async (m): Promise<Outcome> => {
      try {
        if (m.kind === 'web') return await toBrowser(m, keys)
        return account && token ? await toPhone(m, account, token) : 'failed'
      } catch { return 'failed' }
    }))
    const gone = due.messages.filter((_, i) => outcomes[i] === 'gone').map((m) => m.address)
    if (gone.length) await rpc('drop_devices', { p_key: key, p_addresses: gone })
    const count = (o: Outcome) => outcomes.filter((x) => x === o).length
    if (count('failed')) console.error(`nudge: ${count('failed')} of ${outcomes.length} not delivered`)
    return Response.json({ sent: count('sent'), gone: count('gone'), failed: count('failed') })
  } catch (error) {
    console.error('nudge failed', error instanceof Error ? error.message : 'unknown')
    return new Response(null, { status: 502 })
  }
})
