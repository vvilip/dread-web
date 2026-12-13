import { describe, expect, it } from 'vitest'
import { settledPercentage } from './epubProgress'

describe('settledPercentage', () => {
  it('keeps the last known percentage while the book is still being paginated', () => {
    expect(settledPercentage({ locationsReady: false, percentage: 0, known: 0.54 })).toBe(0.54)
  })

  it('takes the reported percentage once the book is paginated', () => {
    expect(settledPercentage({ locationsReady: true, percentage: 0.55, known: 0.54 })).toBe(0.55)
  })
})
