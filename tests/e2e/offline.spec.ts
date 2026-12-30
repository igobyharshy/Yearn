import { expect, test } from '@playwright/test'
import { answer, deleteAccount, frames, newPerson, pair } from './people'

test('an answer written offline is kept, then sent once', async ({ browser }) => {
  const ana = await newPerson(browser, { ...frames.tablet, reducedMotion: 'reduce' })
  const ben = await newPerson(browser, { ...frames.phone, reducedMotion: 'reduce' })
  await pair(ana, ben)

  await ana.context().setOffline(true)
  await answer(ana, 'Written on a train with no signal.')
  await expect(ana.getByRole('region', { name: 'Your answer' })).toContainText('Written on a train with no signal.')
  await expect(ana.getByText(/Saved on this device/), 'the app says so instead of pretending it was sent').toBeVisible()
  await expect(ben.getByText('Ana has answered')).toHaveCount(0)

  await ana.context().setOffline(false)
  await expect(ben.getByText('Ana has answered. Answer to open it.')).toBeVisible({ timeout: 30_000 })
  await answer(ben, 'Here.')
  await expect(ben.getByText('Written on a train with no signal.')).toHaveCount(1)
  await Promise.all([deleteAccount(ana), deleteAccount(ben)])
})

test('a first load without a connection says so, then recovers', async ({ browser }) => {
  const ana = await newPerson(browser, frames.phone)
  const ben = await newPerson(browser, frames.desktop)
  await pair(ana, ben, { openToday: false })
  await ana.context().setOffline(true)
  await ana.getByRole('link', { name: /today's question/ }).click()
  await expect(ana.getByRole('alert').getByText('You are offline')).toBeVisible()
  await ana.context().setOffline(false)
  await expect(ana.getByLabel('Your answer')).toBeVisible({ timeout: 20_000 })
  await Promise.all([deleteAccount(ana), deleteAccount(ben)])
})
