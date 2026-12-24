import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearOutbox, enqueue, flush, getJobs, keepOnly, onSent, registerSender, retry } from './outbox'
import { YearnError } from './supabase'

const base = { userId: 'me', coupleId: 'us' }

describe('outbox', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clearOutbox()
  })

  it('keeps an answer through a lost connection and sends it later with its original time', async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(null)
    registerSender('answer', send)
    const job = enqueue({ ...base, id: '1', kind: 'answer', payload: { body: 'hi' } })
    await flush()
    expect(JSON.parse(localStorage.getItem('yearn.outbox')!)).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(send).toHaveBeenCalledTimes(2)
    expect(send.mock.calls[1]![0].createdAt).toBe(job.createdAt)
    expect(getJobs()).toEqual([])
  })

  it('sends in order and waits behind a job that cannot get through', async () => {
    const seen: string[] = []
    let online = false
    registerSender('step', async (j) => {
      if (!online) throw new TypeError('Failed to fetch')
      seen.push(j.id)
    })
    enqueue({ ...base, id: 'answer', kind: 'step', payload: null })
    enqueue({ ...base, id: 'message', kind: 'step', payload: null })
    await flush()
    online = true
    await vi.advanceTimersByTimeAsync(5000)
    expect(seen).toEqual(['answer', 'message'])
  })

  it('stops on a refusal, says why, and lets the person try again', async () => {
    const send = vi.fn().mockRejectedValueOnce(new YearnError('This one is locked in.', 'locked_in')).mockResolvedValue(null)
    registerSender('refused', send)
    enqueue({ ...base, id: 'x', kind: 'refused', payload: null })
    await flush()
    expect(getJobs()[0]?.error).toBe('This one is locked in.')
    retry('x')
    await flush()
    expect(getJobs()).toEqual([])
  })

  it('does not lose an edit made while the first version is being sent', async () => {
    let release!: () => void
    const sent: unknown[] = []
    registerSender('edit', async (j) => {
      if (j.payload === 'one') await new Promise<void>((r) => (release = r))
      sent.push(j.payload)
    })
    enqueue({ ...base, id: 'same', kind: 'edit', payload: 'one', createdAt: '2026-01-01T00:00:00Z' })
    enqueue({ ...base, id: 'same', kind: 'edit', payload: 'two', createdAt: '2026-01-01T00:00:01Z' })
    release()
    await flush()
    expect(sent).toEqual(['one', 'two'])
  })

  it('announces what was sent, and drops work from a couple that ended', async () => {
    const heard = vi.fn()
    onSent(heard)
    registerSender('ok', async () => null)
    enqueue({ ...base, id: 'a', kind: 'ok', payload: null })
    await flush()
    expect(heard).toHaveBeenCalledOnce()
    enqueue({ ...base, id: 'b', kind: 'nobody-sends-this', payload: null })
    keepOnly('me', 'someone-new')
    expect(getJobs()).toEqual([])
  })
})
