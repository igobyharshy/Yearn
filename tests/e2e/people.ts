import { type Browser, type BrowserContextOptions, expect, type Page } from '@playwright/test'

export const frames = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true },
  tablet: { viewport: { width: 834, height: 1112 }, hasTouch: true, isMobile: true },
} satisfies Record<string, BrowserContextOptions>

/** The last signed-in request each page made to the database, so the test can clean up as that person. */
const signedIn = new WeakMap<Page, { api: string; headers: Record<string, string> }>()

export async function newPerson(browser: Browser, options: BrowserContextOptions): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage()
  page.on('request', (r) => {
    const { apikey, authorization } = r.headers()
    if (apikey && authorization && r.url().includes('/rest/v1/')) {
      signedIn.set(page, { api: r.url().split('/rest/v1/')[0]!, headers: { apikey, authorization } })
    }
  })
  return page
}

const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

/** Fills in the sign-up form that is on screen, then keeps the fruit it suggests. */
async function signUp(page: Page, name: string) {
  await page.getByLabel('Your first name').fill(name)
  await page.getByLabel('Email').fill(`e2e-${name.toLowerCase()}-${unique()}@example.com`)
  await page.getByRole('textbox', { name: 'Password' }).fill('a long password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Pick your fruit')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
}

const keepTopics = async (page: Page) => {
  await expect(page.getByText('Money')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
}

/** Ana starts a space, Ben joins with the link. Both end on Today, unless `openToday` is off. */
export async function pair(ana: Page, ben: Page, { openToday = true } = {}) {
  await ana.goto('/')
  await ana.getByRole('link', { name: 'Create your account' }).click()
  await signUp(ana, 'Ana')
  await ana.getByText('Married').click()
  await ana.getByText('Together', { exact: true }).click()
  await ana.getByRole('button', { name: 'Continue' }).click()
  await keepTopics(ana)
  const code = ana.getByText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/).first()
  await expect(code).toBeVisible()

  await ben.goto(`/join/${(await code.innerText()).replace(' ', '')}`)
  await expect(ben.getByText('wants to share')).toBeVisible()
  await ben.getByRole('link', { name: 'Create your account' }).click()
  await signUp(ben, 'Ben')
  await keepTopics(ben)
  await ben.getByRole('button', { name: 'Pair with Ana' }).click()

  await expect(ben.getByText('Ben and Ana')).toBeVisible()
  await expect(ana.getByText('Ana and Ben'), 'the inviter sees the partner arrive without reloading').toBeVisible()
  if (!openToday) return
  for (const page of [ana, ben]) {
    await page.getByRole('link', { name: /today's question/ }).click()
    await expect(page.getByLabel('Your answer')).toBeVisible()
  }
}

/** The question in the exchange on screen. Other cards on the page have headings too, and may load before it. */
export const question = (page: Page) => page.getByRole('article').getByRole('heading', { level: 2 }).first()

export const answer = async (page: Page, text: string) => {
  await page.getByLabel('Your answer').fill(text)
  await page.getByRole('button', { name: 'Send answer' }).click()
}

/** Removes the test account, so a run against a real site leaves nothing behind. */
export async function deleteAccount(page: Page) {
  const { api, headers } = signedIn.get(page)!
  const status = await page.evaluate(
    async ({ api, headers }) =>
      (await fetch(`${api}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}' })).status,
    { api, headers },
  )
  expect(status).toBeLessThan(300)
}
