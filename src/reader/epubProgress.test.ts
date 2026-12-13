import { describe, expect, it } from 'vitest'
import { estimatedPercentage, sectionAt } from './epubProgress'

describe('estimatedPercentage', () => {
  it('places the position by chapter and page within the chapter', () => {
    expect(estimatedPercentage({ section: 50, sections: 100, page: 3, pages: 5 })).toBe(0.504)
  })

  it('starts at 0 on the first page of the first chapter', () => {
    expect(estimatedPercentage({ section: 0, sections: 100, page: 1, pages: 5 })).toBe(0)
  })

  it('stays below 1 on the last page and survives missing page counts', () => {
    expect(estimatedPercentage({ section: 99, sections: 100, page: 5, pages: 5 })).toBe(0.998)
    expect(estimatedPercentage({ section: 10, sections: 100, page: 0, pages: 0 })).toBe(0.1)
    expect(estimatedPercentage({ section: 3, sections: 0, page: 1, pages: 1 })).toBe(0)
  })
})

describe('sectionAt', () => {
  it('finds the chapter for a percentage', () => {
    expect(sectionAt(0.5, 100)).toBe(50)
    expect(sectionAt(0, 100)).toBe(0)
  })

  it('stays inside the book', () => {
    expect(sectionAt(1, 100)).toBe(99)
    expect(sectionAt(-0.2, 100)).toBe(0)
  })
})
