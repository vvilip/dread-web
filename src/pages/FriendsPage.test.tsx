import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { saveSession } from '../lib/session'
import { aFriend, aFriendRequest, aLoan, bob, phil } from '../test/fixtures'
import { renderAt } from '../test/render'
import { BASE, server, setupMockServer } from '../test/server'
import { serveSocial } from '../test/social'
import { FriendsPage } from './FriendsPage'

setupMockServer()

const eve = { id: 'u3', username: 'eve' }

function renderFriends() {
  return renderAt('/friends', {
    '/friends': <FriendsPage />,
    '/friends/:userId': <p>friend library</p>,
    '/': <p>library home</p>,
  })
}

function section(name: string) {
  return screen.findByRole('region', { name })
}

function row(container: HTMLElement, text: string) {
  const item = within(container).getByText(text).closest('li')
  if (!item) throw new Error(`no row for ${text}`)
  return within(item)
}

async function addFriend(username: string) {
  await userEvent.type(await screen.findByLabelText('Username'), username)
  await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
}

describe('FriendsPage', () => {
  beforeEach(() => {
    saveSession({ serverUrl: BASE, token: 'tok', user: phil })
  })

  it('sends a friend request by username', async () => {
    const social = serveSocial()
    server.use(
      http.post(`${BASE}/api/friends`, async ({ request }) => {
        expect(await request.json()).toEqual({ username: 'bob' })
        const sent = aFriendRequest({ id: 'r1', user: bob })
        social.friends.outgoing = [sent]
        return HttpResponse.json(sent, { status: 201 })
      }),
    )
    renderFriends()
    await addFriend('bob')
    expect(await screen.findByText('Request sent to bob')).toBeInTheDocument()
    expect(within(await section('Sent requests')).getByText('bob')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toHaveValue('')
  })

  it('becomes friends right away when they had already asked', async () => {
    const social = serveSocial()
    server.use(
      http.post(`${BASE}/api/friends`, () => {
        social.friends.friends = [aFriend()]
        return HttpResponse.json(aFriend(), { status: 200 })
      }),
    )
    renderFriends()
    await addFriend('bob')
    expect(await screen.findByText('You and bob are now friends')).toBeInTheDocument()
    expect(
      await within(await section('Friends')).findByRole('link', { name: 'bob' }),
    ).toHaveAttribute('href', '/friends/u2')
  })

  it.each([
    [404, 'No user with that name'],
    [409, 'You are already friends or a request is pending'],
    [400, "You can't add yourself"],
  ])('explains a %i when adding a friend', async (status, message) => {
    serveSocial()
    server.use(
      http.post(`${BASE}/api/friends`, () => HttpResponse.json({ error: 'x' }, { status })),
    )
    renderFriends()
    await addFriend('someone')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Username')).toHaveValue('someone')
  })

  it('accepts and declines incoming friend requests', async () => {
    const social = serveSocial({
      friends: {
        friends: [],
        incoming: [
          aFriendRequest({ id: 'r1', user: bob }),
          aFriendRequest({ id: 'r2', user: eve }),
        ],
        outgoing: [],
      },
    })
    renderFriends()
    const requests = await section('Friend requests')
    await userEvent.click(row(requests, 'bob').getByRole('button', { name: 'Accept' }))
    expect(
      await within(await section('Friends')).findByRole('link', { name: 'bob' }),
    ).toBeInTheDocument()
    await userEvent.click(
      row(await section('Friend requests'), 'eve').getByRole('button', { name: 'Decline' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Friend requests' })).not.toBeInTheDocument(),
    )
    expect(social.calls).toEqual(['accept-friend r1', 'delete-request r2'])
  })

  it('withdraws a sent friend request', async () => {
    const social = serveSocial({
      friends: { friends: [], incoming: [], outgoing: [aFriendRequest({ id: 'r9', user: eve })] },
    })
    renderFriends()
    await userEvent.click(
      row(await section('Sent requests'), 'eve').getByRole('button', { name: 'Withdraw' }),
    )
    await waitFor(() => expect(social.calls).toEqual(['delete-request r9']))
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Sent requests' })).not.toBeInTheDocument(),
    )
  })

  it('accepts and declines loan requests', async () => {
    const social = serveSocial({
      friends: { friends: [aFriend()], incoming: [], outgoing: [] },
      loans: {
        incoming: [
          aLoan({ id: 'l1', owner: phil, borrower: bob }),
          aLoan({ id: 'l2', owner: phil, borrower: eve, book: null }),
        ],
        outgoing: [],
      },
    })
    renderFriends()
    const requests = await section('Loan requests')
    expect(row(requests, 'Dune').getByText('requested by bob')).toBeInTheDocument()
    expect(row(requests, 'Whole library').getByText('requested by eve')).toBeInTheDocument()
    await userEvent.click(row(requests, 'Dune').getByRole('button', { name: 'Accept' }))
    const lent = await section('Lent out')
    expect(row(lent, 'Dune').getByText('lent to bob')).toBeInTheDocument()
    await userEvent.click(
      row(await section('Loan requests'), 'Whole library').getByRole('button', {
        name: 'Decline',
      }),
    )
    await waitFor(() => expect(social.calls).toEqual(['accept-loan l1', 'end-loan l2']))
  })

  it('revokes a lent book after confirming', async () => {
    const social = serveSocial({
      loans: { incoming: [aLoan({ id: 'l1', borrower: bob, status: 'ACTIVE' })], outgoing: [] },
    })
    renderFriends()
    const lent = await section('Lent out')
    await userEvent.click(row(lent, 'Dune').getByRole('button', { name: 'Revoke' }))
    expect(await row(lent, 'Dune').findByText('bob loses access to “Dune”.')).toBeInTheDocument()
    expect(social.calls).toEqual([])
    await userEvent.click(row(lent, 'Dune').getByRole('button', { name: 'Yes, revoke' }))
    await waitFor(() => expect(social.calls).toEqual(['end-loan l1']))
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Lent out' })).not.toBeInTheDocument(),
    )
  })

  it('withdraws a pending borrow request and returns borrowed books', async () => {
    const social = serveSocial({
      loans: {
        incoming: [],
        outgoing: [
          aLoan({ id: 'p1', owner: bob, borrower: phil }),
          aLoan({ id: 'a1', owner: eve, borrower: phil, book: null, status: 'ACTIVE' }),
        ],
      },
    })
    renderFriends()
    const borrowed = await section('Borrowed')
    expect(row(borrowed, 'Dune').getByText('from bob · Pending')).toBeInTheDocument()
    await userEvent.click(row(borrowed, 'Dune').getByRole('button', { name: 'Withdraw' }))
    await waitFor(() => expect(social.calls).toEqual(['end-loan p1']))

    const library = row(await section('Borrowed'), 'Whole library')
    await userEvent.click(library.getByRole('button', { name: 'Return' }))
    expect(
      await library.findByText('Returns every book you borrowed from eve. Your progress is kept.'),
    ).toBeInTheDocument()
    await userEvent.click(library.getByRole('button', { name: 'Yes, return' }))
    await waitFor(() => expect(social.calls).toEqual(['end-loan p1', 'end-loan a1']))
  })

  it('lists friends, links to their library and unfriends after confirming', async () => {
    const social = serveSocial({
      friends: {
        friends: [aFriend(), aFriend({ id: 'u3', username: 'eve' })],
        incoming: [],
        outgoing: [],
      },
    })
    renderFriends()
    const friends = await section('Friends')
    expect(within(friends).getByRole('link', { name: 'eve' })).toHaveAttribute(
      'href',
      '/friends/u3',
    )
    await userEvent.click(row(friends, 'bob').getByRole('button', { name: 'Unfriend' }))
    expect(
      await row(friends, 'bob').findByText(
        'Ends all loans between you and bob, in both directions.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(row(friends, 'bob').getByRole('button', { name: 'Yes, unfriend' }))
    await waitFor(() => expect(social.calls).toEqual(['unfriend u2']))
    await waitFor(() =>
      expect(within(friends).queryByRole('link', { name: 'bob' })).not.toBeInTheDocument(),
    )
  })

  it('invites to add someone when there are no friends yet', async () => {
    serveSocial()
    renderFriends()
    expect(
      await within(await section('Friends')).findByText(
        'No friends yet. Add someone by their username.',
      ),
    ).toBeInTheDocument()
  })
})
