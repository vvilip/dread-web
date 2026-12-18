import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { saveSession } from '../lib/session'
import { aFriend, aFriendBook, aLoan, bob, phil } from '../test/fixtures'
import { renderAt } from '../test/render'
import { BASE, setupMockServer } from '../test/server'
import { serveSocial } from '../test/social'
import { FriendLibraryPage } from './FriendLibraryPage'

setupMockServer()

const friends = { friends: [aFriend()], incoming: [], outgoing: [] }

function renderFriendLibrary(userId = 'u2') {
  return renderAt(`/friends/${userId}`, {
    '/friends/:userId': <FriendLibraryPage />,
    '/friends': <p>friends page</p>,
    '/read/:id': <p>reader open</p>,
  })
}

function tile(title: string) {
  const item = screen.getByText(title, { selector: '.tile__title' }).closest('li')
  if (!item) throw new Error(`no tile for ${title}`)
  return within(item)
}

describe('FriendLibraryPage', () => {
  beforeEach(() => {
    saveSession({ serverUrl: BASE, token: 'tok', user: phil })
  })

  it("shows the friend's books with an action per access state", async () => {
    serveSocial({
      friends,
      books: {
        u2: [
          aFriendBook({ id: 'b1', title: 'Dune' }),
          aFriendBook({ id: 'b2', title: 'Hyperion', access: 'REQUESTED' }),
          aFriendBook({ id: 'b3', title: 'Neuromancer', access: 'BORROWED' }),
        ],
      },
    })
    renderFriendLibrary()
    expect(await screen.findByRole('heading', { name: "bob's library" })).toBeInTheDocument()
    const grid = await screen.findByRole('list', { name: 'Books' })
    expect(within(grid).getAllByRole('listitem')).toHaveLength(3)
    expect(tile('Dune').getByRole('button', { name: 'Request to borrow' })).toBeInTheDocument()
    expect(tile('Hyperion').getByText('Requested')).toBeInTheDocument()
    expect(tile('Neuromancer').getByRole('link', { name: 'Read' })).toHaveAttribute(
      'href',
      '/read/b3',
    )
  })

  it("shows the friend's reading activity as a heatmap", async () => {
    const yesterday = new Date(Date.now() - 86_400_000)
    const date = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
    serveSocial({
      friends,
      books: { u2: [aFriendBook({ id: 'b1', title: 'Dune' })] },
      activity: { u2: [{ date, pages: 23, seconds: 1800 }] },
    })
    renderFriendLibrary()
    const heatmap = await screen.findByRole('figure', { name: 'Pages read per day' })
    expect(within(heatmap).getByLabelText(/^23 pages on /)).toHaveAttribute('data-level')
  })

  it('requests a book and can withdraw the request', async () => {
    const social = serveSocial({
      friends,
      books: { u2: [aFriendBook({ id: 'b1', title: 'Dune' })] },
    })
    renderFriendLibrary()
    await screen.findByRole('list', { name: 'Books' })
    await userEvent.click(tile('Dune').getByRole('button', { name: 'Request to borrow' }))
    expect(await tile('Dune').findByText('Requested')).toBeInTheDocument()
    expect(social.calls).toEqual(['request-loan {"bookId":"b1"}'])
    const loanId = social.loans.outgoing[0]?.id
    await userEvent.click(tile('Dune').getByRole('button', { name: 'Withdraw' }))
    await waitFor(() => expect(social.calls).toContain(`end-loan ${loanId}`))
    expect(
      await tile('Dune').findByRole('button', { name: 'Request to borrow' }),
    ).toBeInTheDocument()
  })

  it('requests the whole library and reflects its state', async () => {
    const social = serveSocial({ friends, books: { u2: [aFriendBook({ id: 'b1' })] } })
    renderFriendLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Request whole library' }))
    expect(await screen.findByText('Whole library requested')).toBeInTheDocument()
    expect(social.calls).toEqual(['request-loan {"ownerId":"u2"}'])
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw library request' }))
    expect(await screen.findByRole('button', { name: 'Request whole library' })).toBeInTheDocument()
  })

  it('shows when the whole library is already borrowed', async () => {
    serveSocial({
      friends,
      loans: {
        incoming: [],
        outgoing: [aLoan({ owner: bob, borrower: phil, book: null, status: 'ACTIVE' })],
      },
      books: { u2: [aFriendBook({ access: 'BORROWED' })] },
    })
    renderFriendLibrary()
    expect(await screen.findByText('You borrow the whole library')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Request whole library' })).not.toBeInTheDocument()
  })

  it('explains when the person is not a friend', async () => {
    serveSocial({ friends })
    renderFriendLibrary('u9')
    expect(
      await screen.findByText("This library isn't available. You need to be friends first."),
    ).toBeInTheDocument()
  })

  it('tells when the friend has no books', async () => {
    serveSocial({ friends, books: { u2: [] } })
    renderFriendLibrary()
    expect(await screen.findByText('bob has no books yet.')).toBeInTheDocument()
  })
})
