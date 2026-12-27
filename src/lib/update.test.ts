import { expect, test } from 'vitest'
import { hasUpdates, type UpdateView, updateWords } from './update'

const view = (v: Partial<UpdateView>): UpdateView => ({ state: 'idle', version: '0.4.0', allowed: true, ...v })
const latest = { version: '0.5.0', size: 2_300_000 }

test('a browser has nothing to update', () => expect(hasUpdates).toBe(false))

test('says what is going on', () => {
  expect(updateWords(view({}))).toEqual(['Yearn 0.4.0', 'This is the newest version.'])
  expect(updateWords(view({ latest }))[0]).toBe('Yearn 0.5.0 is ready')
  expect(updateWords(view({ latest, state: 'checking' }))[0], 'looking again does not take the offer away').toBe('Yearn 0.5.0 is ready')
  expect(updateWords(view({ latest, state: 'downloading', done: 1_150_000 }))[1]).toMatch(/^1.2 of 2.3 MB$/)
  expect(updateWords(view({ latest, state: 'failed', problem: 'download' }))[0]).toBe('The download stopped')
  expect(updateWords(view({ state: 'failed', problem: 'check' }))[0]).toBe('Could not look for updates')
})
