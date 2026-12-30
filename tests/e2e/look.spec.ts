import { expect, type Page, test } from '@playwright/test'
import { frames } from './people'
import { couple, leave, single, watch } from './quick'

test.describe.configure({ mode: 'parallel' })
const calm = { reducedMotion: 'reduce' } as const

const pick = (page: Page, name: string) => page.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) })

test('a new fruit is saved, and your partner sees it', async ({ browser }) => {
  const [ana, ben] = await couple(browser, { ...frames.phone, ...calm }, { ...frames.desktop, ...calm })
  const errors = watch(ana, ben)
  await ben.page.goto('/settings/fruit')
  await expect(ben.page.getByText('Peach, happy. Only Ana can change it.')).toBeVisible()
  await ana.page.goto('/settings')
  await ana.page.getByRole('link', { name: /Your fruit/ }).click()
  await expect(ana.page.getByRole('button', { name: 'Save' })).toBeDisabled()
  await pick(ana.page, 'Lemon').click()
  await pick(ana.page, 'Cheeky').click()
  await ana.page.getByRole('radiogroup', { name: 'Colour' }).locator('label').nth(3).click()
  await ana.page.getByRole('button', { name: 'Save' }).click()
  await expect(ana.page.getByText('Saved.')).toBeVisible()
  await expect(ben.page.getByText('Lemon, cheeky. Only Ana can change it.'), 'it arrives without reloading').toBeVisible()
  await ana.page.reload()
  await expect(ana.page.getByRole('radio', { name: 'Lemon' })).toBeChecked()
  await expect(ana.page.getByRole('radio', { name: 'Blue', exact: true })).toBeChecked()
  expect(errors).toEqual([])
  await leave(ana, ben)
})

/** Every piece of text on the page that is too close to what is behind it. Gradients count at the end that reads worst. */
const unreadable = (page: Page) => page.evaluate(() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
  const rgba = (c: string) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255] }
  const over = (a: number[], b: number[]) => [0, 1, 2].map((i) => a[i]! * a[3]! + b[i]! * (1 - a[3]!)).concat(1)
  const light = (c: number[]) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! }
  const behind = (el: Element | null): number[][] => {
    if (!el) return [[255, 255, 255, 1]]
    const s = getComputedStyle(el)
    const stops = s.backgroundImage.replace(/url\("[^"]*"\)/g, '').match(/rgba?\([^)]*\)/g)
    if (stops) return stops.map(rgba)
    const c = rgba(s.backgroundColor)
    return c[3] === 1 ? [c] : behind(el.parentElement).map((b) => over(c, b))
  }
  const bad: string[] = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement!, text = walk.currentNode.textContent!.trim()
    if (!text || el.closest('[data-disabled], :disabled, .visually-hidden, [aria-hidden] svg') || !el.checkVisibility({ opacityProperty: true })) continue
    const ink = rgba(getComputedStyle(el).color)
    const worst = Math.min(...behind(el).map((b) => { const [x, y] = [light(over(ink, b)), light(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }))
    if (worst < 4.45) bad.push(`${text.slice(0, 40)}: ${worst.toFixed(2)}`)
  }
  return bad
})

for (const theme of ['light', 'dark'] as const) {
  test(`every word can be read in ${theme}, on a device set to the opposite`, async ({ browser }) => {
    test.setTimeout(120_000)
    const me = await single(browser, 'Ana', { ...frames.phone, ...calm, colorScheme: theme === 'light' ? 'dark' : 'light' })
    await me.call('rpc/start_couple', {})
    await me.call('rpc/adopt_pet', { p_id: crypto.randomUUID(), p_kind: 'cat', p_type: 'tabby', p_name: 'Miso', p_cost: 0 })
    await me.page.addInitScript((t) => localStorage.setItem('yearn.theme', t), theme)
    for (const path of ['/settings/fruit', '/settings', '/settings/look', '/today', '/explore', '/plans', '/us', '/us/pets', '/us/new-pet', '/us/pet-shop']) {
      await me.page.goto(path)
      await expect(me.page.getByRole('heading').first()).toBeVisible()
      expect(new URL(me.page.url()).pathname).toBe(path)
      await me.page.waitForLoadState('networkidle')
      for (const accent of ['pink', 'lavender', 'green', 'yellow', 'blue']) {
        await me.page.evaluate((a) => { document.documentElement.dataset.accent = a }, accent)
        await me.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) // colours start to fade
        await me.page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)))
        expect(await unreadable(me.page), `${accent} on ${path}`).toEqual([])
      }
    }
    await leave(me)
  })
}

for (const [name, frame] of Object.entries({ ...frames, small: { ...frames.phone, viewport: { width: 320, height: 640 } } })) {
  test(`the fruit editor lines up on a ${name} screen`, async ({ browser }) => {
    const me = await single(browser, 'Ana', { ...frame, ...calm })
    await me.call('rpc/start_couple', {})
    await me.page.goto('/settings/fruit')
    await expect(me.page.getByRole('radiogroup')).toHaveCount(3)
    const at = await me.page.evaluate(() => [...document.querySelectorAll('[role=radiogroup]')].map((g) => [...g.querySelectorAll('label')].map((l) => { const r = l.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) } })))
    for (const group of at) {
      expect(new Set(group.map((t) => t.y)).size, 'two rows').toBe(2)
      expect(group.map((t) => t.x), 'four columns, the same in every part').toEqual([...at[0]!.slice(0, 4), ...at[0]!.slice(0, 4)].map((t) => t.x))
      expect(Math.max(...group.map((t) => t.w)) - Math.min(...group.map((t) => t.w)), 'even widths').toBeLessThanOrEqual(1)
    }
    const off = await me.page.evaluate(() => { const hero = document.querySelector('main [data-tone=deep]:has(> svg)')!; const [a, b] = [hero, hero.firstElementChild!].map((e) => e.getBoundingClientRect()); return Math.abs(a!.x + a!.width / 2 - b!.x - b!.width / 2) })
    expect(off, 'the fruit is in the middle of its hearts').toBeLessThan(1)
    expect(await me.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await leave(me)
  })
}
