import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveSession } from '../lib/session'
import type { Book } from '../lib/types'
import { aBook, aFriendRequest, aLoan, aProgress, bob, phil } from '../test/fixtures'
import { renderAt } from '../test/render'
import { BASE, server, setupMockServer } from '../test/server'
import { serveSocial } from '../test/social'
import { LibraryPage } from './LibraryPage'

vi.mock('../lib/covers', () => ({ renderCover: vi.fn(async () => null) }))

setupMockServer()

const dune = aBook({
  id: 'dune',
  title: 'Dune',
  author: 'Frank Herbert',
  status: 'READING',
  pageCount: 412,
  progress: aProgress({ locator: 'page:42', percentage: 0.3, updatedAt: '2026-11-20T10:00:00Z' }),
})
const neuromancer = aBook({ id: 'neuro', title: 'Neuromancer', author: 'William Gibson' })

const patches: Partial<Book>[] = []

function serveBooks(initial: Book[]) {
  patches.length = 0
  let books = [...initial]
  server.use(
    http.get(`${BASE}/api/books`, () => HttpResponse.json(books)),
    http.delete(`${BASE}/api/books/:id`, ({ params }) => {
      books = books.filter((b) => b.id !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
    http.patch(`${BASE}/api/books/:id`, async ({ params, request }) => {
      const patch = (await request.json()) as Partial<Book>
      patches.push(patch)
      const finishedAt =
        patch.status === undefined
          ? undefined
          : patch.status === 'DONE'
            ? '2026-11-26T10:00:00Z'
            : null
      const rating = patch.rating === 0 ? { rating: null } : {}
      books = books.map((b) =>
        b.id === params.id
          ? { ...b, ...patch, ...rating, ...(finishedAt === undefined ? {} : { finishedAt }) }
          : b,
      )
      return HttpResponse.json(books.find((b) => b.id === params.id))
    }),
    http.post(`${BASE}/api/books`, () => {
      const created = aBook({ id: 'new', title: 'Snow Crash', author: null })
      books = [...books, created]
      return HttpResponse.json(created, { status: 201 })
    }),
  )
}

function renderLibrary() {
  return renderAt('/', {
    '/': <LibraryPage />,
    '/read/:id': <p>reader open</p>,
    '/connect': <p>connect page</p>,
    '/friends': <p>friends page</p>,
  })
}

describe('LibraryPage', () => {
  beforeEach(() => {
    saveSession({ serverUrl: BASE, token: 'tok', user: { id: 'u1', username: 'phil' } })
  })

  it('shows the shelf and the book to continue', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    const hero = await screen.findByRole('region', { name: 'Continue reading' })
    expect(within(hero).getByRole('heading', { name: 'Dune' })).toBeInTheDocument()
    const open = within(hero).getByRole('link', { name: 'Continue Dune at page 42' })
    expect(open).toHaveAttribute('href', '/read/dune')
    expect(open.querySelector('.cover--hero')).not.toBeNull()
    expect(within(hero).getAllByRole('link')).toHaveLength(1)
    expect(within(hero).queryByText(/Resume/)).not.toBeInTheDocument()
    const shelf = screen.getByRole('list', { name: 'Books' })
    expect(within(shelf).getAllByRole('listitem')).toHaveLength(1)
  })

  it('opens a centered search from the header button and opens the chosen book', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    await screen.findByRole('list', { name: 'Books' })
    await userEvent.click(screen.getByRole('button', { name: 'Search books' }))
    const dialog = await screen.findByRole('dialog', { name: 'Search' })
    const input = within(dialog).getByRole('combobox', { name: 'Search books' })
    expect(input).toHaveFocus()
    await userEvent.type(input, 'gibson')
    await waitFor(() => expect(within(dialog).getAllByRole('option')).toHaveLength(1))
    expect(within(dialog).getByRole('option', { name: /Neuromancer/ })).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Books' })).getAllByRole('listitem'),
    ).toHaveLength(1)
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('reader open')).toBeInTheDocument()
  })

  it('opens search with Cmd+K and closes it with Escape', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    await screen.findByRole('list', { name: 'Books' })
    await userEvent.keyboard('{Meta>}k{/Meta}')
    expect(await screen.findByRole('dialog', { name: 'Search' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Search' })).not.toBeInTheDocument(),
    )
  })

  it('moves the search selection with the arrow keys', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    await screen.findByRole('list', { name: 'Books' })
    await userEvent.click(screen.getByRole('button', { name: 'Search books' }))
    const dialog = await screen.findByRole('dialog', { name: 'Search' })
    const options = within(dialog).getAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowDown}')
    expect(within(dialog).getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(within(dialog).getByRole('option', { name: /Dune/ }))
    expect(await screen.findByText('reader open')).toBeInTheDocument()
  })

  it('tells when nothing matches the search', async () => {
    serveBooks([dune])
    renderLibrary()
    await screen.findByRole('list', { name: 'Books' })
    await userEvent.click(screen.getByRole('button', { name: 'Search books' }))
    await userEvent.type(screen.getByRole('combobox', { name: 'Search books' }), 'zzz')
    expect(await screen.findByText('Nothing matches “zzz”')).toBeInTheDocument()
  })

  it('invites an upload when the library is empty', async () => {
    serveBooks([])
    renderLibrary()
    expect(await screen.findByText('Your library is empty')).toBeInTheDocument()
  })

  it('shows the details of a book in progress', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Dune' }))
    const dialog = screen.getByRole('dialog', { name: 'Dune' })
    expect(within(dialog).getByText('Frank Herbert', { selector: 'p' })).toBeInTheDocument()
    expect(within(dialog).getByText('PDF')).toBeInTheDocument()
    expect(within(dialog).getByText('2 KB')).toBeInTheDocument()
    expect(within(dialog).getByText('Page 42 of 412 · 30%')).toBeInTheDocument()
    expect(within(dialog).getByText(/on Web/)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Continue reading' })).toHaveAttribute(
      'href',
      '/read/dune',
    )
  })

  it('shows the details of an unread book', async () => {
    serveBooks([neuromancer])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Neuromancer' }))
    const dialog = screen.getByRole('dialog', { name: 'Neuromancer' })
    expect(within(dialog).getByText('Not started')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Start reading' })).toHaveAttribute(
      'href',
      '/read/neuro',
    )
  })

  it('renames a book', async () => {
    serveBooks([neuromancer])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Neuromancer' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Edit details' }))
    const title = await within(dialog).findByLabelText('Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Neuromancer (1984)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('link', { name: /Neuromancer \(1984\)/ })).toBeInTheDocument()
  })

  it('deletes a book after confirming', async () => {
    serveBooks([dune, neuromancer])
    renderLibrary()
    await userEvent.click(await screen.findByRole('tab', { name: 'All 2' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Neuromancer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit details' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete book' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete for good' }))
    const shelf = screen.getByRole('list', { name: 'Books' })
    await waitFor(() =>
      expect(within(shelf).queryByRole('link', { name: /Neuromancer/ })).not.toBeInTheDocument(),
    )
  })

  it('uploads a picked file and adds it to the shelf', async () => {
    serveBooks([dune])
    renderLibrary()
    await screen.findByRole('list', { name: 'Books' })
    const file = new File(['%PDF-1.7'], 'snow-crash.pdf', { type: 'application/pdf' })
    await userEvent.upload(screen.getByLabelText('Add books'), file)
    expect(await screen.findByRole('link', { name: /Snow Crash/ })).toBeInTheDocument()
  })

  it('signs out', async () => {
    serveBooks([])
    server.use(http.post(`${BASE}/api/auth/logout`, () => new HttpResponse(null, { status: 204 })))
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Account and settings' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('connect page')).toBeInTheDocument()
  })

  it('groups the library into shelves', async () => {
    const done = aBook({
      id: 'done',
      title: 'Hyperion',
      status: 'DONE',
      finishedAt: '2026-10-01T00:00:00Z',
    })
    serveBooks([dune, neuromancer, done])
    renderLibrary()
    const shelves = await screen.findByRole('tablist', { name: 'Shelves' })
    expect(within(shelves).getByRole('tab', { name: 'Reading 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await userEvent.click(within(shelves).getByRole('tab', { name: 'Done 1' }))
    const shelf = screen.getByRole('list', { name: 'Books' })
    await waitFor(() => expect(within(shelf).getAllByRole('listitem')).toHaveLength(1))
    expect(within(shelf).getByRole('link', { name: /Hyperion/ })).toBeInTheDocument()
    await userEvent.click(within(shelves).getByRole('tab', { name: 'Planned 1' }))
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Books' })).getByRole('link', {
          name: /Neuromancer/,
        }),
      ).toBeInTheDocument(),
    )
  })

  it('marks a book as finished from the details', async () => {
    serveBooks([dune])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Dune' }))
    const dialog = screen.getByRole('dialog', { name: 'Dune' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as finished' }))
    expect(
      await within(dialog).findByRole('button', { name: 'Mark as unfinished' }),
    ).toBeInTheDocument()
    expect(patches).toContainEqual({ status: 'DONE' })
    expect(within(dialog).getByText('Finished')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as unfinished' }))
    await waitFor(() => expect(patches).toContainEqual({ status: 'READING' }))
  })

  it('moves a book to another shelf from the details', async () => {
    serveBooks([dune])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Dune' }))
    const dialog = screen.getByRole('dialog', { name: 'Dune' })
    const picker = within(dialog).getByRole('radiogroup', { name: 'Shelf' })
    expect(within(picker).getByRole('radio', { name: 'Reading' })).toBeChecked()
    await userEvent.click(within(picker).getByRole('radio', { name: 'Planned' }))
    await waitFor(() => expect(patches).toContainEqual({ status: 'PLANNED' }))
    await waitFor(() =>
      expect(within(picker).getByRole('radio', { name: 'Planned' })).toBeChecked(),
    )
  })

  it('sorts the shelf by rating and remembers the choice', async () => {
    serveBooks([
      aBook({ id: 'a', title: 'Okay', rating: 3 }),
      aBook({ id: 'b', title: 'Unrated' }),
      aBook({ id: 'c', title: 'Great', rating: 5 }),
    ])
    renderLibrary()
    await screen.findByRole('button', { name: 'Details for Okay' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort' }), 'RATING')
    const order = screen
      .getAllByRole('button', { name: /^Details for / })
      .map((button) => button.getAttribute('aria-label'))
    expect(order).toEqual(['Details for Great', 'Details for Okay', 'Details for Unrated'])
    expect(JSON.parse(localStorage.getItem('dread.settings') ?? '{}')).toMatchObject({
      librarySort: 'RATING',
    })
  })

  it('rates a book from the details and clears the rating again', async () => {
    serveBooks([dune])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Dune' }))
    const dialog = screen.getByRole('dialog', { name: 'Dune' })
    const stars = within(dialog).getByRole('radiogroup', { name: 'Rating' })
    await userEvent.click(within(stars).getByRole('radio', { name: '4 stars' }))
    await waitFor(() => expect(patches).toContainEqual({ rating: 4 }))
    await waitFor(() => expect(within(stars).getByRole('radio', { name: '4 stars' })).toBeChecked())
    await userEvent.click(within(stars).getByRole('radio', { name: '4 stars' }))
    await waitFor(() => expect(patches).toContainEqual({ rating: 0 }))
    await waitFor(() =>
      expect(within(stars).getByRole('radio', { name: '4 stars' })).not.toBeChecked(),
    )
  })

  it('hides an own book from friends', async () => {
    serveBooks([dune])
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Dune' }))
    const dialog = screen.getByRole('dialog', { name: 'Dune' })
    await userEvent.click(within(dialog).getByRole('switch', { name: /Private/ }))
    await waitFor(() => expect(patches).toContainEqual({ private: true }))
    await waitFor(() =>
      expect(within(dialog).getByRole('switch', { name: /Private/ })).toBeChecked(),
    )
  })

  it('marks a private book with a small lock only', async () => {
    serveBooks([{ ...dune, private: true }])
    renderLibrary()
    const item = (await screen.findByText('Dune', { selector: '.tile__title' })).closest('li')
    if (!item) throw new Error('no tile for Dune')
    expect(within(item).getByRole('img', { name: 'Private' })).toBeInTheDocument()
    expect(within(item).queryByText('Private')).not.toBeInTheDocument()
  })

  it('links to the statistics', async () => {
    serveBooks([dune])
    renderLibrary()
    expect(await screen.findByRole('link', { name: 'Statistics' })).toHaveAttribute(
      'href',
      '/stats',
    )
  })

  it('links to the quotes from the top bar and the account menu', async () => {
    serveBooks([])
    renderLibrary()
    expect(await screen.findByRole('link', { name: 'Quotes' })).toHaveAttribute('href', '/quotes')
    await userEvent.click(screen.getByRole('button', { name: 'Account and settings' }))
    expect(screen.getAllByRole('link', { name: 'Quotes' })).toHaveLength(2)
  })

  describe('friends and borrowed books', () => {
    const borrowed = aBook({ id: 'lent', title: 'Hyperion', owner: bob })

    it('links to friends with a badge for pending requests', async () => {
      serveBooks([dune])
      serveSocial({
        friends: { friends: [], incoming: [aFriendRequest()], outgoing: [] },
        loans: { incoming: [aLoan(), aLoan({ status: 'ACTIVE' })], outgoing: [] },
      })
      renderLibrary()
      const link = await screen.findByRole('link', { name: 'Friends, 2 pending' })
      expect(link).toHaveAttribute('href', '/friends')
      expect(within(link).getByText('2')).toBeInTheDocument()
    })

    it('links to friends from the account menu', async () => {
      serveBooks([])
      renderLibrary()
      expect(await screen.findByRole('link', { name: 'Friends' })).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Account and settings' }))
      expect(screen.getAllByRole('link', { name: 'Friends' })).toHaveLength(2)
    })

    it('marks borrowed books with their owner', async () => {
      serveBooks([dune, borrowed])
      renderLibrary()
      await userEvent.click(await screen.findByRole('tab', { name: 'All 2' }))
      const shelf = screen.getByRole('list', { name: 'Books' })
      expect(within(shelf).getByText('from bob')).toBeInTheDocument()
      expect(within(shelf).getAllByText(/^from /)).toHaveLength(1)
    })

    it('offers return instead of editing for a borrowed book', async () => {
      serveBooks([borrowed])
      const social = serveSocial({
        loans: {
          incoming: [],
          outgoing: [
            aLoan({
              id: 'l1',
              owner: bob,
              borrower: phil,
              book: { ...borrowed, format: 'PDF' },
              status: 'ACTIVE',
            }),
          ],
        },
      })
      renderLibrary()
      await userEvent.click(await screen.findByRole('button', { name: 'Details for Hyperion' }))
      const dialog = screen.getByRole('dialog', { name: 'Hyperion' })
      expect(within(dialog).getByText('from bob')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument()
      expect(within(dialog).getByRole('radiogroup', { name: 'Shelf' })).toBeInTheDocument()
      expect(within(dialog).getByRole('radiogroup', { name: 'Rating' })).toBeInTheDocument()
      expect(within(dialog).queryByRole('switch', { name: /Private/ })).not.toBeInTheDocument()
      await userEvent.click(await within(dialog).findByRole('button', { name: 'Return' }))
      expect(
        await within(dialog).findByText('“Hyperion” leaves your library. Your progress is kept.'),
      ).toBeInTheDocument()
      server.use(http.get(`${BASE}/api/books`, () => HttpResponse.json([])))
      await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, return' }))
      await waitFor(() => expect(social.calls).toEqual(['end-loan l1']))
      expect(await screen.findByText('Your library is empty')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('warns that returning a whole-library loan returns every book of that owner', async () => {
      serveBooks([borrowed])
      serveSocial({
        loans: {
          incoming: [],
          outgoing: [aLoan({ owner: bob, borrower: phil, book: null, status: 'ACTIVE' })],
        },
      })
      renderLibrary()
      await userEvent.click(await screen.findByRole('button', { name: 'Details for Hyperion' }))
      const dialog = screen.getByRole('dialog', { name: 'Hyperion' })
      await userEvent.click(await within(dialog).findByRole('button', { name: 'Return' }))
      expect(
        await within(dialog).findByText(
          'Returns every book you borrowed from bob. Your progress is kept.',
        ),
      ).toBeInTheDocument()
    })
  })
})
