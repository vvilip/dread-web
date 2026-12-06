import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { saveSession } from '../lib/session'
import { aQuote, phil } from '../test/fixtures'
import { serveQuotes } from '../test/quotes'
import { renderAt } from '../test/render'
import { BASE, setupMockServer } from '../test/server'
import { QuotesPage } from './QuotesPage'

setupMockServer()

const fear = aQuote({
  id: 'q1',
  text: 'Fear is the mind-killer.',
  note: 'for the fridge',
  page: 12,
  createdAt: '2026-11-20T10:00:00Z',
})
const spice = aQuote({ id: 'q2', text: 'The spice must flow.', page: 80 })
const shrike = aQuote({
  id: 'q3',
  bookId: null,
  bookTitle: 'Hyperion',
  bookAuthor: 'Dan Simmons',
  text: 'Fear the Shrike.',
  readable: false,
  page: null,
})

function renderQuotes(path = '/quotes') {
  return renderAt(path, {
    '/quotes': <QuotesPage />,
    '/read/:id': <p>reader</p>,
    '/': <p>library home</p>,
  })
}

function card(text: string) {
  const item = screen.getByText(text).closest('li')
  if (!item) throw new Error(`no card for ${text}`)
  return within(item)
}

describe('QuotesPage', () => {
  beforeEach(() => {
    saveSession({ serverUrl: BASE, token: 'tok', user: phil })
  })

  it('lists quotes newest first with their book, page and note', async () => {
    serveQuotes([fear, spice, shrike])
    renderQuotes()
    const list = await screen.findByRole('list', { name: 'Quotes' })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('blockquote')?.textContent)).toEqual([
      'Fear is the mind-killer.',
      'The spice must flow.',
      'Fear the Shrike.',
    ])
    const first = card('Fear is the mind-killer.')
    expect(first.getByText('Dune')).toBeInTheDocument()
    expect(first.getByText(/Frank Herbert/)).toBeInTheDocument()
    expect(first.getByText(/Page 12/)).toBeInTheDocument()
    expect(first.getByText('for the fridge')).toBeInTheDocument()
  })

  it('opens a readable quote in its book', async () => {
    serveQuotes([fear])
    renderQuotes()
    await screen.findByText('Fear is the mind-killer.')
    const link = card('Fear is the mind-killer.').getByRole('link', { name: 'Open in book' })
    expect(link).toHaveAttribute('href', '/read/b1?quote=q1')
    await userEvent.click(link)
    expect(await screen.findByText('reader')).toBeInTheDocument()
  })

  it('marks quotes whose book is gone', async () => {
    serveQuotes([shrike])
    renderQuotes()
    await screen.findByText('Fear the Shrike.')
    const gone = card('Fear the Shrike.')
    expect(gone.getByText('Book no longer available')).toBeInTheDocument()
    expect(gone.queryByRole('link', { name: 'Open in book' })).not.toBeInTheDocument()
  })

  it('filters by book and searches the text', async () => {
    serveQuotes([fear, spice, shrike])
    renderQuotes()
    await screen.findByText('Fear is the mind-killer.')
    await userEvent.selectOptions(screen.getByLabelText('Book'), 'Hyperion')
    await waitFor(() =>
      expect(screen.queryByText('Fear is the mind-killer.')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Fear the Shrike.')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Book'), 'All books')
    await userEvent.type(screen.getByLabelText('Search quotes'), 'fear')
    expect(screen.getByText('Fear is the mind-killer.')).toBeInTheDocument()
    expect(screen.getByText('Fear the Shrike.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('The spice must flow.')).not.toBeInTheDocument())
    await userEvent.type(screen.getByLabelText('Search quotes'), 'nothing like this')
    expect(screen.getByText('No quotes match your search.')).toBeInTheDocument()
  })

  it('preselects the book from the address', async () => {
    serveQuotes([fear, shrike])
    renderQuotes('/quotes?book=b1')
    await screen.findByText('Fear is the mind-killer.')
    expect(screen.queryByText('Fear the Shrike.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Book')).toHaveValue('b1')
  })

  it('copies a quote', async () => {
    const user = userEvent.setup()
    serveQuotes([fear])
    renderQuotes()
    await screen.findByText('Fear is the mind-killer.')
    await user.click(card('Fear is the mind-killer.').getByRole('button', { name: 'Copy' }))
    expect(await navigator.clipboard.readText()).toBe(
      '“Fear is the mind-killer.”\n— Dune, Frank Herbert',
    )
    expect(await screen.findByText('Quote copied')).toBeInTheDocument()
  })

  it('edits the note', async () => {
    const state = serveQuotes([fear])
    renderQuotes()
    await screen.findByText('Fear is the mind-killer.')
    await userEvent.click(
      card('Fear is the mind-killer.').getByRole('button', { name: 'Edit note' }),
    )
    const field = screen.getByLabelText('Note')
    expect(field).toHaveValue('for the fridge')
    await userEvent.clear(field)
    await userEvent.type(field, 'read aloud')
    await userEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(await screen.findByText('read aloud')).toBeInTheDocument()
    expect(state.calls).toEqual(['note q1 "read aloud"'])
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument()
  })

  it('deletes a quote after confirmation', async () => {
    const state = serveQuotes([fear, spice])
    renderQuotes()
    await screen.findByText('Fear is the mind-killer.')
    await userEvent.click(card('Fear is the mind-killer.').getByRole('button', { name: 'Delete' }))
    expect(state.calls).toEqual([])
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete' }))
    await waitFor(() =>
      expect(screen.queryByText('Fear is the mind-killer.')).not.toBeInTheDocument(),
    )
    expect(state.calls).toEqual(['delete q1'])
    expect(screen.getByText('The spice must flow.')).toBeInTheDocument()
  })

  it('explains how to save quotes when there are none', async () => {
    serveQuotes([])
    renderQuotes()
    expect(await screen.findByRole('heading', { name: 'No quotes yet' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Search quotes')).not.toBeInTheDocument()
  })

  it('goes back to the library', async () => {
    serveQuotes([])
    renderQuotes()
    await userEvent.click(await screen.findByRole('link', { name: 'Back to library' }))
    expect(await screen.findByText('library home')).toBeInTheDocument()
  })
})
