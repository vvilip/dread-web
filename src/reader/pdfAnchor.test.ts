import { describe, expect, it } from 'vitest'
import { formatPdfAnchor, offsetOf, parsePdfAnchor, pointAt, trimSpan } from './pdfAnchor'

describe('pdf anchor', () => {
  it('formats and parses the shared anchor format', () => {
    expect(formatPdfAnchor({ page: 12, start: 3, end: 40 })).toBe('pdf:12:3-40')
    expect(parsePdfAnchor('pdf:12:3-40')).toEqual({ page: 12, start: 3, end: 40 })
  })

  it('rejects anchors that are not pdf anchors or have an empty span', () => {
    expect(parsePdfAnchor('epubcfi(/6/14!/4/2,/1:0,/1:24)')).toBeNull()
    expect(parsePdfAnchor('page:3')).toBeNull()
    expect(parsePdfAnchor('pdf:0:1-2')).toBeNull()
    expect(parsePdfAnchor('pdf:3:5-5')).toBeNull()
    expect(parsePdfAnchor('pdf:3:9-2')).toBeNull()
    expect(parsePdfAnchor('pdf:3:a-2')).toBeNull()
  })
})

describe('text offsets', () => {
  const lengths = [5, 0, 3, 4]

  it('maps a node position to a layer offset', () => {
    expect(offsetOf(lengths, { node: 0, offset: 0 })).toBe(0)
    expect(offsetOf(lengths, { node: 0, offset: 5 })).toBe(5)
    expect(offsetOf(lengths, { node: 2, offset: 1 })).toBe(6)
    expect(offsetOf(lengths, { node: 3, offset: 4 })).toBe(12)
  })

  it('clamps node offsets to the node length', () => {
    expect(offsetOf(lengths, { node: 2, offset: 99 })).toBe(8)
  })

  it('maps a start offset into the node that holds the next character', () => {
    expect(pointAt(lengths, 0, 'start')).toEqual({ node: 0, offset: 0 })
    expect(pointAt(lengths, 5, 'start')).toEqual({ node: 2, offset: 0 })
    expect(pointAt(lengths, 7, 'start')).toEqual({ node: 2, offset: 2 })
  })

  it('maps an end offset into the node that holds the previous character', () => {
    expect(pointAt(lengths, 5, 'end')).toEqual({ node: 0, offset: 5 })
    expect(pointAt(lengths, 8, 'end')).toEqual({ node: 2, offset: 3 })
    expect(pointAt(lengths, 12, 'end')).toEqual({ node: 3, offset: 4 })
  })

  it('returns null for offsets outside the text', () => {
    expect(pointAt(lengths, 13, 'end')).toBeNull()
    expect(pointAt(lengths, 12, 'start')).toBeNull()
    expect(pointAt(lengths, -1, 'start')).toBeNull()
    expect(pointAt([], 0, 'start')).toBeNull()
  })

  it('round-trips offsets through node positions', () => {
    for (let offset = 0; offset < 12; offset += 1) {
      const point = pointAt(lengths, offset, 'start')
      expect(point && offsetOf(lengths, point)).toBe(offset)
    }
  })

  it('trims surrounding whitespace off a span', () => {
    expect(trimSpan('  Fear is  ', 0, 11)).toEqual({ start: 2, end: 9 })
    expect(trimSpan('ab cd ef', 2, 6)).toEqual({ start: 3, end: 5 })
    expect(trimSpan('a    b', 1, 5)).toBeNull()
  })
})
