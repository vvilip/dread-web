import { http, HttpResponse } from 'msw'
import type { Friend, FriendBook, Friends, Loan, Loans, StatsDay } from '../lib/types'
import { aFriend, aLoan, bob, phil } from './fixtures'
import { BASE, server } from './server'

export interface SocialState {
  friends: Friends
  loans: Loans
  books: Record<string, FriendBook[]>
  activity: Record<string, StatsDay[]>
  calls: string[]
}

export function serveSocial(initial: Partial<Omit<SocialState, 'calls'>> = {}): SocialState {
  const state: SocialState = {
    friends: initial.friends ?? { friends: [], incoming: [], outgoing: [] },
    loans: initial.loans ?? { incoming: [], outgoing: [] },
    books: initial.books ?? {},
    activity: initial.activity ?? {},
    calls: [],
  }
  const befriend = (friend: Friend) => {
    state.friends.friends = [...state.friends.friends, friend]
  }
  server.use(
    http.get(`${BASE}/api/friends`, () => HttpResponse.json(state.friends)),
    http.get(`${BASE}/api/loans`, () => HttpResponse.json(state.loans)),
    http.get(`${BASE}/api/friends/:userId/books`, ({ params }) => {
      const books = state.books[String(params.userId)]
      return books
        ? HttpResponse.json(books)
        : HttpResponse.json({ error: 'not found' }, { status: 404 })
    }),
    http.get(`${BASE}/api/friends/:userId/activity`, ({ params }) =>
      HttpResponse.json({
        from: '2025-12-19',
        to: '2026-12-18',
        days: state.activity[String(params.userId)] ?? [],
      }),
    ),
    http.post(`${BASE}/api/friends/requests/:id/accept`, ({ params }) => {
      state.calls.push(`accept-friend ${String(params.id)}`)
      const request = state.friends.incoming.find((r) => r.id === params.id)
      if (!request) return HttpResponse.json({ error: 'not found' }, { status: 404 })
      state.friends.incoming = state.friends.incoming.filter((r) => r !== request)
      const friend = aFriend({ ...request.user })
      befriend(friend)
      return HttpResponse.json(friend)
    }),
    http.delete(`${BASE}/api/friends/requests/:id`, ({ params }) => {
      state.calls.push(`delete-request ${String(params.id)}`)
      state.friends.incoming = state.friends.incoming.filter((r) => r.id !== params.id)
      state.friends.outgoing = state.friends.outgoing.filter((r) => r.id !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
    http.delete(`${BASE}/api/friends/:userId`, ({ params }) => {
      state.calls.push(`unfriend ${String(params.userId)}`)
      state.friends.friends = state.friends.friends.filter((f) => f.id !== params.userId)
      const between = (loan: Loan) =>
        loan.owner.id === params.userId || loan.borrower.id === params.userId
      state.loans.incoming = state.loans.incoming.filter((l) => !between(l))
      state.loans.outgoing = state.loans.outgoing.filter((l) => !between(l))
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(`${BASE}/api/loans`, async ({ request }) => {
      const body = (await request.json()) as { bookId?: string; ownerId?: string }
      state.calls.push(`request-loan ${JSON.stringify(body)}`)
      const book = body.bookId
        ? Object.values(state.books)
            .flat()
            .find((b) => b.id === body.bookId)
        : undefined
      const loan = aLoan({
        owner: bob,
        borrower: phil,
        book: book
          ? {
              id: book.id,
              title: book.title,
              author: book.author,
              format: book.format,
              hasCover: book.hasCover,
            }
          : null,
      })
      state.loans.outgoing = [loan, ...state.loans.outgoing]
      if (book) book.access = 'REQUESTED'
      return HttpResponse.json(loan, { status: 201 })
    }),
    http.post(`${BASE}/api/loans/:id/accept`, ({ params }) => {
      state.calls.push(`accept-loan ${String(params.id)}`)
      state.loans.incoming = state.loans.incoming.map((l) =>
        l.id === params.id ? { ...l, status: 'ACTIVE', acceptedAt: '2026-12-01T00:00:00Z' } : l,
      )
      return HttpResponse.json(state.loans.incoming.find((l) => l.id === params.id))
    }),
    http.delete(`${BASE}/api/loans/:id`, ({ params }) => {
      state.calls.push(`end-loan ${String(params.id)}`)
      const ended = state.loans.outgoing.find((l) => l.id === params.id)
      if (ended?.book) {
        for (const book of Object.values(state.books).flat()) {
          if (book.id === ended.book.id) book.access = 'NONE'
        }
      }
      state.loans.incoming = state.loans.incoming.filter((l) => l.id !== params.id)
      state.loans.outgoing = state.loans.outgoing.filter((l) => l.id !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return state
}
