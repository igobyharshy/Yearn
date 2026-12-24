import { expect, test } from 'vitest'
import { isPlace } from './nudges'

test('a nudge can only lead to a place inside the app', () => {
  for (const path of ['/today', '/talk/0b7c', '/']) expect(isPlace(path)).toBe(true)
  for (const path of ['//elsewhere.example', '/\\elsewhere.example', 'https://elsewhere.example', 'javascript:alert(1)', '', undefined, 4]) expect(isPlace(path)).toBe(false)
})
