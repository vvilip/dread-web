import { describe, expect, it } from 'vitest'
import { describeLocation, parsePdfLocator, parsePdfPosition, pdfLocator } from './locator'

describe('pdf locator', () => {
  it('formats a 1-based page', () => {
    expect(pdfLocator(12)).toBe('page:12')
  })

  it('parses a page locator', () => {
    expect(parsePdfLocator('page:42')).toBe(42)
  })

  it.each(['', 'page:', 'page:0', 'page:-3', 'page:abc', 'epubcfi(/6/4!/4/2)', 'page:1.5'])(
    'rejects %s',
    (value) => {
      expect(parsePdfLocator(value)).toBeNull()
    },
  )
})

describe('pdf locator with an offset inside the page', () => {
  it('formats the offset with 4 decimals', () => {
    expect(pdfLocator(12, 0.375)).toBe('page:12@0.3750')
    expect(pdfLocator(12, 0.123456)).toBe('page:12@0.1235')
  })

  it('omits a zero offset', () => {
    expect(pdfLocator(12, 0)).toBe('page:12')
  })

  it('clamps the offset', () => {
    expect(pdfLocator(3, 1.4)).toBe('page:3@1.0000')
    expect(pdfLocator(3, -0.2)).toBe('page:3')
  })

  it('parses page and offset', () => {
    expect(parsePdfPosition('page:12@0.3750')).toEqual({ page: 12, offset: 0.375 })
    expect(parsePdfPosition('page:7')).toEqual({ page: 7, offset: 0 })
    expect(parsePdfPosition('page:7@1')).toEqual({ page: 7, offset: 1 })
  })

  it('still reads the page of an offset locator', () => {
    expect(parsePdfLocator('page:12@0.3750')).toBe(12)
  })

  it.each(['page:12@', 'page:12@1.5', 'page:12@-0.1', 'page:12@abc', 'page:12@0.5x'])(
    'rejects %s',
    (value) => {
      expect(parsePdfPosition(value)).toBeNull()
    },
  )
})

describe('describeLocation', () => {
  it('names only the page when an offset is present', () => {
    expect(describeLocation({ locator: 'page:42@0.5', percentage: 0.3 })).toBe('page 42')
  })

  it('names the page for pdf progress', () => {
    expect(describeLocation({ locator: 'page:42', percentage: 0.3 })).toBe('page 42')
  })

  it('falls back to percent for epub progress', () => {
    expect(describeLocation({ locator: 'epubcfi(/6/4!/4/2)', percentage: 0.375 })).toBe('38%')
  })
})
