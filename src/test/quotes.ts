import { http, HttpResponse } from 'msw'
import type { NewQuote, Quote } from '../lib/types'
import { aQuote } from './fixtures'
import { BASE, server } from './server'

export interface QuotesState {
  quotes: Quote[]
  calls: string[]
  lastQuery: string | null
}

export function serveQuotes(initial: Quote[] = []): QuotesState {
  const state: QuotesState = { quotes: [...initial], calls: [], lastQuery: null }
  server.use(
    http.get(`${BASE}/api/quotes`, ({ request }) => {
      const bookId = new URL(request.url).searchParams.get('bookId')
      state.lastQuery = bookId
      return HttpResponse.json(
        bookId ? state.quotes.filter((quote) => quote.bookId === bookId) : state.quotes,
      )
    }),
    http.post(`${BASE}/api/quotes`, async ({ request }) => {
      const body = (await request.json()) as NewQuote
      state.calls.push(`create ${JSON.stringify(body)}`)
      const created = aQuote({
        id: `q${state.quotes.length + 1}`,
        bookId: body.bookId,
        text: body.text,
        anchor: body.anchor,
        page: body.page ?? null,
        percentage: body.percentage ?? null,
        note: body.note ?? null,
        createdAt: '2026-12-06T10:00:00Z',
        updatedAt: '2026-12-06T10:00:00Z',
      })
      state.quotes = [created, ...state.quotes]
      return HttpResponse.json(created, { status: 201 })
    }),
    http.patch(`${BASE}/api/quotes/:id`, async ({ params, request }) => {
      const body = (await request.json()) as { note: string }
      state.calls.push(`note ${String(params.id)} ${JSON.stringify(body.note)}`)
      const quote = state.quotes.find((q) => q.id === params.id)
      if (!quote) return HttpResponse.json({ error: 'not found' }, { status: 404 })
      const updated = { ...quote, note: body.note.trim() ? body.note : null }
      state.quotes = state.quotes.map((q) => (q.id === quote.id ? updated : q))
      return HttpResponse.json(updated)
    }),
    http.delete(`${BASE}/api/quotes/:id`, ({ params }) => {
      state.calls.push(`delete ${String(params.id)}`)
      state.quotes = state.quotes.filter((q) => q.id !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return state
}
