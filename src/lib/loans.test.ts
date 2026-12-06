import { describe, expect, it } from 'vitest'
import { aBook, aFriendRequest, aLoan, bob, phil } from '../test/fixtures'
import { bookLoanFor, libraryLoanFrom, pendingRequestCount, returnLoanFor } from './loans'

const friends = { friends: [], incoming: [aFriendRequest()], outgoing: [aFriendRequest()] }

describe('pendingRequestCount', () => {
  it('counts incoming friend requests and pending incoming loans', () => {
    const loans = {
      incoming: [aLoan(), aLoan({ status: 'ACTIVE' }), aLoan()],
      outgoing: [aLoan({ owner: bob, borrower: phil })],
    }
    expect(pendingRequestCount(friends, loans)).toBe(3)
  })

  it('is zero before anything loaded', () => {
    expect(pendingRequestCount(null, null)).toBe(0)
  })
})

describe('returnLoanFor', () => {
  const borrowed = aBook({ id: 'dune', owner: bob })

  it('prefers the loan of that very book', () => {
    const library = aLoan({ id: 'lib', owner: bob, borrower: phil, book: null, status: 'ACTIVE' })
    const single = aLoan({ id: 'single', owner: bob, borrower: phil, status: 'ACTIVE' })
    expect(returnLoanFor(borrowed, { incoming: [], outgoing: [library, single] })?.id).toBe(
      'single',
    )
  })

  it("falls back to the whole-library loan of the book's owner", () => {
    const library = aLoan({ id: 'lib', owner: bob, borrower: phil, book: null, status: 'ACTIVE' })
    const other = aLoan({
      id: 'other',
      owner: { id: 'u3', username: 'eve' },
      borrower: phil,
      book: null,
      status: 'ACTIVE',
    })
    expect(returnLoanFor(borrowed, { incoming: [], outgoing: [other, library] })?.id).toBe('lib')
  })

  it('ignores pending loans and own books', () => {
    const pending = aLoan({ owner: bob, borrower: phil })
    expect(returnLoanFor(borrowed, { incoming: [], outgoing: [pending] })).toBeNull()
    expect(returnLoanFor(aBook({ id: 'dune' }), { incoming: [], outgoing: [] })).toBeNull()
    expect(returnLoanFor(borrowed, null)).toBeNull()
  })
})

describe('outgoing loan lookups', () => {
  const library = aLoan({ id: 'lib', owner: bob, borrower: phil, book: null })
  const single = aLoan({ id: 'single', owner: bob, borrower: phil })
  const loans = { incoming: [aLoan({ book: null, owner: bob })], outgoing: [library, single] }

  it('finds the library loan from an owner', () => {
    expect(libraryLoanFrom('u2', loans)?.id).toBe('lib')
    expect(libraryLoanFrom('u3', loans)).toBeNull()
  })

  it('finds the loan of a book', () => {
    expect(bookLoanFor('dune', loans)?.id).toBe('single')
    expect(bookLoanFor('other', loans)).toBeNull()
  })
})
