import { expect, it } from 'vitest'
import { agree, overlap, pickedIds, pickLabels, toggle, toPicked } from './picks'

const care = { kind: 'choice' as const, options: [{ id: 'a', label: 'Tea' }, { id: 'b', label: 'Quiet' }, { id: 'c', label: 'Company' }] }
const sea = { kind: 'this_or_that' as const, options: [{ id: 'a', label: 'Sea' }, { id: 'b', label: 'Hills' }] }
const who = { kind: 'most_likely' as const, options: [] }
const names = { author: 'Ben', other: 'Ana' }

it('saves several picks in the order of the question, and reads them back', () => {
  const saved = toPicked(care, ['c', 'a'])
  expect(saved).toEqual({ choice: 'both', choices: ['a', 'c'] })
  expect(pickedIds(care, saved)).toEqual(['a', 'c'])
  expect(pickLabels(care, saved, names)).toEqual(['Tea', 'Company'])
})

it('saves one pick, or none of them, as before', () => {
  expect(toPicked(care, ['b'])).toEqual({ choice: 'b', choices: null })
  expect(toPicked(care, ['neither'])).toEqual({ choice: 'neither', choices: null })
  expect(pickLabels(care, { choice: 'neither' }, names)).toEqual(['None of these'])
  expect(toPicked(care, [])).toEqual({ choice: null, choices: null })
})

it('keeps "none of these" apart from the rest', () => {
  expect(toggle(['a', 'b'], 'neither')).toEqual(['neither'])
  expect(toggle(['neither'], 'a')).toEqual(['a'])
  expect(toggle(['a', 'b'], 'a')).toEqual(['b'])
})

it('says what it can about an answer from before the picks were kept', () => {
  expect(pickLabels(care, { choice: 'both' }, names)).toEqual(['More than one of these'])
  expect(pickedIds(care, { choice: 'both' })).toEqual([])
  expect(agree('choice', { choice: 'both' }, { choice: 'both' })).toBe(false)
})

it('leaves one-or-the-other questions alone', () => {
  expect(pickLabels(sea, { choice: 'both' }, names)).toEqual(['Both'])
  expect(agree('this_or_that', { choice: 'both' }, { choice: 'both' })).toBe(true)
  expect(pickLabels(who, { choice: 'me' }, names)).toEqual(['Ben'])
  expect(agree('most_likely', { choice: 'me' }, { choice: 'you' })).toBe(true)
  expect(agree('most_likely', { choice: 'me' }, { choice: 'me' })).toBe(false)
})

it('compares several picks as a set', () => {
  expect(agree('choice', { choice: 'both', choices: ['a', 'c'] }, { choice: 'both', choices: ['c', 'a'] })).toBe(true)
  expect(agree('choice', { choice: 'both', choices: ['a', 'c'] }, { choice: 'both', choices: ['a', 'b'] })).toBe(false)
  expect(agree('choice', { choice: 'both', choices: ['a', 'c'] }, { choice: 'a' })).toBe(false)
  expect(overlap('choice', { choice: 'both', choices: ['a', 'c'] }, { choice: 'a' })).toBe(true)
  expect(overlap('choice', { choice: 'both', choices: ['a', 'c'] }, { choice: 'b' })).toBe(false)
})
