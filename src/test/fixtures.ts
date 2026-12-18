import type {
  Book,
  Friend,
  FriendBook,
  FriendRequest,
  Loan,
  Progress,
  Quote,
  Stats,
  User,
} from '../lib/types'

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

export const phil: User = { id: 'u1', username: 'phil' }
export const bob: User = { id: 'u2', username: 'bob' }

export function aFriend(overrides: Partial<Friend> = {}): Friend {
  return { ...bob, since: '2026-11-01T00:00:00Z', ...overrides }
}

export function aFriendRequest(overrides: Partial<FriendRequest> = {}): FriendRequest {
  return { id: crypto.randomUUID(), user: bob, createdAt: '2026-11-01T00:00:00Z', ...overrides }
}

export function aLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: crypto.randomUUID(),
    owner: phil,
    borrower: bob,
    book: { id: 'dune', title: 'Dune', author: 'Frank Herbert', format: 'EPUB', hasCover: false },
    status: 'PENDING',
    createdAt: '2026-11-01T00:00:00Z',
    acceptedAt: null,
    ...overrides,
  }
}

export function aFriendBook(overrides: Partial<FriendBook> = {}): FriendBook {
  return {
    id: crypto.randomUUID(),
    title: 'Dune',
    author: 'Frank Herbert',
    format: 'EPUB',
    hasCover: false,
    pageCount: null,
    access: 'NONE',
    ...overrides,
  }
}

export function aQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: crypto.randomUUID(),
    bookId: 'b1',
    bookTitle: 'Dune',
    bookAuthor: 'Frank Herbert',
    text: 'Fear is the mind-killer.',
    note: null,
    anchor: 'pdf:12:0-24',
    page: 12,
    percentage: 0.08,
    readable: true,
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-11-20T10:00:00Z',
    ...overrides,
  }
}
