import { expect, test } from 'vitest'
import { direction } from './direction'

test('opening something goes in, and leaving it goes back out', () => {
  expect(direction('/talk', '/talk/1')).toBe('in')
  expect(direction('/talk/1', '/talk')).toBe('out')
  expect(direction('/today', '/talk/1')).toBe('in')
  expect(direction('/settings', '/settings/look')).toBe('in')
  expect(direction('/settings/look', '/settings')).toBe('out')
})

test('sections and their views stand side by side', () => {
  expect(direction('/today', '/plans')).toBe('across')
  expect(direction('/us', '/us/wishes')).toBe('across')
  expect(direction('/plans/free', '/us')).toBe('across')
})

test('signing up moves forward, and back when you go back', () => {
  expect(direction('/welcome', '/sign-up')).toBe('in')
  expect(direction('/start/us', '/start/topics')).toBe('in')
  expect(direction('/sign-up', '/welcome')).toBe('out')
})
