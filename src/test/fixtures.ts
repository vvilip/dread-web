import type { Stats, Book, Progress } from '../lib/types'

export function aBook(overrides: Partial<Book> = {}): Book {
  return {
    id: crypto.randomUUID(),
    title: 'Dune',
    author: 'Frank Herbert',
    format: 'PDF',
    sizeBytes: 2048,
    sha256: 'abc',
    hasCover: false,
    status: 'PLANNED',
    finishedAt: null,
    pageCount: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    progress: null,
    ...overrides,
  }
}

export function aProgress(overrides: Partial<Progress> = {}): Progress {
  return {
    locator: 'page:3',
    percentage: 0.1,
    updatedAt: '2026-02-01T00:00:00Z',
    device: 'Web',
    ...overrides,
  }
}

export function aStats(overrides: Partial<Stats> = {}): Stats {
  return {
    from: '2025-11-27',
    to: '2026-11-26',
    pagesRead: 0,
    secondsRead: 0,
    booksFinished: 0,
    totals: { books: 0, planned: 0, reading: 0, done: 0, pagesRead: 0 },
    days: [],
    books: [],
    ...overrides,
  }
}
