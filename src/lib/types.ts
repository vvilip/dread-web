export type BookFormat = 'PDF' | 'EPUB'

export interface User {
  id: string
  username: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface ServerInfo {
  name: string
  version: string
  registrationOpen: boolean
  registrationRequiresCode?: boolean
}

export type BookStatus = 'PLANNED' | 'READING' | 'DONE'

export interface Progress {
  locator: string
  percentage: number
  updatedAt: string
  device: string | null
  page?: number | null
  totalPages?: number | null
  jumped?: boolean
}

export interface Book {
  id: string
  title: string
  author: string | null
  format: BookFormat
  sizeBytes: number
  sha256: string
  hasCover: boolean
  status: BookStatus
  finishedAt: string | null
  rating: number | null
  private: boolean
  pageCount: number | null
  createdAt: string
  updatedAt: string
  progress: Progress | null
  owner: User | null
}

export interface BookPatch {
  title?: string
  author?: string | null
  status?: BookStatus
  rating?: number
  private?: boolean
}

export interface StatsRange {
  from: string
  to: string
}

export interface StatsDay {
  date: string
  pages: number
  seconds: number
}

export interface Activity extends StatsRange {
  days: StatsDay[]
}

export interface StatsBook {
  bookId: string
  title: string
  author: string | null
  status: BookStatus
  finishedAt: string | null
  pages: number
  seconds: number
  pagesPerHour: number | null
}

export interface Stats extends StatsRange {
  pagesRead: number
  secondsRead: number
  booksFinished: number
  totals: { books: number; planned: number; reading: number; done: number; pagesRead: number }
  days: StatsDay[]
  books: StatsBook[]
}

export interface Friend extends User {
  since: string
}

export interface FriendRequest {
  id: string
  user: User
  createdAt: string
}

export interface Friends {
  friends: Friend[]
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
}

export type BookAccess = 'NONE' | 'REQUESTED' | 'BORROWED'

export interface CoverBook {
  id: string
  title: string
  author: string | null
  format: BookFormat
  hasCover: boolean
  updatedAt?: string
}

export interface FriendBook extends CoverBook {
  pageCount: number | null
  access: BookAccess
}

export type LoanBook = Omit<CoverBook, 'updatedAt'>

export type LoanStatus = 'PENDING' | 'ACTIVE'

export interface Loan {
  id: string
  owner: User
  borrower: User
  book: LoanBook | null
  status: LoanStatus
  createdAt: string
  acceptedAt: string | null
}

export interface Loans {
  incoming: Loan[]
  outgoing: Loan[]
}

export type AddFriendResult =
  { kind: 'requested'; request: FriendRequest } | { kind: 'friends'; friend: Friend }

export interface Quote {
  id: string
  bookId: string | null
  bookTitle: string
  bookAuthor: string | null
  text: string
  note: string | null
  anchor: string
  page: number | null
  percentage: number | null
  readable: boolean
  createdAt: string
  updatedAt: string
}

export interface NewQuote {
  bookId: string
  text: string
  anchor: string
  page?: number
  percentage?: number
  note?: string
}
