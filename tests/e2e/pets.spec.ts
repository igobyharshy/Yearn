import { expect, type Page, test } from '@playwright/test'
import { frames } from './people'
import { couple, leave, single, watch } from './quick'

test.describe.configure({ mode: 'parallel' })
const calm = { reducedMotion: 'reduce' } as const
const pick = (page: Page, name: string) => page.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) }).click()
/** Plays a whole game as this person, which earns a coin for every pick. */
async function play(p: { call: <T>(path: string, body?: unknown, method?: string) => Promise<T> }, pack: string) {
  await p.call('rpc/open_pack', { p_pack: pack })
  const inbox = await p.call<{ thread_id: string; pack_id: string; options: { id: string }[] }[]>('rpc/inbox', {})
  await Promise.all(inbox.filter((i) => i.pack_id === pack).map((i) => p.call('rpc/submit_answer', { p_id: crypto.randomUUID(), p_thread: i.thread_id, p_choice: i.options[0]!.id })))
}

test('two people bring home a pet, look after it, and buy another', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.phone, ...calm }, { ...frames.desktop, ...calm })
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  await b.goto('/us/pets')
  await expect(b.getByText('A pet for the two of you')).toBeVisible()
  await a.goto('/us')
  await a.getByText('Pets', { exact: true }).click()
  await a.getByRole('link', { name: 'Choose a pet' }).click()
  await pick(a, 'Bunny')
  await pick(a, 'Lop')
  await a.getByRole('button', { name: 'Bring home' }).click()
  await expect(a.getByText('Give your pet a name.')).toBeVisible()
  await a.getByLabel('Name').fill('Clover')
  await a.getByRole('button', { name: 'Bring home' }).click()
  await expect(a.getByText('Lop bunny')).toBeVisible()
  await expect(b.getByRole('img', { name: 'Clover at home' }), 'Ben sees it arrive').toBeVisible()

  await expect(b.getByRole('button', { name: 'Feed Clover. Hungry' })).toBeVisible()
  await a.getByRole('button', { name: 'Feed Clover. Hungry' }).click()
  await expect(a.getByRole('button', { name: 'Feed Clover. Full' })).toBeVisible()
  await expect(b.getByRole('button', { name: 'Feed Clover. Full' }), 'and that it has eaten').toBeVisible()

  await b.getByRole('link', { name: 'Get another pet' }).click()
  await expect(b.getByText('This costs 60 coins. You have 0.')).toBeVisible()
  await expect(b.getByRole('button', { name: 'Bring home for 60 coins' })).toBeDisabled()
  for (const pack of ['pack-wyr-terrible', 'pack-home-habits', 'pack-care-quiz']) { await play(ana, pack); await play(ben, pack) }
  const have = await ana.call<number>('rpc/our_coins', {})
  expect(have).toBeGreaterThanOrEqual(60)
  await expect(b.getByText(`You have ${have}.`), 'coins arrive while you look').toBeVisible()
  await pick(b, 'Fox')
  await b.getByLabel('Name').fill('Rusty')
  await b.getByRole('button', { name: 'Bring home for 60 coins' }).click()
  await expect(b.getByRole('img', { name: 'Clover and Rusty at home' })).toBeVisible()
  await expect(b.getByRole('radio', { name: 'Rusty' }), 'the new one is the one you see').toBeChecked()
  await expect(b.getByText(String(have - 60), { exact: true })).toBeVisible()

  await pick(a, 'Rusty')
  await a.getByRole('button', { name: 'Change Rusty' }).click()
  await a.getByLabel('Name').fill('Snowy')
  await pick(a, 'Arctic')
  await a.getByRole('button', { name: 'Save' }).click()
  await expect(b.getByRole('radio', { name: 'Snowy' }), 'either of them can change it').toBeVisible()
  await a.goto('/today')
  await a.getByRole('link', { name: /Clover and Snowy/ }).click()
  await expect(a.getByRole('radio', { name: 'Clover' })).toBeChecked()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('a first fish comes with its tank, and nothing is lost offline', async ({ browser }) => {
  const me = await single(browser, 'Ana', { ...frames.phone, ...calm, viewport: { width: 320, height: 640 } })
  await me.call('rpc/start_couple', {})
  const { page } = me
  await page.goto('/us/new-pet')
  await pick(page, 'Fish')
  await pick(page, 'Koi')
  await expect(page.getByText('Your first pet is free, and so is its tank.')).toBeVisible()
  await page.getByLabel('Name').fill('Bubbles')
  await page.context().setOffline(true)
  await expect(page.getByText('You are offline')).toBeVisible() // the bar that says so moves the page
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Bring home' }).click()
  await expect(page.getByText(/You seem to be offline/)).toBeVisible()
  await expect(page.getByLabel('Name'), 'what you typed is still there').toHaveValue('Bubbles')
  await page.context().setOffline(false)
  await page.getByRole('button', { name: 'Bring home' }).click()
  await expect(page.getByRole('img', { name: 'Bubbles in the tank' })).toBeVisible()
  await page.context().setOffline(true)
  await expect(page.getByText('You are offline')).toBeVisible() // the bar that says so moves the page
  await page.getByRole('button', { name: 'Clean Bubbles. Ready for a bath' }).click()
  await expect(page.getByText(/You seem to be offline/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clean Bubbles. Ready for a bath' }), 'it does not claim what did not happen').toBeVisible()
  await page.context().setOffline(false)
  for (const path of ['/us/pets', '/us/new-pet', '/today']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true)
  }
  await leave(me)
})
