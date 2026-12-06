import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePdf } from './usePdf'

const getDocument = vi.hoisted(() => vi.fn())
vi.mock('../lib/pdf', () => ({ pdfjs: { getDocument } }))

function loadingTask() {
  let reject: (reason: Error) => void = () => undefined
  let resolve: (doc: unknown) => void = () => undefined
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  const destroy = vi.fn(() => {
    reject(new Error('Loading aborted'))
    return Promise.resolve()
  })
  return { promise, destroy, resolve }
}

describe('usePdf', () => {
  afterEach(() => vi.restoreAllMocks())

  it('provides the loaded document', async () => {
    // given
    const task = loadingTask()
    getDocument.mockReturnValue(task)
    const doc = { numPages: 3 }

    // when
    const { result } = renderHook(() => usePdf(new ArrayBuffer(4)))
    task.resolve(doc)

    // then
    await waitFor(() => expect(result.current).toBe(doc))
  })

  it('aborting the load on unmount does not leave an unhandled rejection', async () => {
    // given
    const task = loadingTask()
    getDocument.mockReturnValue(task)
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const { unmount } = renderHook(() => usePdf(new ArrayBuffer(4)))

    // when
    unmount()
    await new Promise((resolve) => setTimeout(resolve, 20))

    // then
    process.off('unhandledRejection', unhandled)
    expect(task.destroy).toHaveBeenCalled()
    expect(unhandled).not.toHaveBeenCalled()
  })
})
