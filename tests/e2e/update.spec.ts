import { expect, type Page, test } from '@playwright/test'
import type { UpdateBridge, UpdateView } from '../../src/lib/update'
import { frames } from './people'
import { leave, single, watch } from './quick'

type Phone = Window & { yearnUpdate: UpdateBridge; asked: string[]; say: (v: Partial<UpdateView>) => void }

/** Stands in for the phone's side of an update. `say` is the phone reporting something, `asked` is what the app asked of it. */
const phone = (page: Page, start: Partial<UpdateView> = {}) => page.addInitScript((start) => {
  const w = window as unknown as Phone
  let view: UpdateView = { state: 'idle', version: '0.4.0', allowed: true, ...start }
  let heard: (v: UpdateView) => void = () => {}
  w.asked = []
  w.say = (v) => { view = { ...view, ...v }; heard(view) }
  const ask = (what: string) => async () => void w.asked.push(what)
  w.yearnUpdate = {
    view: async () => view, check: ask('check'), install: ask('install'), allow: ask('allow'), cancel: ask('cancel'),
    addListener: async (_, l) => { heard = l; return { remove: async () => {} } },
  }
}, start)
const say = (page: Page, view: Partial<UpdateView>) => page.evaluate((v) => (window as unknown as Phone).say(v), view)
const asked = (page: Page) => page.evaluate(() => (window as unknown as Phone).asked)
const latest = { version: '0.5.0', size: 2_300_000 }

test('the Android app offers an update until it is installed', async ({ browser }) => {
  const ana = await single(browser, 'Ana', frames.phone)
  await ana.call('rpc/start_couple', {})
  const errors = watch(ana)
  const p = ana.page
  const card = p.getByRole('region', { name: 'App update' })
  await phone(p, { allowed: false })

  await p.goto('/settings')
  await p.getByRole('link', { name: /^Version/ }).click()
  await expect(card).toContainText('This is the newest version.')
  await card.getByRole('button', { name: 'Check' }).click()
  expect(await asked(p)).toEqual(['check'])

  // Found while somewhere else: said once, and the way there.
  await p.goto('/plans')
  await expect(p.getByRole('heading', { name: 'Plans' })).toBeVisible()
  await say(p, { latest })
  await p.getByRole('button', { name: 'Look' }).click()
  await expect(card).toContainText('Yearn 0.5.0 is ready')

  // The first time, Android has to allow it.
  await card.getByRole('button', { name: 'Update' }).click()
  const sheet = p.getByRole('dialog', { name: 'Let Yearn update itself?' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Open settings' }).click()
  await expect(sheet).toHaveCount(0)
  expect(await asked(p)).toEqual(['allow'])

  await say(p, { allowed: true, state: 'downloading', done: 1_150_000 })
  await expect(card).toContainText('1.2 of 2.3 MB')
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1150000')
  await card.getByRole('button', { name: 'Cancel' }).click()
  await say(p, { state: 'failed', problem: 'download' })
  await card.getByRole('button', { name: 'Try again' }).click()
  await say(p, { state: 'installing', problem: undefined })
  await expect(card).toContainText('Yearn closes when it is done.')
  await expect(card.getByRole('button')).toHaveCount(0)
  expect(await asked(p)).toEqual(['allow', 'cancel', 'install'])

  // Android was told no. The offer is still there, on Today too.
  await say(p, { state: 'idle' })
  await p.getByRole('button', { name: 'Back' }).click()
  await p.getByRole('button', { name: 'Back' }).click()
  await expect(card.getByRole('button', { name: 'Update' })).toBeVisible()

  // Opened again as the new version.
  await phone(p, { version: '0.5.0' })
  await p.goto('/today')
  await expect(p.getByText('Yearn is updated to 0.5.0.')).toBeVisible()
  await expect(card).toHaveCount(0)
  expect(errors).toEqual([])
  await leave(ana)
})

test('a browser never mentions updates', async ({ browser }) => {
  const ana = await single(browser, 'Ana', frames.phone)
  await ana.call('rpc/start_couple', {})
  await ana.page.goto('/settings')
  await expect(ana.page.getByRole('link', { name: /^Help/ })).toBeVisible()
  await expect(ana.page.getByRole('link', { name: /^Version/ })).toHaveCount(0)
  await leave(ana)
})
