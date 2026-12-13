import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { BASE, server, setupMockServer } from '../test/server'
import { aBook, aFriend, aFriendRequest, aLoan, aProgress, aQuote } from '../test/fixtures'
import { ApiClient, ApiError } from './api'

setupMockServer()

const client = () => new ApiClient({ baseUrl: BASE, token: 'tok' })

describe('ApiClient', () => {
  it('reads server info without a token', async () => {
    server.use(
      http.get(`${BASE}/api/info`, ({ request }) => {
        expect(request.headers.get('authorization')).toBeNull()
        return HttpResponse.json({ name: 'dread', version: '1.0.0', registrationOpen: true })
      }),
    )
    const info = await new ApiClient({ baseUrl: BASE }).info()
    expect(info.registrationOpen).toBe(true)
  })

  it('logs in with credentials', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, async ({ request }) => {
        expect(await request.json()).toEqual({ username: 'phil', password: 'secret123' })
        return HttpResponse.json({ token: 'T', user: { id: 'u1', username: 'phil' } })
      }),
    )
    const res = await new ApiClient({ baseUrl: BASE }).login('phil', 'secret123')
    expect(res.token).toBe('T')
  })

  it('surfaces the server error message', async () => {
    server.use(
      http.post(`${BASE}/api/auth/register`, () =>
        HttpResponse.json({ error: 'username taken' }, { status: 409 }),
      ),
    )
    const error = await new ApiClient({ baseUrl: BASE })
      .register('phil', 'secret123')
      .catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.message).toBe('username taken')
  })

  it('sends the bearer token and lists books', async () => {
    server.use(
      http.get(`${BASE}/api/books`, ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer tok')
        return HttpResponse.json([aBook({ title: 'A' })])
      }),
    )
    expect((await client().listBooks())[0]?.title).toBe('A')
  })

  it('calls onUnauthorized on 401', async () => {
    server.use(http.get(`${BASE}/api/books`, () => new HttpResponse(null, { status: 401 })))
    const onUnauthorized = vi.fn()
    await new ApiClient({ baseUrl: BASE, token: 'old', onUnauthorized })
      .listBooks()
      .catch(() => undefined)
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('patches and deletes a book', async () => {
    server.use(
      http.patch(`${BASE}/api/books/b1`, async ({ request }) =>
        HttpResponse.json(aBook({ id: 'b1', ...((await request.json()) as object) })),
      ),
      http.delete(`${BASE}/api/books/b1`, () => new HttpResponse(null, { status: 204 })),
    )
    expect((await client().updateBook('b1', { title: 'New' })).title).toBe('New')
    await expect(client().deleteBook('b1')).resolves.toBeUndefined()
  })

  it('returns null when a book has no progress yet', async () => {
    server.use(
      http.get(`${BASE}/api/books/b1/progress`, () =>
        HttpResponse.json({ error: 'none' }, { status: 404 }),
      ),
    )
    expect(await client().getProgress('b1')).toBeNull()
  })

  it('reports saved progress', async () => {
    const progress = aProgress()
    server.use(
      http.put(`${BASE}/api/books/b1/progress`, async ({ request }) =>
        HttpResponse.json(await request.json()),
      ),
    )
    expect(await client().putProgress('b1', progress)).toEqual({ kind: 'saved', progress })
  })

  it('reports a newer server position as conflict', async () => {
    const newer = aProgress({ locator: 'page:42', device: 'iPhone' })
    server.use(
      http.put(`${BASE}/api/books/b1/progress`, () => HttpResponse.json(newer, { status: 409 })),
    )
    expect(await client().putProgress('b1', aProgress())).toEqual({
      kind: 'conflict',
      progress: newer,
    })
  })

  it('loads the shared EPUB locations', async () => {
    const locations = ['epubcfi(/6/2!/4/1:0)', 'epubcfi(/6/4!/4/1:0)']
    server.use(http.get(`${BASE}/api/books/b1/locations`, () => HttpResponse.json(locations)))
    expect(await client().getLocations('b1')).toEqual(locations)
  })

  it('returns null when no EPUB locations are shared yet', async () => {
    server.use(
      http.get(`${BASE}/api/books/b1/locations`, () =>
        HttpResponse.json({ error: 'not found' }, { status: 404 }),
      ),
    )
    expect(await client().getLocations('b1')).toBeNull()
  })

  it('shares EPUB locations', async () => {
    let received: unknown = null
    server.use(
      http.put(`${BASE}/api/books/b1/locations`, async ({ request }) => {
        received = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await client().putLocations('b1', ['epubcfi(/6/2!/4/1:0)'])
    expect(received).toEqual(['epubcfi(/6/2!/4/1:0)'])
  })

  it('downloads the book file as bytes', async () => {
    server.use(
      http.get(`${BASE}/api/books/b1/file`, ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer tok')
        return new HttpResponse(new Uint8Array([37, 80, 68, 70]), {
          headers: { 'Content-Type': 'application/pdf' },
        })
      }),
    )
    const bytes = await client().fetchFile('b1')
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array([37, 80, 68, 70]))
  })

  it('returns null for a missing cover', async () => {
    server.use(
      http.get(`${BASE}/api/books/b1/cover`, () => new HttpResponse(null, { status: 404 })),
    )
    expect(await client().fetchCover('b1')).toBeNull()
  })

  it('uploads a book as multipart and reports progress', async () => {
    let received = ''
    server.use(
      http.post(`${BASE}/api/books`, async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer tok')
        expect(request.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=/)
        received = await request.text()
        return HttpResponse.json(aBook({ title: 'Uploaded' }), { status: 201 })
      }),
    )
    const onProgress = vi.fn()
    const file = new File([new Uint8Array([37, 80, 68, 70])], 'dune.pdf', {
      type: 'application/pdf',
    })
    const cover = new Blob([new Uint8Array([1])], { type: 'image/jpeg' })
    const result = await client().uploadBook({ file, cover }, onProgress)
    expect(result).toMatchObject({ duplicate: false, book: { title: 'Uploaded' } })
    expect(received).toContain('name="file"; filename="dune.pdf"')
    expect(received).toContain('name="cover"; filename="cover.jpg"')
    expect(onProgress).toHaveBeenLastCalledWith(1)
  })

  it('flags a duplicate upload', async () => {
    server.use(http.post(`${BASE}/api/books`, () => HttpResponse.json(aBook(), { status: 200 })))
    const file = new File(['%PDF'], 'a.pdf')
    expect((await client().uploadBook({ file })).duplicate).toBe(true)
  })

  it('rejects an upload with the server message', async () => {
    server.use(
      http.post(`${BASE}/api/books`, () =>
        HttpResponse.json({ error: 'Only PDF and EPUB are supported' }, { status: 415 }),
      ),
    )
    const error = await client()
      .uploadBook({ file: new File(['x'], 'a.txt') })
      .catch((e) => e)
    expect(error).toMatchObject({ status: 415, message: 'Only PDF and EPUB are supported' })
  })

  it('loads stats for a date range', async () => {
    server.use(
      http.get(`${BASE}/api/stats`, ({ request }) => {
        const url = new URL(request.url)
        expect(url.searchParams.get('from')).toBe('2026-11-20')
        expect(url.searchParams.get('to')).toBe('2026-11-26')
        expect(request.headers.get('authorization')).toBe('Bearer tok')
        return HttpResponse.json({ ...aStatsBody, pagesRead: 99 })
      }),
    )
    const stats = await client().getStats({ from: '2026-11-20', to: '2026-11-26' })
    expect(stats.pagesRead).toBe(99)
  })

  it('patches the reading status', async () => {
    server.use(
      http.patch(`${BASE}/api/books/b1`, async ({ request }) => {
        expect(await request.json()).toEqual({ status: 'DONE' })
        return HttpResponse.json(
          aBook({ id: 'b1', status: 'DONE', finishedAt: '2026-11-26T10:00:00Z' }),
        )
      }),
    )
    const book = await client().updateBook('b1', { status: 'DONE' })
    expect(book.finishedAt).toBe('2026-11-26T10:00:00Z')
  })
})

describe('ApiClient friends', () => {
  it('lists friends and requests', async () => {
    const body = { friends: [aFriend()], incoming: [aFriendRequest()], outgoing: [] }
    server.use(http.get(`${BASE}/api/friends`, () => HttpResponse.json(body)))
    expect(await client().listFriends()).toEqual(body)
  })

  it('reports a sent friend request', async () => {
    const request = aFriendRequest({ user: { id: 'u2', username: 'bob' } })
    server.use(
      http.post(`${BASE}/api/friends`, async ({ request: req }) => {
        expect(await req.json()).toEqual({ username: 'bob' })
        return HttpResponse.json(request, { status: 201 })
      }),
    )
    expect(await client().addFriend('bob')).toEqual({ kind: 'requested', request })
  })

  it('reports an immediate friendship when they had already asked', async () => {
    const friend = aFriend({ username: 'bob' })
    server.use(http.post(`${BASE}/api/friends`, () => HttpResponse.json(friend, { status: 200 })))
    expect(await client().addFriend('bob')).toEqual({ kind: 'friends', friend })
  })

  it('accepts, declines and unfriends', async () => {
    const calls: string[] = []
    server.use(
      http.post(`${BASE}/api/friends/requests/r1/accept`, () => {
        calls.push('accept')
        return HttpResponse.json(aFriend())
      }),
      http.delete(`${BASE}/api/friends/requests/r1`, () => {
        calls.push('decline')
        return new HttpResponse(null, { status: 204 })
      }),
      http.delete(`${BASE}/api/friends/u2`, () => {
        calls.push('unfriend')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await client().acceptFriendRequest('r1')
    await client().deleteFriendRequest('r1')
    await client().unfriend('u2')
    expect(calls).toEqual(['accept', 'decline', 'unfriend'])
  })

  it("lists a friend's books", async () => {
    server.use(
      http.get(`${BASE}/api/friends/u2/books`, () =>
        HttpResponse.json([
          {
            id: 'b1',
            title: 'Dune',
            author: null,
            format: 'EPUB',
            hasCover: false,
            pageCount: null,
            access: 'NONE',
          },
        ]),
      ),
    )
    expect((await client().friendBooks('u2'))[0]?.access).toBe('NONE')
  })
})

describe('ApiClient loans', () => {
  it('lists loans', async () => {
    const body = { incoming: [aLoan()], outgoing: [] }
    server.use(http.get(`${BASE}/api/loans`, () => HttpResponse.json(body)))
    expect(await client().listLoans()).toEqual(body)
  })

  it('requests a single book or a whole library', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(`${BASE}/api/loans`, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(aLoan(), { status: 201 })
      }),
    )
    await client().requestBookLoan('b1')
    await client().requestLibraryLoan('u2')
    expect(bodies).toEqual([{ bookId: 'b1' }, { ownerId: 'u2' }])
  })

  it('accepts and ends a loan', async () => {
    const calls: string[] = []
    server.use(
      http.post(`${BASE}/api/loans/l1/accept`, () => {
        calls.push('accept')
        return HttpResponse.json(aLoan({ id: 'l1', status: 'ACTIVE' }))
      }),
      http.delete(`${BASE}/api/loans/l1`, () => {
        calls.push('end')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    expect((await client().acceptLoan('l1')).status).toBe('ACTIVE')
    await client().endLoan('l1')
    expect(calls).toEqual(['accept', 'end'])
  })
})

const aStatsBody = {
  from: '2026-11-20',
  to: '2026-11-26',
  pagesRead: 0,
  secondsRead: 0,
  booksFinished: 0,
  totals: { books: 0, planned: 0, reading: 0, done: 0, pagesRead: 0 },
  days: [],
  books: [],
}

describe('ApiClient quotes', () => {
  it('lists all quotes or the quotes of one book', async () => {
    const queries: (string | null)[] = []
    server.use(
      http.get(`${BASE}/api/quotes`, ({ request }) => {
        queries.push(new URL(request.url).searchParams.get('bookId'))
        return HttpResponse.json([aQuote({ id: 'q1' })])
      }),
    )
    expect((await client().listQuotes())[0]?.id).toBe('q1')
    await client().listQuotes('b 1')
    expect(queries).toEqual([null, 'b 1'])
  })

  it('creates a quote', async () => {
    server.use(
      http.post(`${BASE}/api/quotes`, async ({ request }) => {
        expect(await request.json()).toEqual({
          bookId: 'b1',
          text: 'Fear',
          anchor: 'pdf:3:0-4',
          page: 3,
          percentage: 0.1,
        })
        return HttpResponse.json(aQuote({ id: 'q9' }), { status: 201 })
      }),
    )
    const created = await client().createQuote({
      bookId: 'b1',
      text: 'Fear',
      anchor: 'pdf:3:0-4',
      page: 3,
      percentage: 0.1,
    })
    expect(created.id).toBe('q9')
  })

  it('updates the note and deletes a quote', async () => {
    server.use(
      http.patch(`${BASE}/api/quotes/q1`, async ({ request }) => {
        expect(await request.json()).toEqual({ note: 'fridge' })
        return HttpResponse.json(aQuote({ id: 'q1', note: 'fridge' }))
      }),
      http.delete(`${BASE}/api/quotes/q1`, () => new HttpResponse(null, { status: 204 })),
    )
    expect((await client().updateQuoteNote('q1', 'fridge')).note).toBe('fridge')
    await expect(client().deleteQuote('q1')).resolves.toBeUndefined()
  })
})
