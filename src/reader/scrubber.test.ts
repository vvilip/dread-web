import { describe, expect, it } from 'vitest'
import { positionLabel, seekTarget } from './scrubber'

describe('positionLabel', () => {
  it('shows page, total and percent for PDFs', () => {
    expect(
      positionLabel({ locator: 'page:12', percentage: 0.024, page: 12, totalPages: 501 }),
    ).toBe('Page 12 of 501 · 2%')
  })

  it('shows pages for EPUBs once they are counted', () => {
    expect(
      positionLabel({ locator: 'epubcfi(/6/4)', percentage: 0.132, page: 42, totalPages: 318 }),
    ).toBe('Page 42 of 318 · 13%')
  })

  it('falls back to percent while EPUB pages are still being counted', () => {
    expect(positionLabel({ locator: 'epubcfi(/6/4)', percentage: 0.132 })).toBe('13%')
  })
})

describe('seekTarget', () => {
  it('jumps to a PDF page directly', () => {
    expect(seekTarget({ locator: 'page:3', percentage: 0.1, page: 3, totalPages: 30 }, 17)).toEqual(
      {
        locator: 'page:17',
      },
    )
  })

  it('maps an EPUB page to a percentage', () => {
    expect(
      seekTarget({ locator: 'epubcfi(/6/4)', percentage: 0.1, page: 2, totalPages: 101 }, 51),
    ).toEqual({ percentage: 0.5 })
  })

  it('treats the raw value as permille without pages', () => {
    expect(seekTarget({ locator: 'epubcfi(/6/4)', percentage: 0.1 }, 250)).toEqual({
      percentage: 0.25,
    })
  })
})
