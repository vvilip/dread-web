import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll } from 'vitest'

export const BASE = window.location.origin

export const server = setupServer(
  http.get(`${BASE}/api/friends`, () =>
    HttpResponse.json({ friends: [], incoming: [], outgoing: [] }),
  ),
  http.get(`${BASE}/api/loans`, () => HttpResponse.json({ incoming: [], outgoing: [] })),
  http.get(`${BASE}/api/quotes`, () => HttpResponse.json([])),
)

export function setupMockServer() {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  afterEach(() => server.resetHandlers())
  afterAll(() => server.close())
}
