import { beforeEach, expect, it } from 'vitest'
import { QueryObserver } from '@tanstack/react-query'
import { forgetEverything, keepOnlyCouple, queryClient, refresh } from './query'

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

it('keeps how the device looks when someone signs out, and nothing they wrote', () => {
  for (const key of ['yearn.theme', 'yearn.style', 'yearn.accent', 'yearn.petSounds', 'yearn.draft.help']) localStorage.setItem(key, 'x')
  forgetEverything()
  expect(Object.keys(localStorage).sort()).toEqual(['yearn.accent', 'yearn.petSounds', 'yearn.style', 'yearn.theme'])
})

it('uses every fetch, however fast the changes come, and fetches once more after the last', async () => {
  const answers: ((v: number) => void)[] = []
  const observer = new QueryObserver<number>(queryClient, { queryKey: ['talk', 'ours', 'x'], queryFn: () => new Promise<number>((r) => answers.push(r)), initialData: 0, staleTime: Infinity })
  const stop = observer.subscribe(() => undefined)
  const tick = () => new Promise((r) => setTimeout(r, 5))
  for (let i = 0; i < 5; i++) refresh('talk')
  await tick()
  expect(answers).toHaveLength(1)
  answers[0]!(1)
  await tick()
  expect(observer.getCurrentResult().data).toBe(1)
  expect(answers).toHaveLength(2)
  answers[1]!(2)
  await tick()
  expect(observer.getCurrentResult().data).toBe(2)
  expect(answers).toHaveLength(2)
  stop()
})
