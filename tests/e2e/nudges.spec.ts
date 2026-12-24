import { expect, type Page, test } from '@playwright/test'
import { answer, frames } from './people'
import { couple, leave, single, watch } from './quick'

/**
 * A browser that can take notifications, without a push service behind it. `say` is what the person tells the browser
 * when it asks. The subscription outlives a reload, as a real one does.
 */
const pushy = (page: Page, say: 'granted' | 'denied' = 'granted') => page.addInitScript((say) => {
  const kept = 'stub.subscription'
  const made = () => {
    const endpoint = sessionStorage.getItem(kept)
    return endpoint && { toJSON: () => ({ endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }), unsubscribe: async () => { sessionStorage.removeItem(kept); return true } }
  }
  const pushManager = {
    getSubscription: async () => made(),
    subscribe: async () => { if (!made()) sessionStorage.setItem(kept, `https://fcm.googleapis.com/fcm/send/e2e-${crypto.randomUUID()}`); return made() },
  }
  const registration = { pushManager, getNotifications: async () => [] }
  Object.defineProperty(ServiceWorkerContainer.prototype, 'ready', { get: async () => registration })
  ServiceWorkerContainer.prototype.getRegistration = (async () => registration) as never
  Object.defineProperty(Notification, 'permission', { get: () => sessionStorage.getItem('stub.permission') ?? 'default' })
  Notification.requestPermission = async () => { sessionStorage.setItem('stub.permission', say); return say }
}, say)

test('notifications are offered while you wait, follow your choices, and end when you sign out', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.phone, timezoneId: 'UTC' }, { ...frames.desktop, timezoneId: 'UTC' })
  const errors = watch(ana, ben)
  const a = ana.page
  await pushy(a)
  await a.goto('/today')
  await expect(a.getByLabel('Your answer')).toBeVisible()
  await expect(a.getByRole('region', { name: 'Notifications' }), 'not before there is something to wait for').toHaveCount(0)
  await answer(a, 'Something for Ben.')
  const ask = a.getByRole('region', { name: 'Notifications' })
  await expect(ask.getByRole('heading', { name: 'Want to know when Ben answers?' })).toBeVisible()
  await expect(ana.call('rpc/test_nudge', {}), 'nothing is sent to someone who has not said yes').rejects.toThrow(/Turn notifications on first/)
  await ask.getByRole('button', { name: 'Turn on' }).click()
  await expect(a.getByText('Notifications are on.')).toBeVisible()
  await expect(ask).toHaveCount(0)

  await a.goto('/settings/notifications')
  await expect(a.getByText('Notifications are on for this device.')).toBeVisible()
  await a.getByRole('button', { name: 'Send me a test' }).click()
  await expect(a.getByText('Sent. It should arrive in a few seconds.')).toBeVisible()

  // What you choose is kept with your account.
  const saved = () => a.waitForResponse((r) => r.url().includes('/nudge_settings') && r.request().method() === 'POST' && r.ok())
  await Promise.all([saved(), a.getByText('Messages', { exact: true }).click()])
  await Promise.all([saved(), a.getByLabel('At', { exact: true }).fill('20:15')])
  await Promise.all([saved(), a.getByText('Keep quiet at night').click()])
  await expect(a.getByLabel('Until')).toHaveCount(0)
  await a.reload()
  await expect(a.getByRole('switch', { name: /^Messages/ })).not.toBeChecked()
  await expect(a.getByRole('switch', { name: /^Answers/ })).toBeChecked()
  await expect(a.getByLabel('At', { exact: true })).toHaveValue('20:15')
  await expect(a.getByRole('switch', { name: 'Keep quiet at night' })).not.toBeChecked()

  // Opening the app signs this device up again. On a slow line that is still under way when you sign out.
  await a.route('**/rpc/register_device', async (route) => { await new Promise((ok) => setTimeout(ok, 1500)); await route.continue() })
  const signedUp = a.waitForResponse('**/rpc/register_device')
  await Promise.all([a.waitForRequest('**/rpc/register_device'), a.goto('/settings')])
  await a.getByRole('button', { name: 'Sign out' }).click()
  await expect(a.getByRole('link', { name: 'Create your account' })).toBeVisible()
  await signedUp
  await expect(ana.call('rpc/test_nudge', {}), 'this device is forgotten').rejects.toThrow(/Turn notifications on first/)
  expect(await a.evaluate(() => sessionStorage.getItem('stub.subscription')), 'and the browser let go of its address').toBeNull()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

test('saying no is respected', async ({ browser }) => {
  const [ana, ben] = await Promise.all([single(browser, 'Ana', frames.phone), single(browser, 'Ben', frames.phone)])
  const [a, b] = [ana.page, ben.page]
  await Promise.all([pushy(a, 'denied'), pushy(b), ana.call('rpc/start_couple', {}), ben.call('rpc/start_couple', {})])
  await Promise.all([a.goto('/pair'), b.goto('/pair')])
  // Ana tells the browser no, Ben says not now. Neither is asked again.
  await a.getByRole('region', { name: 'Notifications' }).getByRole('button', { name: 'Turn on' }).click()
  await expect(a.getByText('Notifications stay off.')).toBeVisible()
  await b.getByRole('region', { name: 'Notifications' }).getByRole('button', { name: 'Not now' }).click()
  for (const p of [a, b]) {
    await p.reload()
    await expect(p.getByRole('button', { name: 'Copy link' })).toBeEnabled()
    await expect(p.getByRole('region', { name: 'Notifications' })).toHaveCount(0)
  }
  await a.goto('/settings/notifications')
  await expect(a.getByText('Your browser is blocking notifications for Yearn.')).toBeVisible()
  await expect(a.getByRole('button', { name: 'Turn on notifications' })).toHaveCount(0)
  await b.goto('/settings/notifications')
  await expect(b.getByRole('button', { name: 'Turn on notifications' })).toBeVisible()
  await leave(ana, ben)
})
