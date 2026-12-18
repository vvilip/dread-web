import { motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AsyncButton } from '../components/AsyncButton'
import { BookCover } from '../components/BookCover'
import { Heatmap } from '../components/Heatmap'
import { Icon } from '../components/Icon'
import { ApiError } from '../lib/api'
import { bookLoanFor, libraryLoanFrom } from '../lib/loans'
import type { FriendBook, Loan, Loans, StatsDay } from '../lib/types'
import { useSession } from '../state/session'
import { useSocial } from '../state/social'
import { useToasts } from '../state/toasts'
import { press, spring } from '../styles/motion'

type Load = { state: 'loading' } | { state: 'ready'; books: FriendBook[] } | { state: 'missing' }

function useFriendBooks(userId: string) {
  const { client } = useSession()
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  const reload = useCallback(
    () =>
      client
        .friendBooks(userId)
        .then((books) => setLoad({ state: 'ready', books }))
        .catch(() => setLoad({ state: 'missing' })),
    [client, userId],
  )

  useEffect(() => {
    void reload()
  }, [reload])

  return { load, reload }
}

function useFriendActivity(userId: string) {
  const { client } = useSession()
  const [days, setDays] = useState<StatsDay[] | null>(null)

  useEffect(() => {
    let current = true
    client
      .friendActivity(userId)
      .then((activity) => current && setDays(activity.days))
      .catch(() => current && setDays(null))
    return () => {
      current = false
    }
  }, [client, userId])

  return days
}

export function FriendLibraryPage() {
  const { userId = '' } = useParams()
  const { client } = useSession()
  const { notify } = useToasts()
  const social = useSocial(client)
  const { load, reload } = useFriendBooks(userId)
  const activity = useFriendActivity(userId)
  const name = social.friends?.friends.find((friend) => friend.id === userId)?.username

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action()
      notify(success)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Something went wrong', 'error')
    } finally {
      await Promise.all([reload(), social.reload()])
    }
  }

  return (
    <div className="library">
      <header className="topbar">
        <motion.div whileTap={press}>
          <Link to="/friends" className="icon-button" aria-label="Back to friends">
            <Icon name="back" />
          </Link>
        </motion.div>
        <h1 className="stats-page__title">{name ? `${name}'s library` : 'Library'}</h1>
        {load.state === 'ready' && social.loans && (
          <LibraryLoanAction
            loan={libraryLoanFrom(userId, social.loans)}
            onRequest={() =>
              run(() => client.requestLibraryLoan(userId), 'Asked to borrow the whole library')
            }
            onWithdraw={(loan) => run(() => client.endLoan(loan.id), 'Request withdrawn')}
          />
        )}
      </header>

      <main className="library__main">
        {activity && (
          <section className="stats-card friend-library__activity" aria-label="Reading activity">
            <div className="stats-card__head">
              <h2>Pages read</h2>
              <p className="stats-card__sub">
                {activity.reduce((sum, day) => sum + day.pages, 0)} pages in the last year
              </p>
            </div>
            <Heatmap days={activity} />
          </section>
        )}
        {load.state === 'missing' && (
          <div className="empty">
            <p>This library isn't available. You need to be friends first.</p>
          </div>
        )}
        {load.state === 'ready' && load.books.length === 0 && (
          <div className="empty">
            <p>{name ?? 'This friend'} has no books yet.</p>
          </div>
        )}
        {load.state === 'ready' && load.books.length > 0 && (
          <ul className="shelf__grid" aria-label="Books">
            {load.books.map((book, index) => (
              <FriendBookTile
                key={book.id}
                book={book}
                index={index}
                loans={social.loans}
                onRequest={() =>
                  run(() => client.requestBookLoan(book.id), `Asked to borrow “${book.title}”`)
                }
                onWithdraw={(loan) => run(() => client.endLoan(loan.id), 'Request withdrawn')}
              />
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

interface LibraryLoanProps {
  loan: Loan | null
  onRequest: () => Promise<void>
  onWithdraw: (loan: Loan) => Promise<void>
}

function LibraryLoanAction({ loan, onRequest, onWithdraw }: LibraryLoanProps) {
  if (!loan) {
    return (
      <AsyncButton className="button" onClick={onRequest}>
        Request whole library
      </AsyncButton>
    )
  }
  if (loan.status === 'ACTIVE') {
    return <span className="friend-library__state">You borrow the whole library</span>
  }
  return (
    <span className="friend-library__state">
      <span>Whole library requested</span>
      <AsyncButton
        className="link-button"
        label="Withdraw library request"
        onClick={() => onWithdraw(loan)}
      >
        Withdraw
      </AsyncButton>
    </span>
  )
}

interface TileProps {
  book: FriendBook
  index: number
  loans: Loans | null
  onRequest: () => Promise<void>
  onWithdraw: (loan: Loan) => Promise<void>
}

function FriendBookTile({ book, index, loans, onRequest, onWithdraw }: TileProps) {
  return (
    <motion.li
      className="tile"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring, delay: Math.min(index, 12) * 0.03 }}
    >
      <BookCover book={book} layout={false} />
      <span className="tile__title">{book.title}</span>
      {book.author && <span className="tile__author">{book.author}</span>}
      <div className="tile__meta">
        <BookAccessAction
          book={book}
          loan={bookLoanFor(book.id, loans)}
          onRequest={onRequest}
          onWithdraw={onWithdraw}
        />
      </div>
    </motion.li>
  )
}

interface AccessProps {
  book: FriendBook
  loan: Loan | null
  onRequest: () => Promise<void>
  onWithdraw: (loan: Loan) => Promise<void>
}

function BookAccessAction({ book, loan, onRequest, onWithdraw }: AccessProps) {
  if (book.access === 'BORROWED') {
    return (
      <Link to={`/read/${book.id}`} className="button button--primary button--small">
        Read
      </Link>
    )
  }
  if (book.access === 'REQUESTED') {
    return (
      <span className="tile__requested">
        <span>Requested</span>
        {loan?.status === 'PENDING' && (
          <AsyncButton className="link-button" onClick={() => onWithdraw(loan)}>
            Withdraw
          </AsyncButton>
        )}
      </span>
    )
  }
  return (
    <AsyncButton className="button button--small" onClick={onRequest}>
      Request to borrow
    </AsyncButton>
  )
}
