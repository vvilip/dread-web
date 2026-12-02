import { describe, expect, it } from 'vitest'
import { pageFromPercentage, pdfLocation } from './pdfProgress'

describe('pdfLocation', () => {
  it('maps a page to locator and fraction read', () => {
    expect(pdfLocation(1, 100)).toEqual({
      locator: 'page:1',
      percentage: 0.01,
      page: 1,
      totalPages: 100,
    })
    expect(pdfLocation(100, 100).percentage).toBe(1)
  })

  it('clamps out-of-range pages', () => {
    expect(pdfLocation(0, 10).page).toBe(1)
    expect(pdfLocation(99, 10).page).toBe(10)
  })
})

describe('pdfLocation with an offset', () => {
  it('keeps the offset inside the page in the locator', () => {
    expect(pdfLocation(5, 100, 0.5)).toMatchObject({ locator: 'page:5@0.5000', page: 5 })
  })
})

describe('pageFromPercentage', () => {
  it('finds the page for a fraction', () => {
    expect(pageFromPercentage(0.5, 10)).toBe(5)
    expect(pageFromPercentage(0, 10)).toBe(1)
    expect(pageFromPercentage(1, 10)).toBe(10)
  })
})
