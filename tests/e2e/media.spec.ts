import { expect, test } from '@playwright/test'
import { frames } from './people'
import { couple, leave, watch } from './quick'

test.skip(!!process.env.YEARN_URL, 'uses the local stack directly')
// A made-up microphone that beeps, so a voice note has something in it. Motion stays on here, as most people have it.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } })

const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test('a photo and a voice note wait for each other', async ({ browser }) => {
  const [ana, ben] = await couple(browser, frames.desktop, frames.phone)
  const errors = watch(ana, ben)
  const a = ana.page
  const b = ben.page
  await Promise.all([a.goto('/'), b.goto('/')])

  await a.locator('input[type=file]').setInputFiles({ name: 'walk.png', mimeType: 'image/png', buffer: picture })
  await expect(a.getByRole('img', { name: 'your photo' })).toBeVisible()
  await a.getByRole('button', { name: 'Send answer' }).click()

  await expect(b.getByText('Ana has answered.').first()).toBeVisible()
  await expect(b.getByRole('img', { name: "Ana's photo" }), 'a photo is locked like any answer').toHaveCount(0)
  await b.getByRole('button', { name: /^Say it instead/ }).click()
  await expect(b.getByRole('timer')).toHaveText('0:02')
  await b.getByRole('button', { name: 'Stop' }).click()
  await expect(b.getByRole('group', { name: 'Voice note from you' })).toBeVisible()
  await b.getByRole('button', { name: 'Send answer' }).click()

  await expect(b.getByRole('img', { name: "Ana's photo" })).toBeVisible()
  const note = a.getByRole('group', { name: 'Voice note from Ben' })
  await expect(note).toBeVisible()
  await note.getByRole('button', { name: 'Play' }).click()
  await expect(note.getByRole('button', { name: 'Pause' }), 'it plays').toBeVisible()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('a screen that never loaded says it is offline, at once', async ({ browser }) => {
  const [ana, ben] = await couple(browser, frames.phone, frames.phone)
  const a = ana.page
  await a.goto('/')
  await expect(a.getByRole('button', { name: 'Send answer' })).toBeVisible()
  // Only the server goes away: the app's own files come from the service worker, which the dev server does not have.
  await a.waitForTimeout(1500)
  await a.route('**/rest/v1/**', (r) => r.abort('internetdisconnected'))
  await a.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => !sessionStorage.getItem('tunnel') }))
  await a.evaluate(() => sessionStorage.setItem('tunnel', '1'))
  await a.goto('/us/wishes')
  await expect(a.getByRole('heading', { name: 'You are offline' })).toBeVisible({ timeout: 5000 })
  await a.unroute('**/rest/v1/**')
  await a.evaluate(() => { sessionStorage.removeItem('tunnel'); dispatchEvent(new Event('online')) })
  await expect(a.getByRole('heading', { name: 'You are offline' }), 'and carries on when the connection is back').toHaveCount(0)
  await leave(ana, ben)
})
