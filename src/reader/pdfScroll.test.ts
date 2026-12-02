import { describe, expect, it } from 'vitest'
import { offsetChanged, pageOffset, scrollTopFor } from './pdfScroll'

describe('pageOffset', () => {
  it('measures how far the viewport top is into the page', () => {
    expect(pageOffset({ scrollTop: 316, pageTop: 16, pageHeight: 1200 })).toBe(0.25)
  })

  it('is 0 above the page and 1 below it', () => {
    expect(pageOffset({ scrollTop: 0, pageTop: 16, pageHeight: 1200 })).toBe(0)
    expect(pageOffset({ scrollTop: 5000, pageTop: 16, pageHeight: 1200 })).toBe(1)
  })

  it('rounds to 4 decimals', () => {
    expect(pageOffset({ scrollTop: 100, pageTop: 0, pageHeight: 3000 })).toBe(0.0333)
  })

  it('is 0 for a page without height', () => {
    expect(pageOffset({ scrollTop: 100, pageTop: 0, pageHeight: 0 })).toBe(0)
  })
})

describe('scrollTopFor', () => {
  it('turns an offset back into a scroll position', () => {
    expect(scrollTopFor({ offset: 0.25, pageTop: 16, pageHeight: 1200 })).toBe(316)
  })
})

describe('offsetChanged', () => {
  it('reports only changes of at least one percent', () => {
    expect(offsetChanged(0.2, 0.205)).toBe(false)
    expect(offsetChanged(0.2, 0.21)).toBe(true)
    expect(offsetChanged(0.5, 0.4)).toBe(true)
  })
})
