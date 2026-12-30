import { expect, type Page, test } from '@playwright/test'
import { frames } from './people'
import { couple, leave, watch } from './quick'

test.describe.configure({ mode: 'parallel' })
const calm = { reducedMotion: 'reduce' } as const
/** A real 1 by 1 picture is too small to look like a photo, so the page draws one. */
const photo = { name: 'walk.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }

const pick = (page: Page, name: string) => page.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) }).click()

test('repair goes from two sides to one step', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page

  await a.goto('/repair')
  await a.getByRole('main').getByRole('link', { name: 'Sort something out' }).click()
  await a.getByRole('button', { name: 'One or more' }).click()
  await expect(a.getByText('This is not the right tool for that')).toBeVisible()
  await a.getByRole('button', { name: 'I pressed that by mistake' }).click()
  await a.getByRole('button', { name: 'None of these' }).click()
  await a.getByLabel('It is about').fill('Sunday with my parents')
  await a.getByRole('button', { name: 'Continue' }).click()
  await a.getByLabel('What happened', { exact: true }).fill('You left the table while my father was talking.')
  await a.getByText('Hurt', { exact: true }).click()
  await a.getByLabel('What I need').fill('To know what happened for you.')
  await a.getByRole('button', { name: 'My side is ready' }).click()
  await expect(a.getByText('Your side is ready')).toBeVisible()

  await b.goto('/today')
  await expect(b.getByText('Sunday with my parents'), 'Today never says what it is about').toHaveCount(0)
  await b.getByRole('link', { name: /Write your side/ }).click()
  await expect(b.getByText('You left the table'), 'a side stays shut until both are ready').toHaveCount(0)
  await b.getByRole('button', { name: 'None of these' }).click()
  await b.getByLabel('What happened', { exact: true }).fill('He made the joke about my job again.')
  await b.getByRole('button', { name: 'My side is ready' }).click()
  await expect(b.getByText('You left the table')).toBeVisible()
  await expect(a.getByText('the joke about my job')).toBeVisible()

  await a.getByLabel('What I heard').fill('You felt laughed at, and alone with it.')
  await a.getByRole('button', { name: 'Send to Ben' }).click()
  await b.getByRole('button', { name: 'Not quite' }).click()
  await b.getByLabel('What is missing').fill('That it was not the first time.')
  await b.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(a.getByText('That it was not the first time.')).toBeVisible()
  await a.getByLabel('What I heard').fill('You felt laughed at, again, and alone with it.')
  await a.getByRole('button', { name: 'Send to Ben' }).click()
  await b.getByRole('button', { name: 'Yes, that is it' }).click()

  await a.getByRole('button', { name: 'Pause' }).click()
  await a.getByRole('button', { name: '20 minutes' }).click()
  await expect(b.getByText(/Ana asked for a break/)).toBeVisible()
  await a.getByRole('button', { name: 'I am ready now' }).click()

  await b.getByLabel('What I heard').fill('It felt like I left you there.')
  await b.getByRole('button', { name: 'Send to Ana' }).click()
  await a.getByRole('button', { name: 'Yes, that is it' }).click()

  await a.getByLabel('One step').fill('A sign we both know that means: help me out here')
  await a.getByRole('button', { name: 'Suggest it' }).click()
  await b.getByRole('button', { name: 'Agree to this' }).click()
  await b.getByRole('button', { name: 'Agree', exact: true }).click()
  await expect(a.getByText('You both agreed')).toBeVisible()
  await expect(b.getByText('You both agreed')).toBeVisible()
  await a.goto('/plans')
  await expect(a.getByText('A sign we both know')).toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('a memory, a wish and a week', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  await a.goto('/us')
  await b.goto('/us')
  await a.getByRole('button', { name: 'Add your first memory' }).click()
  await a.locator('input[type=file]').setInputFiles(photo)
  await a.getByLabel('What happened').fill('The long way home')
  await a.getByRole('button', { name: 'Save' }).click()
  await b.getByRole('link', { name: /The long way home/ }).click()
  await expect(b.getByRole('img', { name: 'The long way home' }), 'the photo opens for both').toBeVisible()
  await b.getByRole('button', { name: 'More for this memory' }).click()
  await b.getByRole('menuitem', { name: 'Delete' }).click()
  await b.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(a.getByText('The long way home')).toHaveCount(0)

  await b.getByText('Wishes', { exact: true }).click()
  await b.getByLabel('Add a wish').fill('Swim at night')
  await b.keyboard.press('Enter')
  await a.getByText('Swim at night: not done').or(a.getByRole('checkbox', { name: /Swim at night/ })).first().click({ force: true })
  await a.getByRole('button', { name: 'Keep it' }).click()
  await expect(a.getByRole('link', { name: /Swim at night/ })).toBeVisible()

  await a.getByRole('link', { name: 'Check in' }).click()
  for (const [page, name] of [[a, 'Very close'], [b, 'Close']] as const) {
    if (page === b) await b.goto('/us/check-in')
    await pick(page, name)
    await pick(page, 'Good')
    await page.getByLabel('What you would like more of').fill(`More of this, says ${name}`)
    if (page === b) await expect(b.getByText('says Very close'), 'a check-in stays shut until you do yours').toHaveCount(0)
    await page.getByRole('button', { name: 'Check in' }).click()
  }
  await expect(b.getByText('says Very close')).toBeVisible()
  await expect(a.getByText('says Close')).toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('a game, a plan and a date', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  await a.goto('/explore/pack-home-habits')
  for (const page of [a, b]) {
    if (page === b) {
      await b.goto('/today')
      await b.getByRole('link', { name: /House rules/ }).first().click()
    }
    await page.getByRole('button', { name: /^Play$|left$/ }).click()
    const options = page.getByRole('group', { name: 'Your answer' }).getByRole('button')
    const progress = page.getByRole('progressbar', { name: 'Progress' })
    const all = Number(await progress.getAttribute('aria-valuemax'))
    for (let n = 1; n <= all; n++) {
      await expect(progress, 'a pick moves on by itself').toHaveAttribute('aria-valuenow', String(n))
      await options.first().click()
    }
    await expect(progress).toHaveCount(0)
  }
  await expect(a.getByText('You said the same every time')).toBeVisible()
  await expect(b.getByText('You said the same every time')).toBeVisible()

  await a.goto('/plans')
  await a.getByRole('button', { name: 'New date' }).click()
  await a.getByLabel('What').fill('Dinner at the harbour')
  await a.getByRole('button', { name: 'Save' }).click()
  await b.goto('/plans/dates')
  await expect(b.getByText('Dinner at the harbour')).toBeVisible()
  await b.goto('/plans')
  await b.getByLabel('Add a to-do').fill('Book the table')
  await b.keyboard.press('Enter')
  await a.locator('label').filter({ has: a.getByRole('checkbox', { name: /Book the table/ }) }).click()
  await expect(b.getByRole('button', { name: 'Show 1 done' }), 'ticking it off shows for both').toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('settings keep, share and forget', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  await a.goto('/settings/you')
  await b.goto('/today')
  await a.getByLabel('First name').fill('Anna')
  await a.getByLabel('First name').press('Enter')
  await expect(b.getByRole('img', { name: 'Anna' }).first(), 'your partner sees the new name').toBeAttached()
  await a.getByRole('link', { name: /^Topics/ }).click()
  await a.getByRole('switch', { name: /Money/ }).first().click({ force: true })

  await a.getByRole('link', { name: /^Privacy/ }).click()
  const download = a.waitForEvent('download')
  await a.getByRole('button', { name: 'Download what I wrote' }).click()
  expect((await download).suggestedFilename()).toBe('yearn-what-i-wrote.html')

  await a.getByRole('link', { name: /^Help/ }).click()
  await a.getByLabel('What is it about').fill('The calendar')
  await a.getByLabel('Tell us more').fill('It does not find my evenings.')
  await a.getByRole('button', { name: 'Send' }).click()
  await expect(a.getByText('What you asked')).toBeVisible()

  await a.getByRole('link', { name: /^Privacy/ }).click()
  await a.getByRole('button', { name: 'Delete my account' }).click()
  await a.getByLabel(/^Type Anna/).fill('anna')
  await a.getByRole('button', { name: 'Delete everything' }).click()
  await expect(a.getByRole('link', { name: 'Create your account' })).toBeVisible()
  await expect(b.getByText('Bring your partner in')).toBeVisible()
  // The server no longer knows who is signing out, which is the point.
  expect(errors.filter((e) => !e.includes('/logout'))).toEqual([])
  await leave(ben)
})

test('several answers to one question, and reading them back', async ({ browser }) => {
  test.setTimeout(120_000) // the longest of them, and it waits for a slow connection on purpose
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  const group = (page: Page) => page.getByRole('group', { name: 'Your answer' }).getByRole('button')
  const progress = (page: Page) => page.getByRole('progressbar', { name: 'Progress' })
  /** Ticks the given options of every question. Returns the words of the first question's picks. */
  const play = async (page: Page, picks: number[]) => {
    await page.getByRole('button', { name: /^Play$|left$/ }).click()
    const all = Number(await progress(page).getAttribute('aria-valuemax'))
    let words: string[] = []
    await page.waitForLoadState('networkidle')
    for (let n = 1; n <= all; n++) {
      await expect(progress(page)).toHaveAttribute('aria-valuenow', String(n))
      for (const i of picks) await group(page).nth(i).click()
      for (const i of picks) await expect(group(page).nth(i), 'every pick stays ticked').toHaveAttribute('aria-pressed', 'true')
      if (n === 1) words = await group(page).locator('span.body-l').allInnerTexts().then((t) => picks.map((i) => t[i]!))
      if (n === 2) {
        await page.getByRole('button', { name: 'Previous question' }).click()
        for (const i of picks) await expect(group(page).nth(i), 'going back shows them').toHaveAttribute('aria-pressed', 'true')
        await page.getByRole('button', { name: 'Next', exact: true }).click()
        await expect(progress(page)).toHaveAttribute('aria-valuenow', '2')
      }
      await page.getByRole('button', { name: n === all ? 'Done' : 'Next', exact: true }).click()
    }
    await expect(progress(page)).toHaveCount(0)
    return words
  }

  // A slow connection: reading the answers back takes longer than saving them.
  const slow = async (page: Page, ms: number) => {
    let sending = false
    page.on('request', (r) => { sending ||= r.url().includes('submit_answer') })
    await page.route('**/rest/v1/answers?*', async (route) => { if (sending) await new Promise((r) => setTimeout(r, ms)); await route.continue().catch(() => undefined) })
  }
  await slow(a, 4000)
  await a.goto('/explore/pack-care-quiz')
  const anas = await play(a, [0, 2])
  const mine = a.locator('section').filter({ has: a.getByRole('heading', { name: 'Your picks' }) }).getByRole('listitem').first()
  await mine.waitFor()
  await a.waitForTimeout(1000) // all sent by now, and not read back yet
  for (const w of anas) expect(await mine.innerText(), 'her picks are there to read while she waits').toContain(w)
  await a.unrouteAll({ behavior: 'ignoreErrors' })
  await a.reload()
  for (const w of anas) await expect(mine, 'and later').toContainText(w)

  await slow(b, 2500)
  await b.goto('/explore/pack-care-quiz')
  const bens = await play(b, [1, 2])
  await expect(b.getByRole('heading', { name: /You have both finished|You had a pick in common/ })).toBeVisible()
  expect(await b.getByText('Passed', { exact: true }).count(), 'nothing is called passed before it is here').toBe(0)
  for (const page of [a, b]) for (const w of [...anas, ...bens]) await expect(page.getByRole('main').getByText(w, { exact: true }).first(), 'afterwards each reads both').toBeVisible()

  // The same question on its own page.
  await a.getByRole('main').locator('a[href^="/explore/question/"]').first().click()
  await expect(a.getByRole('region', { name: 'Your answer' }).getByRole('listitem')).toHaveCount(2)
  await a.getByRole('button', { name: 'More for your answer' }).click()
  await a.getByRole('menuitem', { name: 'Delete your answer' }).click()
  await a.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  const tick = (i: number) => a.locator('label').filter({ has: a.getByRole('checkbox') }).nth(i)
  await tick(4).click() // none of these, which goes when another is ticked
  for (const i of [0, 1, 3]) await tick(i).click()
  await expect(a.getByRole('checkbox', { checked: true })).toHaveCount(3)
  await a.getByRole('button', { name: 'Send answer' }).click()
  await expect(a.getByRole('region', { name: 'Your answer' }).getByRole('listitem')).toHaveCount(3)

  // A conversation: what was said is on the page of the pack too.
  await a.goto('/explore/pack-ask-close')
  await a.getByRole('button', { name: 'Start with the first' }).click()
  await a.getByLabel('Your answer').fill('That you make the coffee')
  await a.getByRole('button', { name: 'Send answer' }).click()
  await expect(a.getByText('Your answer is in')).toBeVisible()
  await a.goto('/explore/pack-ask-close')
  await expect(a.getByRole('heading', { name: 'What you said' })).toBeVisible()
  await expect(a.getByText('That you make the coffee')).toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('sets that start an argument', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page

  // From Talk to every set of one kind, and into one.
  await b.goto('/talk')
  await b.getByRole('link', { name: 'Would you rather' }).click()
  await expect(b.getByRole('link', { name: /Both are terrible/ })).toBeVisible()
  await expect(b.getByRole('link', { name: /Politics at the table/ }), 'politics is off until both turn it on').toHaveCount(0)
  for (const p of [ana, ben]) await p.call('topic_preferences', { user_id: p.id, topic: 'politics', enabled: true })
  await b.reload()
  await expect(b.getByRole('link', { name: /Politics at the table/ })).toBeVisible()

  // A story takes one of two names, both or neither, and both people see the verdicts.
  for (const [page, verdict] of [[a, 'Imran'], [b, 'Beth']] as const) {
    await page.goto('/explore/pack-wrong-split')
    await page.getByRole('button', { name: /^Play$|left$/ }).click()
    const progress = page.getByRole('progressbar', { name: 'Progress' })
    const all = Number(await progress.getAttribute('aria-valuemax'))
    const next = page.getByRole('button', { name: /^(Next|Done)$/ })
    await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: verdict }).click()
    await page.getByLabel('Say why, if you like').fill(`Because of 2 things, ${verdict}`)
    if (page === a) {
      await next.click()
      await page.getByRole('button', { name: 'Previous question' }).click()
      await expect(page.getByLabel('Say why, if you like'), 'the words are there when you go back').toHaveValue(`Because of 2 things, ${verdict}`)
    }
    await next.click()
    for (let n = 2; n <= all; n++) {
      await expect(progress).toHaveAttribute('aria-valuenow', String(n))
      await page.getByRole('button', { name: 'Both' }).click()
      await next.click()
    }
    await expect(progress).toHaveCount(0)
  }
  for (const page of [a, b]) for (const name of ['Imran', 'Beth']) {
    await expect(page.getByRole('main').getByText(name, { exact: true }).first()).toBeVisible()
    await expect(page.getByText(`Because of 2 things, ${name}`), 'each reads why').toBeVisible()
  }
  await a.getByRole('main').locator('a[href^="/explore/question/"]').first().click()
  await expect(a.getByText('Go further')).toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('the older written questions are out of Explore, and what was said stays', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.desktop, ...calm }, { ...frames.phone, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  // Something they talked about when Explore still listed it.
  const thread = await ana.call<string>('rpc/open_thread', { p_prompt: 'everyday-002' })
  for (const [p, body] of [[ana, 'The kettle is already on'], [ben, 'Nobody talks before eight']] as const) await p.call('rpc/submit_answer', { p_id: crypto.randomUUID(), p_thread: thread, p_body: body })

  await a.goto('/explore')
  await expect(a.getByRole('heading', { name: 'Quizzes' })).toBeVisible()
  await expect(a.getByRole('heading', { name: 'Journeys' })).toHaveCount(0)
  await expect(a.getByText(/Say it while you can|Seven days of listening/)).toHaveCount(0)
  const topics = a.getByRole('navigation', { name: 'Topics' })
  await expect(topics.getByRole('link', { name: /^Memories/ }), 'a topic with nothing in it is not listed').toHaveCount(0)
  await topics.getByRole('link', { name: /^Home/ }).click()
  await expect(a.getByRole('link', { name: /House rules/ })).toBeVisible()
  await expect(a.getByText('Not asked yet')).toHaveCount(0)
  await a.getByRole('searchbox').first().fill('duvet')
  await expect(a.getByRole('link', { name: /House rules/ }), 'a search looks inside the packs').toBeVisible()
  await a.goto('/explore/pack-gratitude')
  await expect(a.getByRole('heading', { name: 'This one is not here' })).toBeVisible()

  for (const page of [a, b]) {
    await page.goto('/talk')
    await page.locator(`a[href="/talk/${thread}"]`).first().click()
    await expect(page.getByText('The kettle is already on')).toBeVisible()
    await expect(page.getByText('Nobody talks before eight')).toBeVisible()
  }
  await b.goto('/today')
  await expect(b.getByRole('textbox', { name: 'Your answer' }), 'today still asks for words').toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})
