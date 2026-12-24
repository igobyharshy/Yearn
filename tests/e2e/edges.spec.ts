import { expect, type Page, test } from '@playwright/test'
import { answer, frames } from './people'
import { couple, leave, type Person, single, watch } from './quick'

const day = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
const first = <T,>(v: T | T[]) => (Array.isArray(v) ? v[0]! : v)
const invite = async (p: Person) => first(await p.call<{ code: string }>('rpc/create_invite', {})).code
/** Everything the app keeps on this device, as text. */
const onDevice = (page: Page) => page.evaluate(() => JSON.stringify({ ...localStorage }))
const utc = <T,>(frame: T) => ({ ...frame, timezoneId: 'UTC' })
/** Lets a test move this page's clock with `later`, as if the person came back to the app after a while. */
const movable = (page: Page) => page.addInitScript(() => {
  const Real = Date
  let later = 0
  globalThis.Date = class extends Real {
    constructor(...v: []) { super(...(v.length ? v : [Real.now() + later] as unknown as [])) }
    static now() { return Real.now() + later }
  } as DateConstructor
  addEventListener('later', (e) => { later += (e as CustomEvent<number>).detail; for (const t of [document, window]) t.dispatchEvent(new Event('visibilitychange')) })
})
const later = (page: Page, minutes: number) => page.evaluate((ms) => void dispatchEvent(new CustomEvent('later', { detail: ms })), minutes * 60_000)

test('what you wrote alone comes with you only if you say so', async ({ browser }) => {
  const [ana, ben, cy] = await Promise.all([single(browser, 'Ana', utc(frames.desktop)), single(browser, 'Ben', utc(frames.phone)), single(browser, 'Cy', utc(frames.phone))])
  const errors = watch(ana, ben, cy)
  const [a, b, c] = [ana.page, ben.page, cy.page]
  const code = await invite(ana)
  await a.goto('/')
  await answer(a, 'Ana went first.')
  await expect(a.getByText('Your answer is in.')).toBeVisible()

  for (const p of [ben, cy]) await p.call('rpc/start_couple', {})
  await Promise.all([b.goto('/'), c.goto('/')])
  await answer(b, 'Ben wrote this alone.')
  await expect(b.getByText('Your answer is in.')).toBeVisible()
  const space = first(await ben.call<{ id: string }[]>('couples?select=id', undefined, 'GET')).id
  await ben.call('bucket_items', { couple_id: space, title: 'See the northern lights' })

  await b.goto(`/join/${code}`)
  await expect(b.getByRole('heading', { name: 'You have 1 answer and 1 thing in Us of your own' })).toBeVisible()
  await b.getByRole('button', { name: 'Pair and bring them' }).click()
  await expect(b.getByText('Ben and Ana')).toBeVisible()
  await a.goto('/talk')
  await expect(a.getByRole('link', { name: 'Talk, 1' }).or(a.getByRole('link', { name: /Talk/ })).first()).toBeVisible()
  await expect(a.getByText('Ben wrote this alone.'), 'still locked for Ana').toHaveCount(0)
  await a.goto('/us/wishes')
  await expect(a.getByText('See the northern lights')).toBeVisible()
  await b.goto('/talk')
  await expect(b.locator('a[href^="/talk/"]').first()).toBeVisible()

  // Cy has a space with an answer too, and leaves it.
  await answer(c, 'Not for anyone else.')
  await expect(c.getByText('Your answer is in.')).toBeVisible()
  await a.goto('/settings/couple')
  await a.getByRole('button', { name: 'Unpair from Ben' }).click()
  await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Unpair' }).click()
  await expect(a.getByText('Bring your partner in')).toBeVisible()
  await c.goto(`/join/${await invite(ana)}`)
  await c.getByRole('button', { name: 'Pair and leave them' }).click()
  await expect(c.getByText('Cy and Ana')).toBeVisible()
  await c.goto('/talk')
  await expect(c.getByText('Not for anyone else.')).toHaveCount(0)
  await c.goto('/settings/privacy')
  await expect(c.getByText('1 answer', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben, cy)
})

test('an answer never lands under a question it was not written for', async ({ browser }) => {
  const [ana, ben] = await couple(browser, utc(frames.desktop), utc(frames.phone))
  const [a, b] = [ana.page, ben.page]
  await Promise.all([a.goto('/'), b.goto('/')])
  const question = await b.getByRole('heading', { level: 2 }).first().innerText()
  await expect(a.getByRole('heading', { level: 2 }).first()).toHaveText(question)

  // Half a sentence, and then the question changes.
  await b.getByLabel('Your answer').fill('Half a thought about the old question')
  const thread = await ana.call<string>('rpc/open_daily', { p_day: day() })
  await ana.call('rpc/swap_daily', { p_thread: thread, p_reason: 'not_now' })
  await expect(b.getByRole('heading', { level: 2 }).first()).not.toHaveText(question)
  await expect(b.getByText('The question was swapped after you wrote this.')).toBeVisible()
  await expect(b.getByLabel('Your answer')).toHaveValue('Half a thought about the old question')
  await b.getByRole('button', { name: 'Start again' }).click()
  await expect(b.getByLabel('Your answer')).toHaveValue('')

  // Sent without a connection, swapped before it arrives.
  await b.context().setOffline(true)
  await answer(b, 'Written for the second question')
  await expect(b.getByText(/Saved on this device/)).toBeVisible()
  await ana.call('rpc/swap_daily', { p_thread: thread, p_reason: 'not_now' })
  await b.context().setOffline(false)
  await expect(b.getByText('You wrote this for a question that has been swapped since.')).toBeVisible({ timeout: 30_000 })
  expect(await ana.call<unknown[]>(`answers?thread_id=eq.${thread}&select=id`, undefined, 'GET'), 'nothing was saved').toEqual([])
  await b.getByRole('button', { name: 'Change it' }).click()
  await b.getByRole('textbox', { name: 'Your answer' }).fill('Written for the third question')
  await b.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(a.getByText('Ben has answered.').first()).toBeVisible()
  await answer(a, 'Here is mine')
  await expect(a.getByText('Written for the third question')).toBeVisible()
  await leave(ana, ben)
})

test('unpairing in the middle leaves nothing behind for the next partner', async ({ browser }) => {
  const [ana, ben] = await couple(browser, utc(frames.desktop), utc(frames.phone))
  const [a, b] = [ana.page, ben.page]
  await Promise.all([a.goto('/'), b.goto('/')])
  await answer(a, 'A secret between Ana and Ben')
  await expect(b.getByText('Ana has answered.').first()).toBeVisible()
  await answer(b, 'Ben has one too')
  await expect(b.getByText('A secret between Ana and Ben')).toBeVisible()
  await expect.poll(async () => (await onDevice(b)).includes('A secret between Ana and Ben'), { message: 'it opens without a connection' }).toBe(true)

  // Ben is writing a message with no connection when Ana ends it.
  await b.context().setOffline(true)
  await b.getByPlaceholder('Message Ana').fill('Are you still there')
  await b.getByRole('button', { name: 'Send' }).click()
  await ana.call('rpc/end_couple', {})
  await expect(a.getByText('Bring your partner in')).toBeVisible()
  await b.context().setOffline(false)
  await expect(b.getByText('Bring your partner in')).toBeVisible({ timeout: 30_000 })
  await b.waitForTimeout(1500) // the copy on the device is written once a second
  for (const p of [a, b]) {
    const kept = await onDevice(p)
    for (const words of ['A secret between', 'Ben has one too', 'Are you still there']) expect(kept.includes(words), `the device forgets "${words}"`).toBe(false)
  }

  const dee = await single(browser, 'Dee', utc(frames.phone))
  await dee.call('rpc/accept_invite', { p_code: await invite(ben) })
  const errors = watch(dee)
  for (const path of ['/', '/talk', '/us', '/plans', '/repair']) {
    await dee.page.goto(path)
    await expect(dee.page.getByRole('heading').first()).toBeVisible()
  }
  await expect(dee.page.getByText('Ben has one too')).toHaveCount(0)
  for (const table of ['answers', 'messages', 'threads', 'tasks', 'memories', 'bucket_items', 'events', 'checkins', 'repairs']) {
    const rows = await dee.call<{ couple_id?: string }[]>(`${table}?select=*`, undefined, 'GET')
    const mine = first(await dee.call<{ id: string }[]>('couples?select=id', undefined, 'GET')).id
    expect(rows.filter((r) => r.couple_id !== mine), table).toEqual([])
  }
  expect(errors).toEqual([])
  await leave(ana, ben, dee)
})

test('two devices of one person agree', async ({ browser }) => {
  const [ana, ben] = await couple(browser, utc(frames.desktop), utc(frames.phone))
  const [a, b] = [ana.page, ben.page]
  await Promise.all([a.goto('/'), b.goto('/')])
  await answer(a, 'From the computer')
  await answer(b, 'From the phone')
  await expect(b.getByText('From the computer')).toBeVisible()
  // Ben's tablet, signed in with the same account.
  const session = await b.evaluate(() => localStorage.getItem('yearn.auth')!)
  const second = await (await browser.newContext(utc(frames.tablet))).newPage()
  await second.addInitScript((s) => localStorage.setItem('yearn.auth', s), session)
  await second.goto('/talk')
  await expect(second.getByRole('link', { name: /^Talk/ }).first()).toBeVisible()
  await b.getByPlaceholder('Message Ana').fill('Seen on both')
  await b.getByRole('button', { name: 'Send' }).click()
  await a.getByPlaceholder('Message Ben').fill('New for Ben')
  await a.getByRole('button', { name: 'Send' }).click()
  await expect(b.getByText('New for Ben')).toBeVisible()
  await second.locator('a[href^="/talk/"]').first().click()
  await expect(second.getByText('Seen on both')).toBeVisible()
  await expect(second.getByText('New for Ben')).toBeVisible()
  await expect(second.getByText('1 new'), 'read on one device is read on the other').toHaveCount(0)
  await leave(ana, ben)
})

test('the next question comes at 3 am, but not in the middle of a sentence', async ({ browser }) => {
  // A place where it is between two and three at night right now, so the server agrees about the date.
  const ahead = ((2 - new Date().getUTCHours() + 36) % 24) - 12
  const timezoneId = `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`
  const [ana, ben] = await couple(browser, { ...frames.desktop, timezoneId }, { ...frames.phone, timezoneId })
  const [a, b] = [ana.page, ben.page]
  await Promise.all([a, b].map(movable))
  await Promise.all([a.goto('/'), b.goto('/')])
  const question = (p: Page) => p.getByRole('heading', { level: 2 }).first()
  const box = a.getByRole('textbox', { name: 'Your answer' })
  await box.fill('Still writing')
  const asked = await question(b).innerText()
  await expect(question(a)).toHaveText(asked)

  const past3 = 62 - new Date().getUTCMinutes()
  await Promise.all([later(a, past3), later(b, past3)])
  await expect(question(b), 'a window left open moves on by itself').not.toHaveText(asked)
  await expect(question(a)).toHaveText(asked)
  await expect(box).toHaveValue('Still writing')
  await a.getByRole('button', { name: 'Send answer' }).click()
  await expect(question(a), 'and then it is the same one for both').toHaveText(await question(b).innerText(), { timeout: 20_000 })
  await leave(ana, ben)
})

test('coming back to the invite as your partner joins shows no error on the way', async ({ browser }) => {
  const [ana, ben] = await Promise.all([single(browser, 'Ana', utc(frames.phone)), single(browser, 'Ben', utc(frames.phone))])
  const a = ana.page
  await movable(a)
  // Remembers every change of the screen, however short.
  await a.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    setInterval(() => {
      const text = document.querySelector('main')?.innerText ?? ''
      const now = /Try again/.test(text) ? 'error' : /[A-Z0-9]{4} [A-Z0-9]{4}/.test(text) ? 'code' : /Ana and Ben/.test(text) ? 'paired' : 'loading'
      if (seen.at(-1) !== now) seen.push(now)
    }, 16)
  })
  await a.goto('/pair')
  const code = a.getByText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/).first()
  await expect(code).toBeVisible()
  await a.waitForTimeout(1000)
  const joined = (await code.innerText()).replace(' ', '')
  // On a slow connection the invite is asked for again before the app knows that somebody joined.
  await a.route(/rest\/v1\/(couples|profiles)/, async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue() })
  await ben.call('rpc/accept_invite', { p_code: joined })
  await later(a, 2)
  await expect(a.getByText('Ana and Ben')).toBeVisible()
  expect(await a.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['loading', 'code', 'paired'])
  await leave(ana, ben)
})
