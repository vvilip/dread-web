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
  pageCount: number | null
  createdAt: string
  updatedAt: string
  progress: Progress | null
}

export interface BookPatch {
  title?: string
  author?: string | null
  status?: BookStatus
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
