// Creates an account that can sign in straight away.
//
// Supabase's built-in mailer only reaches the project's own team, so a confirmation email would never
// arrive for a real couple. Until the project has its own email provider, this function creates the account
// as confirmed. The trade-off: nobody has proved that they own the address. See docs/OPERATIONS.md before launch.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' }

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function hash(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${value}:${serviceKey.slice(-16)}`))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { code: 'method' })

  const input = await req.json().catch(() => null)
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
  const password = typeof input?.password === 'string' ? input.password : ''
  const name = typeof input?.name === 'string' ? input.name.trim().slice(0, 40) : ''
  if (!name) return reply(400, { code: 'name' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply(400, { code: 'email' })
  if (password.length < 8 || password.length > 72) return reply(400, { code: 'password' })

  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim()
  const allowed = await fetch(`${url}/rest/v1/rpc/allow_signup`, {
    method: 'POST', headers: admin, body: JSON.stringify({ p_ip_hash: await hash(ip) }),
  })
  if (!allowed.ok) return reply(503, { code: 'unavailable' })
  if ((await allowed.json()) !== true) return reply(429, { code: 'slow_down' })

  const created = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST', headers: admin,
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }),
  })
  if (created.ok) return reply(200, { ok: true })
  const error = await created.json().catch(() => ({}))
  if (error?.error_code === 'email_exists' || created.status === 422 && /already/i.test(error?.msg ?? '')) {
    return reply(409, { code: 'email_exists' })
  }
  if (error?.error_code === 'weak_password') return reply(400, { code: 'password' })
  console.error('sign-up failed', created.status, error?.error_code)
  return reply(502, { code: 'unavailable' })
})
