import { expect, it } from 'vitest'
import { needs } from './needs'
import type { Task } from './plans'
import type { Repair } from './repair'
import type { Conversation } from './talk'

const base = { day: '2026-12-23', name: 'Sam', repairs: [], talks: [], tasks: [], checkin: null } // a Wednesday
const repair = (turn: Repair['turn']) => ({ id: turn, title: 'Dishes', status: 'writing', turn }) as Repair
const talk = (status: Conversation['status']) => ({ id: status, title: 'Q', href: '/talk/1', status, unread: 1 }) as Conversation

it('lists only what is mine to do, repairs first', () => {
  const list = needs({ ...base, repairs: [repair('them'), repair('me')], talks: [talk('waiting'), talk('your_turn'), talk('new'), talk('open')], tasks: [{ id: 't', title: 'Book', due_on: '2026-12-23' } as Task] })
  expect(list.map((n) => n.kind)).toEqual(['repair', 'talk', 'talk', 'task'])
  expect(list.at(-1)!.note).toBe('Due today')
})

it('says that a repair is waiting, never what it is about', () => {
  expect(needs({ ...base, repairs: [repair('me')] })).toMatchObject([{ title: 'Repair', note: 'Write your side', href: '/repair/me' }])
  expect(needs({ ...base, repairs: [repair('me'), { ...repair('me'), id: 'two' }] })).toMatchObject([{ title: 'Repair', note: '2 waiting for you', href: '/repair' }])
  expect(JSON.stringify(needs({ ...base, repairs: [repair('me')] }))).not.toContain('Dishes')
})

it('asks about the week from Friday, or as soon as your partner has', () => {
  const open = { mine: false, theirs: false }
  expect(needs({ ...base, checkin: open })).toEqual([])
  expect(needs({ ...base, day: '2026-12-25', checkin: open })).toHaveLength(1)
  expect(needs({ ...base, checkin: { mine: false, theirs: true } })[0]!.note).toBe('Sam has checked in')
  expect(needs({ ...base, day: '2026-12-25', checkin: { mine: true, theirs: true } })).toEqual([])
})
