import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReaderViewProps } from '../reader/types'
import { saveSession } from '../lib/session'
import type { Progress } from '../lib/types'
import { aBook, aProgress, aQuote } from '../test/fixtures'
import { serveQuotes } from '../test/quotes'
import { renderAt } from '../test/render'
import { BASE, server, setupMockServer } from '../test/server'
import { ReaderPage } from './ReaderPage'

const viewProps: { current: ReaderViewProps | null } = { current: null }

vi.mock('../reader/PdfView', () => ({
  PdfView: (props: ReaderViewProps) => {
    viewProps.current = props
    return (
      <div data-testid="pdf-view">
        initial:{props.initialLocator ?? 'none'} jump:{props.jump?.locator ?? 'none'}
      </div>
    )
  },
}))

setupMockServer()

function serveBook(progress: Progress | null, onPut?: (body: Progress) => Response) {
  const puts: Progress[] = []
  server.use(
    http.get(`${BASE}/api/books/b1`, () =>
      HttpResponse.json(aBook({ id: 'b1', title: 'Dune', progress })),
    ),
    http.get(`${BASE}/api/books/b1/file`, () => new HttpResponse(new Uint8Array([37, 80, 68, 70]))),
    http.put(`${BASE}/api/books/b1/progress`, async ({ request }) => {
      const body = (await request.json()) as Progress
      puts.push(body)
      return onPut ? onPut(body) : HttpResponse.json(body)
    }),
  )
  return puts
}

function renderReader(path = '/read/b1') {
  return renderAt(path, {
    '/read/:id': <ReaderPage />,
    '/': <p>library home</p>,
  })
}

describe('ReaderPage', () => {
  beforeEach(() => {
    viewProps.current = null
    saveSession({ serverUrl: BASE, token: 'tok', user: { id: 'u1', username: 'phil' } })
  })

  it('opens the book at the synced position', async () => {
    serveBook(aProgress({ locator: 'page:42' }))
    renderReader()
    expect(await screen.findByTestId('pdf-view')).toHaveTextContent('initial:page:42')
    expect(screen.getByRole('heading', { name: 'Dune' })).toBeInTheDocument()
  })

  it('prefers a newer unsent local position', async () => {
    serveBook(aProgress({ locator: 'page:42', updatedAt: '2026-01-01T00:00:00Z' }))
    localStorage.setItem(
      'dread.progressQueue',
      JSON.stringify({ b1: aProgress({ locator: 'page:50', updatedAt: '2026-06-01T00:00:00Z' }) }),
    )
    renderReader()
    expect(await screen.findByTestId('pdf-view')).toHaveTextContent('initial:page:50')
  })

  it('writes the reading position debounced', async () => {
    const puts = serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      act(() => {
        viewProps.current?.onLocation({
          locator: 'page:3',
          percentage: 0.03,
          page: 3,
          totalPages: 100,
        })
        viewProps.current?.onLocation({
          locator: 'page:4',
          percentage: 0.04,
          page: 4,
          totalPages: 100,
        })
      })
      await act(() => vi.advanceTimersByTimeAsync(1600))
    } finally {
      vi.useRealTimers()
    }
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).toMatchObject({
      locator: 'page:4',
      percentage: 0.04,
      device: 'Web',
      page: 4,
      totalPages: 100,
    })
    expect(Date.parse(puts[0]?.updatedAt ?? '')).not.toBeNaN()
  })

  it('jumps to a newer position from another device', async () => {
    const newer = aProgress({
      locator: 'page:42',
      percentage: 0.42,
      device: 'iPhone',
      updatedAt: '2099-01-01T00:00:00Z',
    })
    serveBook(null, () => HttpResponse.json(newer, { status: 409 }))
    renderReader()
    await screen.findByTestId('pdf-view')
    act(() => {
      viewProps.current?.onLocation({
        locator: 'page:5',
        percentage: 0.05,
        page: 5,
        totalPages: 100,
      })
    })
    expect(
      await screen.findByText('Synced from iPhone – page 42', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('pdf-view')).toHaveTextContent('jump:page:42')
  })

  it('goes back to the library', async () => {
    serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    await userEvent.click(screen.getByRole('link', { name: 'Back to library' }))
    expect(await screen.findByText('library home')).toBeInTheDocument()
  })

  it('goes back to the library on Escape', async () => {
    serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    await userEvent.keyboard('{Escape}')
    expect(await screen.findByText('library home')).toBeInTheDocument()
  })

  it('closes the reading settings on Escape before leaving the book', async () => {
    serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    const settings = screen.getByRole('button', { name: 'Reading settings' })
    await userEvent.click(settings)
    expect(settings).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(settings).toHaveAttribute('aria-expanded', 'false'))
    expect(screen.queryByText('library home')).not.toBeInTheDocument()
  })

  it('shows the page count', async () => {
    serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    act(() => {
      viewProps.current?.onLocation({
        locator: 'page:42',
        percentage: 0.1,
        page: 42,
        totalPages: 420,
      })
    })
    expect(await screen.findByText('Page 42 of 420 · 10%')).toBeInTheDocument()
  })

  it('opens the book details from the reader and closes them with Escape first', async () => {
    serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    await userEvent.click(screen.getByRole('button', { name: 'Book details' }))
    expect(await screen.findByRole('dialog', { name: 'Dune' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Dune' })).not.toBeInTheDocument(),
    )
    expect(screen.queryByText('library home')).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(await screen.findByText('library home')).toBeInTheDocument()
  })

  it('offers to mark the book as done on the last page', async () => {
    const patches: unknown[] = []
    serveBook(null)
    server.use(
      http.patch(`${BASE}/api/books/b1`, async ({ request }) => {
        const body = await request.json()
        patches.push(body)
        return HttpResponse.json(
          aBook({ id: 'b1', title: 'Dune', status: 'DONE', finishedAt: '2026-11-26T10:00:00Z' }),
        )
      }),
    )
    renderReader()
    await screen.findByTestId('pdf-view')
    expect(screen.queryByText('Finished?')).not.toBeInTheDocument()
    act(() => {
      viewProps.current?.onLocation({
        locator: 'page:100',
        percentage: 1,
        page: 100,
        totalPages: 100,
      })
    })
    const prompt = await screen.findByRole('status', { name: 'Finished?' })
    await userEvent.click(within(prompt).getByRole('button', { name: 'Mark as done' }))
    await waitFor(() => expect(patches).toEqual([{ status: 'DONE' }]))
    expect(await screen.findByText(/Marked as done/)).toBeInTheDocument()
  })

  it('marks positions reached through the scrubber as jumps', async () => {
    const puts = serveBook(null)
    renderReader()
    await screen.findByTestId('pdf-view')
    act(() => {
      viewProps.current?.onLocation({
        locator: 'page:1',
        percentage: 0.01,
        page: 1,
        totalPages: 100,
      })
    })
    const slider = await screen.findByRole('slider', { name: 'Position in book' })
    fireEvent.change(slider, { target: { value: '80' } })
    fireEvent.pointerUp(slider, { target: { value: '80' } })
    act(() => {
      viewProps.current?.onLocation({
        locator: 'page:80',
        percentage: 0.8,
        page: 80,
        totalPages: 100,
      })
    })
    await waitFor(() => expect(puts.some((p) => p.locator === 'page:80')).toBe(true), {
      timeout: 4000,
    })
    expect(puts.find((p) => p.locator === 'page:80')).toMatchObject({ jumped: true })
  })

  describe('quotes', () => {
    const rect = { top: 100, bottom: 120, left: 40, right: 200 }
    const fear = aQuote({ id: 'q1', anchor: 'pdf:12:0-24', note: 'for the fridge' })

    function select(clear = vi.fn()) {
      act(() => {
        viewProps.current?.onSelection({
          text: 'Fear is the mind-killer.',
          anchor: 'pdf:3:5-29',
          page: 3,
          rect,
          clear,
        })
      })
      return clear
    }

    it('loads the quotes of this book into the view', async () => {
      serveBook(null)
      const state = serveQuotes([fear])
      renderReader()
      await screen.findByTestId('pdf-view')
      await waitFor(() => expect(viewProps.current?.quotes.map((q) => q.id)).toEqual(['q1']))
      expect(state.lastQuery).toBe('b1')
    })

    it('saves the selected text as a quote and highlights it', async () => {
      serveBook(null)
      const state = serveQuotes([])
      renderReader()
      await screen.findByTestId('pdf-view')
      act(() => {
        viewProps.current?.onLocation({
          locator: 'page:3',
          percentage: 0.03,
          page: 3,
          totalPages: 100,
        })
      })
      const clear = select()
      await userEvent.click(screen.getByRole('button', { name: 'Save quote' }))
      await waitFor(() => expect(viewProps.current?.quotes).toHaveLength(1))
      expect(state.calls).toEqual([
        `create ${JSON.stringify({
          bookId: 'b1',
          text: 'Fear is the mind-killer.',
          anchor: 'pdf:3:5-29',
          page: 3,
          percentage: 0.03,
        })}`,
      ])
      expect(viewProps.current?.quotes[0]?.anchor).toBe('pdf:3:5-29')
      expect(clear).toHaveBeenCalled()
      expect(await screen.findByText('Quote saved')).toBeInTheDocument()
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Save quote' })).not.toBeInTheDocument(),
      )
    })

    it('hides the save action when the selection goes away', async () => {
      serveBook(null)
      serveQuotes([])
      renderReader()
      await screen.findByTestId('pdf-view')
      select()
      expect(screen.getByRole('button', { name: 'Save quote' })).toBeInTheDocument()
      act(() => viewProps.current?.onSelection(null))
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Save quote' })).not.toBeInTheDocument(),
      )
    })

    it('opens a highlight to edit its note', async () => {
      serveBook(null)
      const state = serveQuotes([fear])
      renderReader()
      await screen.findByTestId('pdf-view')
      await waitFor(() => expect(viewProps.current?.quotes).toHaveLength(1))
      act(() => viewProps.current?.onQuoteOpen('q1', rect))
      const popover = await screen.findByRole('dialog', { name: 'Quote' })
      expect(within(popover).getByText('Fear is the mind-killer.')).toBeInTheDocument()
      expect(within(popover).getByText('for the fridge')).toBeInTheDocument()
      await userEvent.click(within(popover).getByRole('button', { name: 'Edit note' }))
      const field = within(popover).getByLabelText('Note')
      await userEvent.clear(field)
      await userEvent.type(field, 'mantra')
      await userEvent.click(within(popover).getByRole('button', { name: 'Save note' }))
      expect(await within(popover).findByText('mantra')).toBeInTheDocument()
      expect(state.calls).toEqual(['note q1 "mantra"'])
      expect(viewProps.current?.quotes[0]?.note).toBe('mantra')
    })

    it('deletes a highlight from its popover', async () => {
      serveBook(null)
      const state = serveQuotes([fear])
      renderReader()
      await screen.findByTestId('pdf-view')
      await waitFor(() => expect(viewProps.current?.quotes).toHaveLength(1))
      act(() => viewProps.current?.onQuoteOpen('q1', rect))
      const popover = await screen.findByRole('dialog', { name: 'Quote' })
      await userEvent.click(within(popover).getByRole('button', { name: 'Delete' }))
      await userEvent.click(await within(popover).findByRole('button', { name: 'Yes, delete' }))
      await waitFor(() => expect(viewProps.current?.quotes).toHaveLength(0))
      expect(state.calls).toEqual(['delete q1'])
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Quote' })).not.toBeInTheDocument(),
      )
    })

    it('copies a highlight and closes the popover with Escape without leaving', async () => {
      const user = userEvent.setup()
      serveBook(null)
      serveQuotes([fear])
      renderReader()
      await screen.findByTestId('pdf-view')
      await waitFor(() => expect(viewProps.current?.quotes).toHaveLength(1))
      act(() => viewProps.current?.onQuoteOpen('q1', rect))
      const popover = await screen.findByRole('dialog', { name: 'Quote' })
      await user.click(within(popover).getByRole('button', { name: 'Copy' }))
      expect(await navigator.clipboard.readText()).toBe(
        '“Fear is the mind-killer.”\n— Dune, Frank Herbert',
      )
      await user.keyboard('{Escape}')
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Quote' })).not.toBeInTheDocument(),
      )
      expect(screen.queryByText('library home')).not.toBeInTheDocument()
    })

    it('jumps to the quote from a deep link', async () => {
      serveBook(aProgress({ locator: 'page:2' }))
      serveQuotes([fear])
      renderReader('/read/b1?quote=q1')
      await screen.findByTestId('pdf-view')
      act(() => viewProps.current?.onReady())
      await waitFor(() =>
        expect(screen.getByTestId('pdf-view')).toHaveTextContent('jump:pdf:12:0-24'),
      )
    })

    it('links to the quotes of this book', async () => {
      serveBook(null)
      serveQuotes([])
      renderReader()
      await screen.findByTestId('pdf-view')
      expect(screen.getByRole('link', { name: 'Quotes from this book' })).toHaveAttribute(
        'href',
        '/quotes?book=b1',
      )
    })
  })
})
