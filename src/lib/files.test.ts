import { describe, expect, it } from 'vitest'
import { isBookFile, titleFromFilename } from './files'

describe('isBookFile', () => {
  it('accepts pdf and epub by name or type', () => {
    expect(isBookFile(new File([], 'a.PDF'))).toBe(true)
    expect(isBookFile(new File([], 'b.epub'))).toBe(true)
    expect(isBookFile(new File([], 'blob', { type: 'application/pdf' }))).toBe(true)
  })

  it('rejects anything else', () => {
    expect(isBookFile(new File([], 'notes.txt', { type: 'text/plain' }))).toBe(false)
  })
})

describe('titleFromFilename', () => {
  it('drops the extension and underscores', () => {
    expect(titleFromFilename('snow_crash.pdf')).toBe('snow crash')
  })
})
