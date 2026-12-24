// Reads the private calendar links of the person asking and of their partner, and saves when they are busy.
//
// It saves start and end times, nothing else, and it answers only with how many calendars it read. Nothing from a
// calendar, and no link, is ever logged.
import { busyTimes } from './busy.ts'
import { readCalendar, Refused } from './fetch.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const admin = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' }

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function db(path: string, init: RequestInit = {}) {
  const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...admin, ...init.headers } })
  if (!response.ok) throw new Error(`database ${response.status}`)
  return response.status === 204 || response.status === 201 ? null : response.json()
}

const DAY = 86_400_000

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { code: 'method' })

  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: req.headers.get('authorization') ?? '' } })
  if (!who.ok) return reply(401, { code: 'signed_out' })
  const { id: userId } = await who.json()
  const input = await req.json().catch(() => ({}))

  try {
    const [mine] = await db(`couple_members?user_id=eq.${userId}&left_at=is.null&select=couple_id`)
    const people: string[] = mine
      ? (await db(`couple_members?couple_id=eq.${mine.couple_id}&left_at=is.null&select=user_id`)).map((m: { user_id: string }) => m.user_id)
      : [userId]
    const sources: { id: string; user_id: string; url: string; last_synced_at: string | null }[] =
      await db(`calendar_sources?user_id=in.(${people.join(',')})&select=id,user_id,url,last_synced_at&limit=20`)

    // Reading again on request is for your own calendars, and not more than every 30 seconds. Otherwise every 6 hours.
    const due = sources.filter((s) => {
      const age = s.last_synced_at ? Date.now() - Date.parse(s.last_synced_at) : Infinity
      return age > (input?.force === true && s.user_id === userId ? 30_000 : 6 * 3_600_000)
    })
    const from = new Date(Date.now() - DAY)
    const to = new Date(Date.now() + 60 * DAY)

    const results = await Promise.all(due.map(async (s) => {
      let problem: string | null = null
      try {
        const blocks = busyTimes(await readCalendar(s.url), from, to)
        await db(`busy_blocks?source_id=eq.${s.id}`, { method: 'DELETE' })
        if (blocks.length) {
          await db('busy_blocks', {
            method: 'POST',
            body: JSON.stringify(blocks.map((b) => ({ user_id: s.user_id, source_id: s.id, starts_at: b.start.toISOString(), ends_at: b.end.toISOString() }))),
          })
        }
      } catch (error) {
        problem = error instanceof Refused ? error.code : error instanceof Error && error.message.startsWith('database') ? 'server' : error instanceof Error && /timeout|abort|fetch|dns|connect/i.test(`${error.name} ${error.message}`) ? 'unreachable' : 'not_calendar'
      }
      await db(`calendar_sources?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ last_synced_at: new Date().toISOString(), last_error: problem }) })
      return !problem
    }))
    return reply(200, { read: results.filter(Boolean).length })
  } catch (error) {
    console.error('calendar-sync failed', error instanceof Error ? error.message : 'unknown')
    return reply(502, { code: 'unavailable' })
  }
})
