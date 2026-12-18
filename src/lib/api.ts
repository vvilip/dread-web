import type {
  AddFriendResult,
  AuthResponse,
  Book,
  BookPatch,
  Friend,
  FriendBook,
  FriendRequest,
  Friends,
  Loan,
  Loans,
  NewQuote,
  Progress,
  Quote,
  ServerInfo,
  Activity,
  Stats,
  StatsRange,
  User,
} from './types'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ApiClientOptions {
  baseUrl: string
  token?: string | null
  onUnauthorized?: () => void
}

export interface UploadInput {
  file: File
  cover?: Blob | null
  title?: string
  author?: string
}

export interface UploadResult {
  book: Book
  duplicate: boolean
}

export type ProgressWriteResult = { kind: 'saved' | 'conflict'; progress: Progress }

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string') return body.error
  } catch {
    return response.statusText || `Request failed (${response.status})`
  }
  return response.statusText || `Request failed (${response.status})`
}

function parseXhrError(xhr: XMLHttpRequest): string {
  try {
    const body = JSON.parse(xhr.responseText) as { error?: unknown }
    if (typeof body.error === 'string') return body.error
  } catch {
    return xhr.statusText || `Upload failed (${xhr.status})`
  }
  return xhr.statusText || `Upload failed (${xhr.status})`
}

export class ApiClient {
  private readonly baseUrl: string
  private readonly token: string | null
  private readonly onUnauthorized?: () => void

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl
    this.token = options.token ?? null
    this.onUnauthorized = options.onUnauthorized
  }

  url(path: string): string {
    return `${this.baseUrl}/api${path}`
  }

  info(): Promise<ServerInfo> {
    return this.json('/info')
  }

  register(username: string, password: string, registrationCode?: string): Promise<AuthResponse> {
    const body = registrationCode
      ? { username, password, registrationCode }
      : { username, password }
    return this.json('/auth/register', { method: 'POST', body })
  }

  login(username: string, password: string): Promise<AuthResponse> {
    return this.json('/auth/login', { method: 'POST', body: { username, password } })
  }

  async logout(): Promise<void> {
    await this.request('/auth/logout', { method: 'POST' })
  }

  me(): Promise<User> {
    return this.json('/auth/me')
  }

  listBooks(): Promise<Book[]> {
    return this.json('/books')
  }

  getBook(id: string): Promise<Book> {
    return this.json(`/books/${id}`)
  }

  updateBook(id: string, patch: BookPatch): Promise<Book> {
    return this.json(`/books/${id}`, { method: 'PATCH', body: patch })
  }

  getStats(range: StatsRange): Promise<Stats> {
    const query = new URLSearchParams({ from: range.from, to: range.to })
    return this.json(`/stats?${query.toString()}`)
  }

  async deleteBook(id: string): Promise<void> {
    await this.request(`/books/${id}`, { method: 'DELETE' })
  }

  listFriends(): Promise<Friends> {
    return this.json('/friends')
  }

  async addFriend(username: string): Promise<AddFriendResult> {
    const response = await this.request('/friends', { method: 'POST', body: { username } })
    if (response.status === 201) {
      return { kind: 'requested', request: (await response.json()) as FriendRequest }
    }
    return { kind: 'friends', friend: (await response.json()) as Friend }
  }

  acceptFriendRequest(id: string): Promise<Friend> {
    return this.json(`/friends/requests/${id}/accept`, { method: 'POST' })
  }

  async deleteFriendRequest(id: string): Promise<void> {
    await this.request(`/friends/requests/${id}`, { method: 'DELETE' })
  }

  async unfriend(userId: string): Promise<void> {
    await this.request(`/friends/${userId}`, { method: 'DELETE' })
  }

  friendBooks(userId: string): Promise<FriendBook[]> {
    return this.json(`/friends/${userId}/books`)
  }

  friendActivity(userId: string): Promise<Activity> {
    return this.json(`/friends/${userId}/activity`)
  }

  listLoans(): Promise<Loans> {
    return this.json('/loans')
  }

  requestBookLoan(bookId: string): Promise<Loan> {
    return this.json('/loans', { method: 'POST', body: { bookId } })
  }

  requestLibraryLoan(ownerId: string): Promise<Loan> {
    return this.json('/loans', { method: 'POST', body: { ownerId } })
  }

  acceptLoan(id: string): Promise<Loan> {
    return this.json(`/loans/${id}/accept`, { method: 'POST' })
  }

  async endLoan(id: string): Promise<void> {
    await this.request(`/loans/${id}`, { method: 'DELETE' })
  }

  listQuotes(bookId?: string): Promise<Quote[]> {
    const query = bookId ? `?${new URLSearchParams({ bookId }).toString()}` : ''
    return this.json(`/quotes${query}`)
  }

  createQuote(quote: NewQuote): Promise<Quote> {
    return this.json('/quotes', { method: 'POST', body: quote })
  }

  updateQuoteNote(id: string, note: string): Promise<Quote> {
    return this.json(`/quotes/${id}`, { method: 'PATCH', body: { note } })
  }

  async deleteQuote(id: string): Promise<void> {
    await this.request(`/quotes/${id}`, { method: 'DELETE' })
  }

  async getProgress(id: string): Promise<Progress | null> {
    try {
      return await this.json<Progress>(`/books/${id}/progress`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  }

  async putProgress(id: string, progress: Progress): Promise<ProgressWriteResult> {
    const response = await this.request(`/books/${id}/progress`, {
      method: 'PUT',
      body: progress,
      accept: [409],
    })
    const stored = (await response.json()) as Progress
    return { kind: response.status === 409 ? 'conflict' : 'saved', progress: stored }
  }

  async getLocations(id: string): Promise<string[] | null> {
    try {
      return await this.json<string[]>(`/books/${id}/locations`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  }

  async putLocations(id: string, locations: string[]): Promise<void> {
    await this.request(`/books/${id}/locations`, { method: 'PUT', body: locations })
  }

  async fetchFile(id: string): Promise<ArrayBuffer> {
    const response = await this.request(`/books/${id}/file`)
    return response.arrayBuffer()
  }

  async fetchCover(id: string): Promise<Blob | null> {
    try {
      const response = await this.request(`/books/${id}/cover`)
      return await response.blob()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  }

  uploadBook(input: UploadInput, onProgress?: (fraction: number) => void): Promise<UploadResult> {
    const form = new FormData()
    form.append('file', input.file, input.file.name)
    if (input.cover) form.append('cover', input.cover, 'cover.jpg')
    if (input.title) form.append('title', input.title)
    if (input.author) form.append('author', input.author)

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', this.url('/books'))
      if (this.token) xhr.setRequestHeader('Authorization', `Bearer ${this.token}`)
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total)
      })
      xhr.addEventListener('load', () => {
        if (xhr.status === 401) this.onUnauthorized?.()
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(1)
          resolve({ book: JSON.parse(xhr.responseText) as Book, duplicate: xhr.status === 200 })
        } else {
          reject(new ApiError(xhr.status, parseXhrError(xhr)))
        }
      })
      xhr.addEventListener('error', () => reject(new TypeError('Network error during upload')))
      xhr.addEventListener('abort', () => reject(new DOMException('Upload aborted', 'AbortError')))
      xhr.send(form)
    })
  }

  private async json<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await this.request(path, init)
    return (await response.json()) as T
  }

  private async request(
    path: string,
    init: { method?: string; body?: unknown; accept?: number[] } = {},
  ): Promise<Response> {
    const headers: Record<string, string> = {}
    if (this.token) headers.Authorization = `Bearer ${this.token}`
    if (init.body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await fetch(this.url(path), {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    if (response.ok || init.accept?.includes(response.status)) return response
    if (response.status === 401) this.onUnauthorized?.()
    throw new ApiError(response.status, await errorMessage(response))
  }
}
