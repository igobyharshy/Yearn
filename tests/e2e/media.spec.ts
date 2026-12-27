import { expect, test } from '@playwright/test'
import { frames } from './people'
import { couple, leave, watch } from './quick'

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

for (const [browserKind, type, ending] of [['most browsers', 'image/webp', 'webp'], ['a browser that cannot write WebP', 'image/jpeg', 'jpg']] as const) {
  test(`a memory's photo is compressed before it is sent, in ${browserKind}`, async ({ browser }) => {
    const [ana, ben] = await couple(browser, frames.desktop, frames.phone)
    const errors = watch(ana, ben)
    const a = ana.page
    // Safari answers a request for WebP with a PNG.
    if (ending === 'jpg') await a.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (done, kind, quality) { real.call(this, done, kind === 'image/webp' ? 'image/png' : kind, quality) }
    })
    await a.goto('/us')
    // As large as a phone's photo, with fine grain so that it does not shrink to nothing.
    const big = Buffer.from(await a.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 })
      const context = canvas.getContext('2d')!
      const pixels = context.createImageData(3000, 2000)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const grain = Math.random() * 24
        pixels.data.set([(i / 48000) % 200 + grain, 90 + grain, 140 + grain, 255], i)
      }
      context.putImageData(pixels, 0, 0)
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]!
    }), 'base64')
    await a.getByRole('button', { name: 'New memory' }).first().click()
    await a.getByLabel('Photo', { exact: true }).setInputFiles({ name: 'hill.jpg', mimeType: 'image/jpeg', buffer: big })
    const preview = a.getByRole('img', { name: 'the photo for this memory' })
    await expect(preview).toBeVisible()
    const made = await preview.evaluate(async (img: HTMLImageElement) => {
      const blob = await (await fetch(img.src)).blob()
      return { type: blob.type, size: blob.size, width: img.naturalWidth, height: img.naturalHeight }
    })
    expect(made).toMatchObject({ type, width: 1800, height: 1200 })
    expect(made.size, 'far smaller than the photo that was picked').toBeLessThan(big.length / 2)

    await a.getByLabel('What happened').fill('The hill')
    const sent = a.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/storage/v1/object/media/'))
    await a.getByRole('button', { name: 'Save' }).click()
    const reply = await sent
    expect(reply.url()).toMatch(new RegExp(`\\.${ending}$`))
    expect(reply.status(), 'the server takes it').toBe(200)

    await ben.page.goto('/us')
    await ben.page.getByRole('link', { name: /The hill/ }).click()
    await expect(ben.page.getByRole('img', { name: 'The hill' }), 'and it opens for the other person').toBeVisible()
    expect(errors).toEqual([])
    await leave(ana, ben)
  })
}
