import { describe, expect, it } from 'vitest'
import { arrowScroll, readerKey } from './keys'

describe('readerKey', () => {
  it('turns pages with the side arrows, page keys and space', () => {
    expect(readerKey({ key: 'ArrowRight', shiftKey: false })).toBe('next')
    expect(readerKey({ key: 'PageDown', shiftKey: false })).toBe('next')
    expect(readerKey({ key: ' ', shiftKey: false })).toBe('next')
    expect(readerKey({ key: 'ArrowLeft', shiftKey: false })).toBe('prev')
    expect(readerKey({ key: 'PageUp', shiftKey: false })).toBe('prev')
    expect(readerKey({ key: ' ', shiftKey: true })).toBe('prev')
  })

  it('scrolls with the up and down arrows', () => {
    expect(readerKey({ key: 'ArrowDown', shiftKey: false })).toBe('down')
    expect(readerKey({ key: 'ArrowUp', shiftKey: false })).toBe('up')
  })

  it('jumps to the ends with Home and End', () => {
    expect(readerKey({ key: 'Home', shiftKey: false })).toBe('first')
    expect(readerKey({ key: 'End', shiftKey: false })).toBe('last')
  })

  it('ignores other keys', () => {
    expect(readerKey({ key: 'a', shiftKey: false })).toBeNull()
  })
})

describe('arrowScroll', () => {
  const view = { clientHeight: 800, scrollHeight: 3000 }

  it('scrolls down and up by a slice of the viewport', () => {
    expect(arrowScroll({ ...view, scrollTop: 400, direction: 1 })).toEqual({ top: 520 })
    expect(arrowScroll({ ...view, scrollTop: 400, direction: -1 })).toEqual({ top: 280 })
  })

  it('stops at the edges of the page', () => {
    expect(arrowScroll({ ...view, scrollTop: 2150, direction: 1 })).toEqual({ top: 2200 })
    expect(arrowScroll({ ...view, scrollTop: 50, direction: -1 })).toEqual({ top: 0 })
  })

  it('turns the page once the edge is reached', () => {
    expect(arrowScroll({ ...view, scrollTop: 2200, direction: 1 })).toEqual({ page: 1 })
    expect(arrowScroll({ ...view, scrollTop: 0, direction: -1 })).toEqual({ page: -1 })
  })

  it('turns the page right away when it fits the viewport', () => {
    const fits = { clientHeight: 800, scrollHeight: 800, scrollTop: 0 }
    expect(arrowScroll({ ...fits, direction: 1 })).toEqual({ page: 1 })
    expect(arrowScroll({ ...fits, direction: -1 })).toEqual({ page: -1 })
  })
})
