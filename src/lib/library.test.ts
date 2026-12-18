import { describe, expect, it } from 'vitest'
import {
  booksOnShelf,
  continueReading,
  defaultShelf,
  filterBooks,
  isFinished,
  progressSummary,
  shelfCounts,
  sortBooks,
  type BookSort,
} from './library'
import type { Book, Progress } from './types'

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: crypto.randomUUID(),
    title: 'Untitled',
    author: null,
    format: 'PDF',
    sizeBytes: 1,
    sha256: 'x',
    hasCover: false,
    status: 'PLANNED',
    finishedAt: null,
    rating: null,
    private: false,
    pageCount: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    progress: null,
    owner: null,
    ...overrides,
  }
}

function progress(percentage: number, updatedAt: string): Progress {
  return { locator: 'page:1', percentage, updatedAt, device: null }
}

describe('filterBooks', () => {
  const books = [
    book({ title: 'Dune', author: 'Frank Herbert' }),
    book({ title: 'Neuromancer', author: 'William Gibson' }),
    book({ title: 'Der Process', author: null }),
  ]

  it('returns everything for an empty query', () => {
    expect(filterBooks(books, '   ')).toHaveLength(3)
  })

  it('matches title case-insensitively', () => {
    expect(filterBooks(books, 'dUnE').map((b) => b.title)).toEqual(['Dune'])
  })

  it('matches author', () => {
    expect(filterBooks(books, 'gibson').map((b) => b.title)).toEqual(['Neuromancer'])
  })

  it('ignores diacritics', () => {
    expect(filterBooks([book({ title: 'Café Müller' })], 'cafe mull')).toHaveLength(1)
  })

  it('requires every term to match', () => {
    expect(filterBooks(books, 'frank neuromancer')).toHaveLength(0)
  })
})

describe('continueReading', () => {
  it('picks the most recently read unfinished book', () => {
    const older = book({ title: 'Older', progress: progress(0.2, '2026-03-01T00:00:00Z') })
    const newer = book({ title: 'Newer', progress: progress(0.5, '2026-04-01T00:00:00Z') })
    const done = book({ title: 'Done', progress: progress(1, '2026-05-01T00:00:00Z') })
    expect(continueReading([older, done, newer, book()])?.title).toBe('Newer')
  })

  it('returns undefined without any started book', () => {
    expect(continueReading([book(), book()])).toBeUndefined()
  })
})

describe('isFinished', () => {
  it('treats 99.5% and above as finished', () => {
    expect(isFinished(book({ progress: progress(0.995, '2026-01-01T00:00:00Z') }))).toBe(true)
    expect(isFinished(book({ progress: progress(0.9, '2026-01-01T00:00:00Z') }))).toBe(false)
    expect(isFinished(book())).toBe(false)
  })
})

describe('shelves', () => {
  const books = [
    book({ title: 'A', status: 'READING' }),
    book({ title: 'B', status: 'PLANNED' }),
    book({ title: 'C', status: 'DONE' }),
    book({ title: 'D', status: 'DONE' }),
  ]

  it('counts books per shelf', () => {
    expect(shelfCounts(books)).toEqual({ ALL: 4, READING: 1, PLANNED: 1, DONE: 2 })
  })

  it('filters books by shelf', () => {
    expect(booksOnShelf(books, 'ALL')).toHaveLength(4)
    expect(booksOnShelf(books, 'DONE').map((b) => b.title)).toEqual(['C', 'D'])
  })

  it('opens on the reading shelf, or on all books when nothing is being read', () => {
    expect(defaultShelf(books)).toBe('READING')
    expect(defaultShelf(books.filter((b) => b.status !== 'READING'))).toBe('ALL')
    expect(defaultShelf([])).toBe('ALL')
  })

  it('never offers a finished book to continue', () => {
    const done = book({ status: 'DONE', progress: progress(0.5, '2026-03-01T00:00:00Z') })
    const reading = book({ status: 'READING', progress: progress(0.2, '2026-02-01T00:00:00Z') })
    expect(continueReading([done, reading])).toBe(reading)
    expect(isFinished(done)).toBe(true)
  })
})

describe('progressSummary', () => {
  it('uses the page count from the server', () => {
    const b = book({ pageCount: 412, progress: { ...progress(0.3, 'x'), locator: 'page:42' } })
    expect(progressSummary(b)).toBe('Page 42 of 412 · 30%')
  })

  it('uses the reported page for EPUBs', () => {
    const b = book({
      format: 'EPUB',
      pageCount: 100,
      progress: { ...progress(0.3, 'x'), locator: 'epubcfi(/6/4)', page: 31, totalPages: 100 },
    })
    expect(progressSummary(b)).toBe('Page 31 of 100 · 30%')
  })

  it('falls back to percent and to not started', () => {
    expect(
      progressSummary(book({ progress: { ...progress(0.3, 'x'), locator: 'epubcfi(/6/4)' } })),
    ).toBe('30%')
    expect(progressSummary(book())).toBe('Not started')
  })
})

describe('sortBooks', () => {
  const read = (updatedAt: string): Progress => ({
    locator: 'page:1',
    percentage: 0.1,
    updatedAt,
    device: null,
  })
  const zen = book({
    id: 'zen',
    title: 'Zen',
    createdAt: '2026-01-03T00:00:00Z',
    rating: 3,
    finishedAt: '2026-03-01T00:00:00Z',
    progress: read('2026-02-01T00:00:00Z'),
  })
  const alpha = book({
    id: 'alpha',
    title: 'alpha',
    createdAt: '2026-01-01T00:00:00Z',
    rating: 5,
    progress: read('2026-04-01T00:00:00Z'),
  })
  const middle = book({
    id: 'middle',
    title: 'Middle',
    createdAt: '2026-01-02T00:00:00Z',
    finishedAt: '2026-05-01T00:00:00Z',
  })
  const ids = (books: Book[]) => books.map((b) => b.id)
  const all = [middle, zen, alpha]

  it('puts the last read first, then the newest', () => {
    expect(ids(sortBooks(all, 'RECENT'))).toEqual(['alpha', 'zen', 'middle'])
  })

  it('puts the latest finished first and unfinished books last', () => {
    expect(ids(sortBooks(all, 'FINISHED'))).toEqual(['middle', 'zen', 'alpha'])
  })

  it('puts the best rated first and unrated books last', () => {
    expect(ids(sortBooks(all, 'RATING'))).toEqual(['alpha', 'zen', 'middle'])
  })

  it('sorts titles alphabetically regardless of case', () => {
    expect(ids(sortBooks(all, 'TITLE'))).toEqual(['alpha', 'middle', 'zen'])
  })

  it('puts the newest additions first', () => {
    expect(ids(sortBooks(all, 'ADDED'))).toEqual(['zen', 'middle', 'alpha'])
  })

  it('falls back to the last read order for an unknown stored sort', () => {
    expect(ids(sortBooks(all, 'SHELF' as BookSort))).toEqual(['alpha', 'zen', 'middle'])
  })

  it('leaves the given list untouched', () => {
    sortBooks(all, 'TITLE')
    expect(ids(all)).toEqual(['middle', 'zen', 'alpha'])
  })
})
