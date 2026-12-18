import { parsePdfLocator } from './locator'
import type { Book, BookStatus } from './types'

const FINISHED_THRESHOLD = 0.995

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function filterBooks(books: Book[], query: string): Book[] {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return books
  return books.filter((book) => {
    const haystack = fold(`${book.title} ${book.author ?? ''}`)
    return terms.every((term) => haystack.includes(term))
  })
}

export type Shelf = 'ALL' | BookStatus

export const SHELVES: Shelf[] = ['ALL', 'READING', 'PLANNED', 'DONE']

export function isFinished(book: Book): boolean {
  return book.status === 'DONE' || (book.progress?.percentage ?? 0) >= FINISHED_THRESHOLD
}

export function shelfCounts(books: Book[]): Record<Shelf, number> {
  const counts: Record<Shelf, number> = { ALL: books.length, READING: 0, PLANNED: 0, DONE: 0 }
  for (const book of books) counts[book.status] += 1
  return counts
}

export function defaultShelf(books: Book[]): Shelf {
  return books.some((book) => book.status === 'READING') ? 'READING' : 'ALL'
}

export function booksOnShelf(books: Book[], shelf: Shelf): Book[] {
  return shelf === 'ALL' ? books : books.filter((book) => book.status === shelf)
}

export function continueReading(books: Book[]): Book | undefined {
  return books
    .filter((book) => book.progress && !isFinished(book))
    .sort((a, b) => (b.progress?.updatedAt ?? '').localeCompare(a.progress?.updatedAt ?? ''))[0]
}

export function progressSummary(book: Book): string {
  const progress = book.progress
  if (!progress) return 'Not started'
  const percent = `${Math.round(progress.percentage * 100)}%`
  const total = progress.totalPages ?? book.pageCount
  const page =
    parsePdfLocator(progress.locator) ??
    progress.page ??
    (total ? Math.max(1, Math.round(progress.percentage * total)) : null)
  if (page === null) return percent
  return total ? `Page ${page} of ${total} · ${percent}` : `Page ${page} · ${percent}`
}

export type BookSort = 'RECENT' | 'FINISHED' | 'RATING' | 'TITLE' | 'ADDED'

export const BOOK_SORTS: { value: BookSort; label: string }[] = [
  { value: 'RECENT', label: 'Last read' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'RATING', label: 'Rating' },
  { value: 'TITLE', label: 'Title' },
  { value: 'ADDED', label: 'Added' },
]

const newestFirst = (a: string | null | undefined, b: string | null | undefined) =>
  (b ?? '').localeCompare(a ?? '')

const byRecent = (a: Book, b: Book) =>
  newestFirst(a.progress?.updatedAt, b.progress?.updatedAt) || newestFirst(a.createdAt, b.createdAt)

const COMPARATORS: Record<BookSort, (a: Book, b: Book) => number> = {
  RECENT: byRecent,
  FINISHED: (a, b) => newestFirst(a.finishedAt, b.finishedAt) || byRecent(a, b),
  RATING: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || byRecent(a, b),
  TITLE: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  ADDED: (a, b) => newestFirst(a.createdAt, b.createdAt),
}

export function sortBooks(books: Book[], sort: BookSort): Book[] {
  return [...books].sort(COMPARATORS[sort] ?? byRecent)
}
