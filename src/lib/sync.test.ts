import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aProgress } from '../test/fixtures'
import { ApiError } from './api'
import { ProgressSync, type SendResult } from './sync'
import type { Progress } from './types'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

function saved(_: string, progress: Progress): Promise<SendResult> {
  return Promise.resolve({ kind: 'saved', progress })
}

describe('ProgressSync', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('debounces reports and sends only the latest position', async () => {
    const send = vi.fn(saved)
    const sync = new ProgressSync({ send, storage: memoryStorage(), debounceMs: 1500 })
    sync.report('b1', aProgress({ locator: 'page:1' }))
    await vi.advanceTimersByTimeAsync(1000)
    sync.report('b1', aProgress({ locator: 'page:2' }))
    await vi.advanceTimersByTimeAsync(1000)
    expect(send).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(600)
    expect(send).toHaveBeenCalledOnce()
    expect(send.mock.calls[0]?.[1].locator).toBe('page:2')
    expect(sync.pending()).toEqual({})
  })

  it('keeps the jump flag when later reports replace a jump', async () => {
    const send = vi.fn(saved)
    const sync = new ProgressSync({ send, storage: memoryStorage(), debounceMs: 1500 })
    sync.report('b1', aProgress({ locator: 'page:100', jumped: true }))
    sync.report('b1', aProgress({ locator: 'page:101' }))
    await sync.flush()
    expect(send.mock.calls[0]?.[1]).toMatchObject({ locator: 'page:101', jumped: true })
  })

  it('keeps one entry per book', async () => {
    const send = vi.fn(saved)
    const sync = new ProgressSync({ send, storage: memoryStorage() })
    sync.report('a', aProgress({ locator: 'page:1' }))
    sync.report('b', aProgress({ locator: 'page:9' }))
    await sync.flush()
    expect(send.mock.calls.map((c) => c[0]).sort()).toEqual(['a', 'b'])
  })

  it('persists unsent positions and retries them after a network failure', async () => {
    const storage = memoryStorage()
    const failing = new ProgressSync({
      send: () => Promise.reject(new TypeError('Failed to fetch')),
      storage,
    })
    failing.report('b1', aProgress({ locator: 'page:7' }))
    await failing.flush()
    expect(failing.pending().b1?.locator).toBe('page:7')

    const send = vi.fn(saved)
    const revived = new ProgressSync({ send, storage })
    await revived.flush()
    expect(send).toHaveBeenCalledWith('b1', expect.objectContaining({ locator: 'page:7' }))
    expect(revived.pending()).toEqual({})
  })

  it('keeps the entry on server errors', async () => {
    const sync = new ProgressSync({
      send: () => Promise.reject(new ApiError(503, 'down')),
      storage: memoryStorage(),
    })
    sync.report('b1', aProgress())
    await sync.flush()
    expect(sync.pending().b1).toBeDefined()
  })

  it('drops the entry when the book is gone', async () => {
    const sync = new ProgressSync({
      send: () => Promise.reject(new ApiError(404, 'not found')),
      storage: memoryStorage(),
    })
    sync.report('b1', aProgress())
    await sync.flush()
    expect(sync.pending()).toEqual({})
  })

  it('hands a newer server position to onConflict', async () => {
    const newer = aProgress({ locator: 'page:42', device: 'iPhone' })
    const onConflict = vi.fn()
    const sync = new ProgressSync({
      send: () => Promise.resolve({ kind: 'conflict', progress: newer }),
      storage: memoryStorage(),
      onConflict,
    })
    sync.report('b1', aProgress())
    await sync.flush()
    expect(onConflict).toHaveBeenCalledWith('b1', newer)
    expect(sync.pending()).toEqual({})
  })

  it('uses a conflict handler attached after construction', async () => {
    const newer = aProgress({ locator: 'page:9' })
    const sync = new ProgressSync({
      send: () => Promise.resolve({ kind: 'conflict', progress: newer }),
      storage: memoryStorage(),
    })
    const handler = vi.fn()
    sync.setConflictHandler(handler)
    sync.report('b1', aProgress())
    await sync.flush()
    expect(handler).toHaveBeenCalledWith('b1', newer)
  })

  it('does not lose a report made while a send is in flight', async () => {
    let release: () => void = () => undefined
    const send = vi.fn(
      (_: string, progress: Progress) =>
        new Promise<SendResult>((resolve) => {
          release = () => resolve({ kind: 'saved', progress })
        }),
    )
    const sync = new ProgressSync({ send, storage: memoryStorage() })
    sync.report('b1', aProgress({ locator: 'page:1' }))
    const inFlight = sync.flush()
    sync.report('b1', aProgress({ locator: 'page:2' }))
    release()
    await inFlight
    expect(sync.pending().b1?.locator).toBe('page:2')
  })

  it('cancels the debounce timer on dispose', async () => {
    const send = vi.fn(saved)
    const sync = new ProgressSync({ send, storage: memoryStorage() })
    sync.report('b1', aProgress())
    sync.dispose()
    await vi.advanceTimersByTimeAsync(5000)
    expect(send).not.toHaveBeenCalled()
  })
})
