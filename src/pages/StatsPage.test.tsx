import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveSession } from '../lib/session'
import { aStats } from '../test/fixtures'
import { renderAt } from '../test/render'
import { BASE, server, setupMockServer } from '../test/server'
import { StatsPage } from './StatsPage'

setupMockServer()

const stats = aStats({
  pagesRead: 1840,
  secondsRead: 201600,
  booksFinished: 7,
  totals: { books: 12, planned: 3, reading: 2, done: 7, pagesRead: 2310 },
  days: [{ date: '2026-11-25', pages: 34, seconds: 2700 }],
  books: [
    {
      bookId: 'slow',
      title: 'Slow Book',
      author: null,
      status: 'READING',
      finishedAt: null,
      pages: 300,
      seconds: 36000,
      pagesPerHour: 30,
    },
    {
      bookId: 'fast',
      title: 'Fast Book',
      author: 'Someone',
      status: 'DONE',
      finishedAt: '2026-11-01T00:00:00Z',
      pages: 120,
      seconds: 3600,
      pagesPerHour: 120,
    },
  ],
})

function serveStats() {
  const requests: URLSearchParams[] = []
  server.use(
    http.get(`${BASE}/api/stats`, ({ request }) => {
      requests.push(new URL(request.url).searchParams)
      return HttpResponse.json(stats)
    }),
  )
  return requests
}

function renderStats() {
  return renderAt('/stats', { '/stats': <StatsPage />, '/': <p>library home</p> })
}

describe('StatsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 26, 12))
    saveSession({ serverUrl: BASE, token: 'tok', user: { id: 'u1', username: 'phil' } })
  })

  afterEach(() => vi.useRealTimers())

  it('shows the totals for the last 12 months by default', async () => {
    const requests = serveStats()
    renderStats()
    const summary = await screen.findByRole('region', { name: 'Summary' })
    await waitFor(() => expect(within(summary).getByText('1,840')).toBeInTheDocument())
    expect(requests[0]?.get('from')).toBe('2025-11-27')
    expect(requests[0]?.get('to')).toBe('2026-11-26')
    await waitFor(() => expect(within(summary).getByText('7')).toBeInTheDocument())
    expect(within(summary).getByText('56 h')).toBeInTheDocument()
    await waitFor(() => expect(within(summary).getByText('33')).toBeInTheDocument())
  })

  it('draws the reading heatmap', async () => {
    serveStats()
    renderStats()
    const heatmap = await screen.findByRole('figure', { name: 'Pages read per day' })
    expect(within(heatmap).getByLabelText('34 pages on Wed, 25 Nov')).toHaveAttribute(
      'data-level',
      '4',
    )
    expect(within(heatmap).getAllByLabelText(/^No reading on/).length).toBeGreaterThan(300)
  })

  it('reloads for another range', async () => {
    const requests = serveStats()
    renderStats()
    await screen.findByRole('region', { name: 'Summary' })
    await userEvent.click(screen.getByRole('radio', { name: 'Last 7 days' }))
    await waitFor(() => expect(requests.at(-1)?.get('from')).toBe('2026-11-20'))
  })

  it('lists books and sorts them by speed', async () => {
    serveStats()
    renderStats()
    const list = await screen.findByRole('list', { name: 'Books read' })
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Slow Book')
    await userEvent.click(screen.getByRole('button', { name: 'Sort by speed' }))
    await waitFor(() =>
      expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Fast Book'),
    )
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('120 pages/h')
  })
})
