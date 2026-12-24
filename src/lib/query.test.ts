import { beforeEach, expect, it } from 'vitest'
import { keepOnlyCouple, queryClient } from './query'

beforeEach(() => localStorage.clear())

it('forgets half-written words when the couple changes, and only then', () => {
  keepOnlyCouple('ana-and-ben')
  localStorage.setItem('yearn.draft.checkin.2026-12-21', 'about Ben')
  localStorage.setItem('yearn.draft.help', 'my question to Yearn')
  keepOnlyCouple('ana-and-ben')
  expect(localStorage.getItem('yearn.draft.checkin.2026-12-21')).toBe('about Ben')
  keepOnlyCouple(null)
  expect(localStorage.getItem('yearn.draft.checkin.2026-12-21')).toBeNull()
  expect(localStorage.getItem('yearn.draft.help')).toBe('my question to Yearn')
})

it('drops what it knows about another couple', () => {
  queryClient.setQueryData(['talk', 'ana-and-ben', 'inbox'], ['theirs'])
  queryClient.setQueryData(['talk', 'ana-and-cy', 'inbox'], ['ours'])
  keepOnlyCouple('ana-and-cy')
  expect(queryClient.getQueryData(['talk', 'ana-and-ben', 'inbox'])).toBeUndefined()
  expect(queryClient.getQueryData(['talk', 'ana-and-cy', 'inbox'])).toEqual(['ours'])
})
