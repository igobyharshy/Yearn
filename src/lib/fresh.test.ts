import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stayFresh } from './fresh'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

function page(saving = () => false) {
  let tell: (s: unknown) => void = () => {}
  const reload = vi.fn()
  const state = (pathname: string, navigation = 'idle') => ({ location: { pathname }, navigation: { state: navigation } })
  const router = { state: state('/today'), subscribe: (f: typeof tell) => { tell = f; return () => {} } }
  const newVersion = stayFresh({ router: router as never, reload, saving })
  return { reload, newVersion, go: (to: string, navigation?: string) => tell(state(to, navigation)) }
}

test('a page nobody has touched moves to the new version at once, and only once', () => {
  const p = page()
  p.newVersion()
  p.newVersion()
  expect(p.reload).toHaveBeenCalledTimes(1)
})

test('words being written stay until the person goes to another screen', () => {
  const p = page()
  dispatchEvent(new Event('input'))
  p.newVersion()
  p.go('/today')
  p.go('/talk', 'loading')
  expect(p.reload).not.toHaveBeenCalled()
  p.go('/talk')
  expect(p.reload).toHaveBeenCalledTimes(1)
})

test('it waits for what is still being saved', () => {
  let saving = true
  const p = page(() => saving)
  p.newVersion()
  vi.advanceTimersByTime(2000)
  expect(p.reload).not.toHaveBeenCalled()
  saving = false
  vi.advanceTimersByTime(600)
  expect(p.reload).toHaveBeenCalledTimes(1)
})

test('no new version, no reload', () => {
  const p = page()
  p.go('/talk')
  expect(p.reload).not.toHaveBeenCalled()
})
