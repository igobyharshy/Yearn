import { expect, test } from '@playwright/test'
import { answer, deleteAccount, frames, newPerson, pair } from './people'

test('two people pair, answer, talk and unpair', async ({ browser }) => {
  const ana = await newPerson(browser, frames.desktop)
  const ben = await newPerson(browser, frames.phone)
  const errors: string[] = []
  for (const page of [ana, ben]) {
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`) })
  }
  await pair(ana, ben)

  const question = ana.getByRole('heading', { level: 2 }).first()
  await expect(ben.getByRole('heading', { level: 2 }).first(), 'both get the same question').toHaveText(await question.innerText())

  await answer(ana, 'The walk home. You always point out the same cat.')
  await expect(ana.getByText('It opens for Ben')).toBeVisible()
  await expect(ben.getByText('Ana has answered. Answer to open it.')).toBeVisible()
  await expect(ben.getByText('The walk home'), 'an answer stays shut until you answer too').toHaveCount(0)

  await answer(ben, 'Breakfast, before anyone else is awake.')
  await expect(ben.getByText('The walk home')).toBeVisible()
  await expect(ana.getByText('Breakfast, before')).toBeVisible()

  await ana.getByPlaceholder('Message Ben').fill('That cat has a name now.')
  await ana.keyboard.press('Enter')
  await expect(ben.getByText('That cat has a name now.')).toBeVisible()

  await ana.keyboard.press('Alt+2')
  await ana.locator('a[href^="/talk/"]').first().click()
  await expect(ana.getByText('That cat has a name now.').last()).toBeVisible()

  await ana.goto('/settings/couple')
  await ana.getByRole('button', { name: 'Unpair from Ben' }).click()
  await ana.getByRole('dialog').or(ana.getByRole('alertdialog')).getByRole('button', { name: 'Unpair' }).click()
  await expect(ana.getByText('Bring your partner in')).toBeVisible()
  await expect(ben.getByText('Bring your partner in'), 'unpairing closes the space on both sides').toBeVisible()
  expect(errors).toEqual([])
  await Promise.all([deleteAccount(ana), deleteAccount(ben)])
})
