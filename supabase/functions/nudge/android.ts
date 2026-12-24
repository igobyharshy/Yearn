// Android phones are reached through Firebase, with a service account that the project owner keeps in the secret
// FCM_SERVICE_ACCOUNT. See docs/OPERATIONS.md.
import { decode, encode } from './webpush.ts'

export interface ServiceAccount { project_id: string; client_email: string; private_key: string }

const text = new TextEncoder()
const TOKEN_URL = 'https://oauth2.googleapis.com/token'

export async function signIn(account: ServiceAccount, now = Date.now()): Promise<string> {
  const part = (v: unknown) => encode(text.encode(JSON.stringify(v)))
  const iat = Math.floor(now / 1000)
  const claims = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: TOKEN_URL, iat, exp: iat + 3600 })}`
  const key = await crypto.subtle.importKey('pkcs8', decode(account.private_key.replace(/-----[^-]+-----|\s/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const signature = encode(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, text.encode(claims))))
  const response = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claims}.${signature}` }) })
  if (!response.ok) throw new Error(`google sign-in ${response.status}`)
  return (await response.json()).access_token
}

export interface Nudge { address: string; title: string; body: string; path: string; tag: string; channel: string }

/** The phone shows it by itself, so it arrives even when Yearn is closed. `icon`, `color` and `channel` belong to the app. */
export const androidMessage = (n: Nudge) => ({
  message: {
    token: n.address,
    notification: { title: n.title, body: n.body },
    data: { path: n.path },
    android: {
      priority: n.channel === 'reminders' ? 'NORMAL' : 'HIGH', collapse_key: n.tag, ttl: '86400s',
      notification: { channel_id: n.channel, tag: n.tag, icon: 'ic_nudge', color: '#2049ED' },
    },
  },
})

/** Whether phones can be reached, or what stands in the way. Firebase looks at a message without sending it to anyone. */
export async function checkAndroid(secret: string | undefined): Promise<string> {
  if (!secret) return 'no secret'
  let account: ServiceAccount
  try { account = JSON.parse(secret) } catch { return 'the secret is not the whole file' }
  if (!account?.project_id || !account.client_email || !account.private_key) return 'the secret is not a service account'
  let token: string
  try { token = await signIn(account) } catch (e) { return `${account.project_id}: ${e instanceof Error && e.message.startsWith('google') ? e.message : 'the private key cannot be read'}` }
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ validate_only: true, message: { topic: 'check', notification: { title: 'Check' } } }),
  })
  const reply = await response.json().catch(() => null)
  return `${account.project_id}: ${response.ok ? 'ready' : `firebase ${response.status} ${reply?.error?.details?.[0]?.reason ?? reply?.error?.status ?? ''}`}`
}
